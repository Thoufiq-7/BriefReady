"""BriefReady FastAPI application — stateless, zero-storage scoping audit workbench."""

from __future__ import annotations

import threading
import time
from collections import defaultdict, deque
from typing import Deque, Dict, List, Optional

from fastapi import Depends, FastAPI, HTTPException, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .config import Settings, get_logger, get_settings
from .llm import LLMConfigError, LLMParseError, LLMServiceError, extract_structured_claims
from .pii import mask_pii
from .samples import get_samples
from .schemas import (
    AuditRequest,
    AuditResponse,
    Domain,
    HealthResponse,
    MergeRequest,
    SampleMessage,
)
from .verifier import load_rulebook, verify_and_build_audit

logger = get_logger("briefready.api")

INITIAL_TAG = "[INITIAL REQUEST]"
FOLLOWUP_TAG = "[CLIENT FOLLOW-UP]"


class SlidingWindowRateLimiter:
    """Thread-safe in-memory sliding-window IP rate limiter."""

    def __init__(self) -> None:
        self._hits: Dict[str, Deque[float]] = defaultdict(deque)
        self._lock = threading.Lock()

    def check(self, client_ip: str, limit: int, window_seconds: int) -> Optional[int]:
        now = time.monotonic()
        cutoff = now - window_seconds
        with self._lock:
            bucket = self._hits[client_ip]
            while bucket and bucket[0] <= cutoff:
                bucket.popleft()
            if len(bucket) >= limit:
                retry_after = max(1, int(round(bucket[0] + window_seconds - now)))
                return retry_after
            bucket.append(now)
            return None

    def reset(self) -> None:
        with self._lock:
            self._hits.clear()


rate_limiter = SlidingWindowRateLimiter()


def _client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


def _enforce_rate_limit(request: Request, settings: Settings) -> None:
    retry_after = rate_limiter.check(
        _client_ip(request),
        limit=settings.rate_limit_requests,
        window_seconds=settings.rate_limit_window_seconds,
    )
    if retry_after is not None:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Rate limit exceeded ({settings.rate_limit_requests} audits per {settings.rate_limit_window_seconds}s). Retry shortly.",
            headers={"Retry-After": str(retry_after)},
        )


def _validate_text_length(text: str, settings: Settings, field_name: str = "raw_text") -> str:
    trimmed = text.strip()
    if len(trimmed) < settings.min_input_chars:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=f"{field_name} must contain at least {settings.min_input_chars} non-whitespace characters.",
        )
    if len(text) > settings.max_input_chars:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=f"{field_name} exceeds the maximum limit of {settings.max_input_chars:,} characters.",
        )
    return text


