"""Official google-genai SDK client for structured JSON requirement extraction.

Uses the Interactions API with `store=False` for strict zero-storage statelessness
and `response_format` JSON schema enforcement. Never logs client text or responses.
"""

from __future__ import annotations

import re
from typing import Any, Dict, List

from .config import Settings, get_logger
from .prompts import build_system_prompt, build_user_prompt
from .schemas import Domain, LLMExtraction

logger = get_logger("briefready.llm")

_CODE_FENCE_RE = re.compile(r"^\s*```(?:json)?\s*([\s\S]*?)\s*```\s*$", re.IGNORECASE)


class LLMConfigError(RuntimeError):
    """Raised when GEMINI_API_KEY is missing or unconfigured."""


class LLMServiceError(RuntimeError):
    """Raised when the upstream Gemini API call fails or times out."""


class LLMParseError(RuntimeError):
    """Raised when the model returns output that fails Pydantic schema validation."""


def _strip_code_fences(raw_output: str) -> str:
    match = _CODE_FENCE_RE.match(raw_output)
    return match.group(1).strip() if match else raw_output.strip()


def _extract_response_text(interaction: Any) -> str:
    """Safely extract final JSON text from an Interactions API response object."""
    output_text = getattr(interaction, "output_text", None)
    if isinstance(output_text, str) and output_text.strip():
        return output_text

    steps = getattr(interaction, "steps", None) or []
    chunks: List[str] = []
    for step in reversed(steps):
        if getattr(step, "type", None) != "model_output":
            continue
        for item in getattr(step, "content", None) or []:
            if getattr(item, "type", None) == "text":
                text = getattr(item, "text", None)
                if isinstance(text, str) and text:
                    chunks.append(text)
        if chunks:
            return "".join(reversed(chunks))
    return ""


def _build_json_schema() -> Dict[str, Any]:
    """Return Pydantic v2 JSON schema for structured extraction."""
    return LLMExtraction.model_json_schema()


def extract_structured_claims(
    *,
    sanitized_message: str,
    domain: Domain,
    domain_display_name: str,
    pillars: List[Dict[str, Any]],
    settings: Settings,
    is_merged: bool = False,
) -> LLMExtraction:
    """Call Gemini Interactions API to extract structured requirement claims.

    Privacy guarantee: neither `sanitized_message` nor raw model text is logged.
    """
    api_key = settings.gemini_api_key.strip()
    if not api_key or api_key == "your_gemini_api_key_here":
        raise LLMConfigError(
            "GEMINI_API_KEY is not configured. Copy backend/.env.example to backend/.env and add your key."
        )

    try:
        from google import genai
    except ImportError as exc:
        raise LLMServiceError("The google-genai SDK is not installed on the backend.") from exc

    system_prompt = build_system_prompt(domain_display_name, pillars, is_merged=is_merged)
    user_prompt = build_user_prompt(sanitized_message, domain)

    timeout_ms = max(5000, int(settings.llm_timeout_seconds * 1000))
    logger.info(
        "Calling Gemini structured extraction (model=%s, domain=%s, chars=%d, merged=%s)",
        settings.gemini_model,
        domain,
        len(sanitized_message),
        is_merged,
    )

    try:
        client = genai.Client(
            api_key=api_key,
            http_options={"timeout": timeout_ms},
        )
        interaction = client.interactions.create(
            model=settings.gemini_model,
            system_instruction=system_prompt,
            input=user_prompt,
            store=False,
            generation_config={"temperature": 0.1},
            response_format={
                "type": "text",
                "mime_type": "application/json",
                "schema": _build_json_schema(),
            },
        )
    except Exception as exc:
        # Log only exception class name — never raw payload or keys.
        logger.error("Gemini extraction request failed (error_type=%s)", type(exc).__name__)
        raise LLMServiceError(
            "Upstream Gemini request failed. Check your GEMINI_API_KEY, model name, quota, and network connectivity."
        ) from exc

    raw_json = _extract_response_text(interaction)
    if not raw_json:
        logger.error("Gemini extraction returned empty output")
        raise LLMParseError("Model returned an empty response instead of structured JSON.")

    cleaned = _strip_code_fences(raw_json)
    try:
        return LLMExtraction.model_validate_json(cleaned)
    except Exception as exc:
        logger.error("Gemini extraction JSON validation failed (error_type=%s)", type(exc).__name__)
        raise LLMParseError("Model output did not match the strict extraction schema.") from exc