def _run_audit_pipeline(
    *,
    raw_text: str,
    domain: Domain,
    should_mask_pii: bool,
    settings: Settings,
    is_merged: bool = False,
    followup_marker: Optional[str] = None,
) -> AuditResponse:
    """Execute BriefReady's strict 7-stage deterministic verification pipeline."""
    # Stage 1: Privacy PII masking
    if should_mask_pii:
        mask_result = mask_pii(raw_text)
        verification_text = mask_result.masked_text
        redactions_count = mask_result.redactions_count
        pii_summary = mask_result.pii_summary
        mappings = mask_result.mappings
    else:
        verification_text = raw_text
        redactions_count = 0
        pii_summary = []
        mappings = []

    followup_start_offset: Optional[int] = None
    if is_merged and followup_marker:
        marker_idx = verification_text.find(followup_marker)
        if marker_idx != -1:
            followup_start_offset = marker_idx + len(followup_marker)

    rulebook = load_rulebook(domain)

    # Stage 2: Structured LLM Extraction (isolated via XML delimiters, store=False)
    try:
        extraction = extract_structured_claims(
            sanitized_message=verification_text,
            domain=domain,
            domain_display_name=rulebook["display_name"],
            pillars=rulebook["pillars"],
            settings=settings,
            is_merged=is_merged,
        )
    except LLMConfigError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc
    except LLMServiceError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc
    except LLMParseError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc

    # Stages 3–7: Deterministic verification, vague injection, rulebook enforcement, scoring
    payload = verify_and_build_audit(
        extraction=extraction,
        original_text=raw_text,
        verification_text=verification_text,
        domain=domain,
        mask_pii_applied=should_mask_pii,
        pii_redactions_count=redactions_count,
        pii_summary=pii_summary,
        mappings=mappings,
        model_used=settings.gemini_model,
        is_merged=is_merged,
        followup_start_offset=followup_start_offset,
    )

    logger.info(
        "Audit completed (domain=%s, chars=%d, pii_masked=%d, score=%d, verified=%d/%d, blocked=%d)",
        domain,
        len(raw_text),
        redactions_count,
        payload["readiness_score"],
        payload["verification_summary"].verified_quotes_count,
        payload["verification_summary"].total_claims_checked,
        payload["verification_summary"].hallucinations_blocked_count,
    )
    return AuditResponse(**payload)


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title="BriefReady API",
        description="Stateless, zero-storage, anti-hallucination scoping audit engine.",
        version="1.0.0",
        docs_url="/api/docs",
        redoc_url=None,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=False,
        allow_methods=["GET", "POST", "OPTIONS"],
        allow_headers=["Content-Type", "Authorization"],
    )

    @app.middleware("http")
    async def add_security_headers(request: Request, call_next):
        response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["Cache-Control"] = "no-store"
        return response

    @app.exception_handler(RequestValidationError)
    async def validation_exception_handler(request: Request, exc: RequestValidationError):
        # Return concise field errors without echoing raw client message input.
        errors = [
            {
                "loc": list(err.get("loc", [])),
                "msg": err.get("msg", "Invalid input"),
                "type": err.get("type", "value_error"),
            }
            for err in exc.errors()
        ]
        return JSONResponse(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            content={"detail": "Invalid request payload.", "errors": errors},
        )

    @app.get("/health", response_model=HealthResponse, include_in_schema=False)
    @app.get("/api/health", response_model=HealthResponse)
    def health(cfg: Settings = Depends(get_settings)) -> HealthResponse:
        key = cfg.gemini_api_key.strip()
        configured = bool(key and key != "your_gemini_api_key_here")
        return HealthResponse(
            status="ok",
            model=cfg.gemini_model,
            stateless=True,
            gemini_configured=configured,
        )

    @app.get("/api/samples", response_model=List[SampleMessage])
    def samples() -> List[SampleMessage]:
        return get_samples()

    @app.post("/api/audit", response_model=AuditResponse)
    def audit(
        payload: AuditRequest,
        request: Request,
        cfg: Settings = Depends(get_settings),
    ) -> AuditResponse:
        _enforce_rate_limit(request, cfg)
        validated_text = _validate_text_length(payload.raw_text, cfg, field_name="raw_text")
        return _run_audit_pipeline(
            raw_text=validated_text,
            domain=payload.domain,
            should_mask_pii=payload.mask_pii,
            settings=cfg,
            is_merged=False,
        )

    @app.post("/api/merge", response_model=AuditResponse)
    def merge(
        payload: MergeRequest,
        request: Request,
        cfg: Settings = Depends(get_settings),
    ) -> AuditResponse:
        _enforce_rate_limit(request, cfg)
        _validate_text_length(payload.original_text, cfg, field_name="original_text")
        _validate_text_length(payload.client_reply, cfg, field_name="client_reply")

        combined = (
            f"{INITIAL_TAG}\n{payload.original_text.strip()}\n\n"
            f"{FOLLOWUP_TAG}\n{payload.client_reply.strip()}"
        )
        if len(combined) > cfg.max_input_chars:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail=(
                    f"Combined request + follow-up reply exceeds the {cfg.max_input_chars:,} "
                    "character limit. Trim older text before merging."
                ),
            )
        return _run_audit_pipeline(
            raw_text=combined,
            domain=payload.domain,
            should_mask_pii=payload.mask_pii,
            settings=cfg,
            is_merged=True,
            followup_marker=FOLLOWUP_TAG,
        )

    return app


app = create_app()
