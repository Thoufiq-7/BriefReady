"""Deterministic anti-hallucination verifier, vague-term scanner, and rulebook enforcer.

Pure Python — zero LLM calls, zero network, zero logging of client text.
Every claim must pass verbatim substring verification against the text actually
sent to the LLM (or the original text when PII masking is disabled).
"""

from __future__ import annotations

import json
import re
from functools import lru_cache
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from .pii import RedactionMapping, map_masked_span_to_original
from .schemas import (
    BriefField,
    ClientQuestion,
    ContradictionItem,
    DeliverableItem,
    Domain,
    GapType,
    LLMExtraction,
    Priority,
    QuestionCoverage,
    TriageItem,
    TextSpan,
    VagueSpan,
    VerificationSummary,
)
from .scoring import compute_scores

_RULES_DIR = Path(__file__).resolve().parent / "rules"

_CHAR_REPLACEMENTS = {
    "\u2018": "'",
    "\u2019": "'",
    "\u201a": "'",
    "\u201b": "'",
    "\u201c": '"',
    "\u201d": '"',
    "\u201e": '"',
    "\u201f": '"',
    "\u2013": "-",
    "\u2014": "-",
    "\u2212": "-",
    "\u2010": "-",
    "\u2011": "-",
    "\u00a0": " ",
}

_ZERO_WIDTH = {"\u200b", "\u200c", "\u200d", "\ufeff"}

# Cross-domain pillar mapping so vague_terms.json entries map to valid pillars in every rulebook.
_CROSS_DOMAIN_PILLAR_MAP: Dict[Domain, Dict[str, str]] = {
    "web": {
        "pages_screens": "pages_screens",
        "core_features": "core_features",
        "design_direction": "design_direction",
        "tech_hosting": "tech_hosting",
        "timeline": "timeline",
        "budget": "budget",
        "definition_of_done": "definition_of_done",
    },
    "app": {
        "pages_screens": "core_features",
        "core_features": "core_features",
        "design_direction": "design_direction",
        "tech_hosting": "backend_integrations",
        "timeline": "timeline",
        "budget": "budget",
        "definition_of_done": "definition_of_done",
    },
    "design": {
        "pages_screens": "screens_assets",
        "core_features": "screens_assets",
        "design_direction": "visual_direction",
        "tech_hosting": "deliverables_format",
        "timeline": "timeline",
        "budget": "budget",
        "definition_of_done": "definition_of_done",
    },
}

DEMOTION_REASON_MISSING_QUOTE = "Quote not found verbatim in source message"
DEMOTION_REASON_EMPTY_QUOTE = "No verbatim quote provided for verification"
DEMOTION_REASON_CONTRADICTION = "One or both contradiction quotes were not found verbatim in source message"


@lru_cache(maxsize=4)
def load_rulebook(domain: Domain) -> Dict[str, Any]:
    """Load and cache the domain JSON rulebook."""
    path = _RULES_DIR / f"{domain}.json"
    with path.open("r", encoding="utf-8") as fh:
        return json.load(fh)


@lru_cache(maxsize=1)
def load_vague_terms() -> List[Dict[str, Any]]:
    """Load and cache curated vague trigger lexicon (ordered longest first)."""
    path = _RULES_DIR / "vague_terms.json"
    with path.open("r", encoding="utf-8") as fh:
        entries: List[Dict[str, Any]] = json.load(fh)
    # Sort longest terms first so multi-word phrases win over single words.
    return sorted(entries, key=lambda item: len(item["term"]), reverse=True)


def _normalize_with_map(text: str) -> Tuple[str, List[int], List[int]]:
    """Normalize smart quotes, dashes, and whitespace while tracking exact original offsets.

    Returns `(normalized_lower_text, orig_starts, orig_ends)` of equal length.
    """
    norm_chars: List[str] = []
    orig_starts: List[int] = []
    orig_ends: List[int] = []
    prev_was_space = False

    for idx, ch in enumerate(text):
        if ch in _ZERO_WIDTH:
            continue
        mapped = _CHAR_REPLACEMENTS.get(ch, ch)
        if mapped.isspace():
            if not prev_was_space and norm_chars:
                norm_chars.append(" ")
                orig_starts.append(idx)
                orig_ends.append(idx + 1)
                prev_was_space = True
            elif prev_was_space and orig_ends:
                orig_ends[-1] = idx + 1
            continue

        prev_was_space = False
        lowered = mapped.lower()
        for sub_ch in lowered:
            norm_chars.append(sub_ch)
            orig_starts.append(idx)
            orig_ends.append(idx + 1)

    # Trim trailing space if present
    while norm_chars and norm_chars[-1] == " ":
        norm_chars.pop()
        orig_starts.pop()
        orig_ends.pop()

    return "".join(norm_chars), orig_starts, orig_ends


def _normalize_needle(quote: str) -> str:
    """Normalize a candidate quote identically to `_normalize_with_map`."""
    norm, _, _ = _normalize_with_map(quote)
    return norm.strip()


def find_verbatim_span(
    quote: Optional[str],
    source_text: str,
    *,
    prefer_after: Optional[int] = None,
) -> Optional[Tuple[int, int]]:
    """Locate `quote` verbatim inside `source_text` (case-insensitive, whitespace/quote normalized).

    Returns half-open `(start, end)` indices in `source_text`, or `None` if absent.
    """
    if not quote or not isinstance(quote, str):
        return None

    needle = _normalize_needle(quote)
    # Prevent degenerate 1-character substring matches from acting as proof.
    if len(needle) < 2:
        return None

    haystack, orig_starts, orig_ends = _normalize_with_map(source_text)
    if not haystack:
        return None

    matches: List[Tuple[int, int]] = []
    search_from = 0
    while True:
        idx = haystack.find(needle, search_from)
        if idx == -1:
            break
        start = orig_starts[idx]
        end = orig_ends[idx + len(needle) - 1]
        matches.append((start, end))
        search_from = idx + 1

    if not matches:
        return None

    if prefer_after is not None:
        for start, end in matches:
            if start >= prefer_after:
                return start, end

    return matches[0]


_STITCHED_SPLIT_RE = re.compile(r"\s*(?:\.\.\.|…|;)\s*")
_FOLLOWUP_MARKER = "[CLIENT FOLLOW-UP]"


def _find_verified_span_or_stitched(
    quote: Optional[str],
    source_text: str,
    *,
    prefer_after: Optional[int] = None,
) -> Optional[Tuple[int, int]]:
    """Verify a quote strictly verbatim, with safe rescue for multi-segment `...`/`;` joins.

    A stitched quote is rescued ONLY when there are >=2 segments, EVERY segment is
    at least 12 normalized characters long, and EVERY segment exists verbatim in
    `source_text`. Any fabricated or absent segment still fails verification.
    """
    direct = find_verbatim_span(quote, source_text, prefer_after=prefer_after)
    if direct is not None:
        return direct

    if not quote or not isinstance(quote, str):
        return None

    if not _STITCHED_SPLIT_RE.search(quote):
        return None

    segments = [seg.strip() for seg in _STITCHED_SPLIT_RE.split(quote) if seg.strip()]
    if len(segments) < 2:
        return None

    verified_spans: List[Tuple[int, int]] = []
    for seg in segments:
        if len(_normalize_needle(seg)) < 12:
            return None
        seg_span = find_verbatim_span(seg, source_text, prefer_after=prefer_after)
        if seg_span is None:
            return None
        verified_spans.append(seg_span)

    # Prefer anchoring to a segment inside [CLIENT FOLLOW-UP] (most recent verified segment)
    if prefer_after is not None:
        followup_spans = [sp for sp in verified_spans if sp[0] >= prefer_after]
        if followup_spans:
            return followup_spans[-1]

    return verified_spans[-1]


def _resolve_pillar_id(
    raw_pillar_id: str,
    domain: Domain,
    pillars_by_id: Dict[str, Dict[str, Any]],
) -> str:
    """Map an LLM or rule pillar identifier to a canonical pillar ID for the active domain."""
    if raw_pillar_id in pillars_by_id:
        return raw_pillar_id

    normalized = raw_pillar_id.strip().lower().replace("-", "_").replace(" ", "_")
    if normalized in pillars_by_id:
        return normalized

    cross_mapped = _CROSS_DOMAIN_PILLAR_MAP.get(domain, {}).get(normalized)
    if cross_mapped and cross_mapped in pillars_by_id:
        return cross_mapped

    # Match by normalized pillar label substring if LLM used display label
    for pid, meta in pillars_by_id.items():
        label_norm = meta["label"].lower().replace("/", " ").replace("&", " ")
        if normalized.replace("_", " ") in label_norm:
            return pid

    # Safe domain fallback
    if "core_features" in pillars_by_id:
        return "core_features"
    return next(iter(pillars_by_id))


def _spans_overlap(a: Tuple[int, int], b: Tuple[int, int]) -> bool:
    return a[0] < b[1] and a[1] > b[0]


def scan_vague_terms(
    *,
    verification_text: str,
    original_text: str,
    domain: Domain,
    pillars_by_id: Dict[str, Dict[str, Any]],
    mappings: List[RedactionMapping],
) -> List[VagueSpan]:
    """Deterministically scan `verification_text` for subjective/ambiguous scope triggers."""
    entries = load_vague_terms()
    occupied: List[Tuple[int, int]] = []
    found: List[Tuple[int, int, Dict[str, Any], str]] = []

    for entry in entries:
        regex = re.compile(entry["pattern"], re.IGNORECASE)
        for match in regex.finditer(verification_text):
            span = (match.start(), match.end())
            if any(_spans_overlap(span, occ) for occ in occupied):
                continue
            occupied.append(span)
            found.append((span[0], span[1], entry, match.group(0)))

    found.sort(key=lambda item: item[0])

    vague_spans: List[VagueSpan] = []
    for idx, (s, e, entry, matched_text) in enumerate(found, start=1):
        os, oe = map_masked_span_to_original(s, e, mappings)
        pillar_id = _resolve_pillar_id(entry["default_pillar"], domain, pillars_by_id)
        vague_spans.append(
            VagueSpan(
                id=f"vague-{idx}",
                term=entry["term"],
                matched_text=matched_text,
                category=entry["category"],
                risk_note=entry["risk_note"],
                suggested_question=entry["suggested_question"],
                pillar_id=pillar_id,
                sanitized_span=TextSpan(start=s, end=e),
                original_span=TextSpan(start=os, end=oe),
            )
        )
    return vague_spans


def _vague_span_covered_by_unclear(vague: VagueSpan, unclear_items: List[TriageItem]) -> bool:
    """Return True if a verified unclear LLM claim already quotes or overlaps this vague trigger."""
    v_start, v_end = vague.sanitized_span.start, vague.sanitized_span.end
    v_norm = vague.matched_text.lower()
    for item in unclear_items:
        if not item.verified or not item.sanitized_span:
            continue
        i_span = (item.sanitized_span.start, item.sanitized_span.end)
        if _spans_overlap((v_start, v_end), i_span):
            return True
        if item.quote and v_norm in item.quote.lower() and item.pillar_id == vague.pillar_id:
            return True
    return False


def _normalize_question_key(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", " ", text.lower()).strip()


def _dedupe_triage_key(item: TriageItem) -> Tuple[str, str, Optional[int], Optional[int], str]:
    s = item.sanitized_span.start if item.sanitized_span else None
    e = item.sanitized_span.end if item.sanitized_span else None
    return (item.pillar_id, item.status, s, e, item.title.lower().strip())


def verify_and_build_audit(
    *,
    extraction: LLMExtraction,
    original_text: str,
    verification_text: str,
    domain: Domain,
    mask_pii_applied: bool,
    pii_redactions_count: int,
    pii_summary: list,
    mappings: List[RedactionMapping],
    model_used: str,
    is_merged: bool = False,
    followup_start_offset: Optional[int] = None,
) -> Dict[str, Any]:
    """Run deterministic stages 3–7 on raw LLM extraction and return full AuditResponse payload."""
    # Guarantee multi-round merges ALWAYS anchor at the FIRST [CLIENT FOLLOW-UP] marker.
    if is_merged and followup_start_offset is None:
        marker_idx = verification_text.find(_FOLLOWUP_MARKER)
        if marker_idx != -1:
            followup_start_offset = marker_idx + len(_FOLLOWUP_MARKER)

    rulebook = load_rulebook(domain)
    pillars: List[Dict[str, Any]] = rulebook["pillars"]
    pillars_by_id: Dict[str, Dict[str, Any]] = {p["id"]: p for p in pillars}

    total_claims_checked = 0
    verified_quotes_count = 0
    hallucinations_blocked_count = 0
    rule_engine_injected_count = 0

    triage_items: List[TriageItem] = []
    seen_triage_keys = set()
    item_seq = 0

    def next_item_id(prefix: str) -> str:
        nonlocal item_seq
        item_seq += 1
        return f"{prefix}-{item_seq}"

    # ------------------------------------------------------------------
    # Stage 3A: Verify LLM Claims & Auto-Demote Unverified Confirmations
    # ------------------------------------------------------------------
    for claim in extraction.claims:
        pillar_id = _resolve_pillar_id(claim.pillar_id, domain, pillars_by_id)
        pillar_label = pillars_by_id[pillar_id]["label"]

        if claim.status == "missing":
            item = TriageItem(
                id=next_item_id("claim"),
                pillar_id=pillar_id,
                pillar_label=pillar_label,
                status="missing",
                title=claim.title.strip() or f"{pillar_label} not specified",
                summary=claim.summary.strip() or pillars_by_id[pillar_id]["description"],
                source="llm",
                verified=True,
                demoted=False,
            )
            key = _dedupe_triage_key(item)
            if key not in seen_triage_keys:
                seen_triage_keys.add(key)
                triage_items.append(item)
            continue

        # confirmed or unclear MUST be checked against verbatim source text
        total_claims_checked += 1
        raw_quote = (claim.quote or "").strip()
        span = _find_verified_span_or_stitched(
            raw_quote,
            verification_text,
            prefer_after=followup_start_offset,
        )

        if span is not None:
            s, e = span
            os, oe = map_masked_span_to_original(s, e, mappings)
            verified_quote = verification_text[s:e]
            orig_quote = original_text[os:oe]
            verified_quotes_count += 1
            resolved_followup = bool(
                is_merged
                and followup_start_offset is not None
                and s >= followup_start_offset
                and claim.status == "confirmed"
            )
            item = TriageItem(
                id=next_item_id("claim"),
                pillar_id=pillar_id,
                pillar_label=pillar_label,
                status=claim.status,
                title=claim.title.strip() or pillar_label,
                summary=claim.summary.strip(),
                source="llm",
                verified=True,
                demoted=False,
                quote=verified_quote,
                original_quote=orig_quote,
                sanitized_span=TextSpan(start=s, end=e),
                original_span=TextSpan(start=os, end=oe),
                risk_note=claim.risk_note.strip() if claim.risk_note else None,
                deliverable_text=(
                    claim.deliverable_text.strip()
                    if claim.status == "confirmed" and claim.deliverable_text
                    else None
                ),
                resolved_in_followup=resolved_followup,
            )
        else:
            # Hard anti-hallucination guardrail: NEVER allow unverified claim as confirmed.
            hallucinations_blocked_count += 1
            reason = DEMOTION_REASON_EMPTY_QUOTE if not raw_quote else DEMOTION_REASON_MISSING_QUOTE
            was_confirmed = claim.status == "confirmed"
            item = TriageItem(
                id=next_item_id("blocked"),
                pillar_id=pillar_id,
                pillar_label=pillar_label,
                status="unclear",
                title=claim.title.strip() or pillar_label,
                summary=claim.summary.strip(),
                source="llm",
                verified=False,
                demoted=was_confirmed,
                demotion_reason=reason,
                quote=None,
                original_quote=None,
                sanitized_span=None,
                original_span=None,
                risk_note=(
                    f"Auto-demoted from Confirmed: {reason}."
                    if was_confirmed
                    else f"Unverified flag: {reason}."
                ),
                deliverable_text=None,
                resolved_in_followup=False,
            )

        key = _dedupe_triage_key(item)
        if key not in seen_triage_keys:
            seen_triage_keys.add(key)
            triage_items.append(item)

    # ------------------------------------------------------------------
    # Stage 3B: Verify Contradictions (Both quotes must exist verbatim)
    # ------------------------------------------------------------------
    contradictions: List[ContradictionItem] = []
    verified_contradictions_count = 0
    for c_idx, c in enumerate(extraction.contradictions, start=1):
        total_claims_checked += 1
        span_a = find_verbatim_span(c.quote_a, verification_text)
        span_b = find_verbatim_span(
            c.quote_b,
            verification_text,
            prefer_after=followup_start_offset if span_a and followup_start_offset and span_a[0] < followup_start_offset else None,
        )
        if span_a is not None and span_b is not None:
            sa, ea = span_a
            sb, eb = span_b
            osa, oea = map_masked_span_to_original(sa, ea, mappings)
            osb, oeb = map_masked_span_to_original(sb, eb, mappings)
            verified_quotes_count += 1
            verified_contradictions_count += 1
            contradictions.append(
                ContradictionItem(
                    id=f"contra-{c_idx}",
                    title=c.title.strip() or "Scope contradiction detected",
                    explanation=c.explanation.strip(),
                    severity=c.severity,
                    verified=True,
                    quote_a=verification_text[sa:ea],
                    original_quote_a=original_text[osa:oea],
                    sanitized_span_a=TextSpan(start=sa, end=ea),
                    original_span_a=TextSpan(start=osa, end=oea),
                    quote_b=verification_text[sb:eb],
                    original_quote_b=original_text[osb:oeb],
                    sanitized_span_b=TextSpan(start=sb, end=eb),
                    original_span_b=TextSpan(start=osb, end=oeb),
                )
            )
        else:
            hallucinations_blocked_count += 1
            sa_obj = TextSpan(start=span_a[0], end=span_a[1]) if span_a else None
            osa_obj = None
            qa = None
            oqa = None
            if span_a:
                osa, oea = map_masked_span_to_original(span_a[0], span_a[1], mappings)
                osa_obj = TextSpan(start=osa, end=oea)
                qa = verification_text[span_a[0]:span_a[1]]
                oqa = original_text[osa:oea]

            sb_obj = TextSpan(start=span_b[0], end=span_b[1]) if span_b else None
            osb_obj = None
            qb = None
            oqb = None
            if span_b:
                osb, oeb = map_masked_span_to_original(span_b[0], span_b[1], mappings)
                osb_obj = TextSpan(start=osb, end=oeb)
                qb = verification_text[span_b[0]:span_b[1]]
                oqb = original_text[osb:oeb]

            contradictions.append(
                ContradictionItem(
                    id=f"contra-{c_idx}",
                    title=c.title.strip() or "Unverified contradiction",
                    explanation=c.explanation.strip(),
                    severity=c.severity,
                    verified=False,
                    demotion_reason=DEMOTION_REASON_CONTRADICTION,
                    quote_a=qa,
                    original_quote_a=oqa,
                    sanitized_span_a=sa_obj,
                    original_span_a=osa_obj,
                    quote_b=qb,
                    original_quote_b=oqb,
                    sanitized_span_b=sb_obj,
                    original_span_b=osb_obj,
                )
            )

    # ------------------------------------------------------------------
    # Stage 3C: Drop stale [INITIAL REQUEST] unclear claims superseded by [CLIENT FOLLOW-UP]
    # ------------------------------------------------------------------
    confirmed_pillars_with_proof = {
        _resolve_pillar_id(item.pillar_id, domain, pillars_by_id)
        for item in triage_items
        if item.status == "confirmed" and item.verified
    }
    followup_confirmed_pillars = {
        _resolve_pillar_id(item.pillar_id, domain, pillars_by_id)
        for item in triage_items
        if item.status == "confirmed" and item.verified and item.resolved_in_followup
    }
    if is_merged and followup_start_offset is not None and followup_confirmed_pillars:
        triage_items = [
            item
            for item in triage_items
            if not (
                item.status == "unclear"
                and not item.demoted
                and item.pillar_id in followup_confirmed_pillars
                and (
                    item.sanitized_span is None
                    or item.sanitized_span.start < followup_start_offset
                )
            )
        ]

    # ------------------------------------------------------------------
    # Stage 4: Deterministic Vague-Term Scanner & Pillar-Aware Injection
    # ------------------------------------------------------------------
    raw_vague_spans = scan_vague_terms(
        verification_text=verification_text,
        original_text=original_text,
        domain=domain,
        pillars_by_id=pillars_by_id,
        mappings=mappings,
    )

    vague_spans: List[VagueSpan] = []
    unclear_items = [item for item in triage_items if item.status == "unclear"]
    injected_terms_seen = set()
    vague_question_candidates: List[Tuple[str, str, str, str]] = []

    for vague in raw_vague_spans:
        is_resolved = vague.pillar_id in confirmed_pillars_with_proof
        if is_resolved:
            vague_spans.append(vague.model_copy(update={"resolved": True}))
            continue

        vague_spans.append(vague)
        term_key = vague.term.lower()
        if term_key in injected_terms_seen:
            continue
        if _vague_span_covered_by_unclear(vague, unclear_items):
            continue
        injected_terms_seen.add(term_key)
        rule_engine_injected_count += 1
        pillar_label = pillars_by_id[vague.pillar_id]["label"]
        matched_orig = original_text[vague.original_span.start:vague.original_span.end]
        injected = TriageItem(
            id=next_item_id("rule-vague"),
            pillar_id=vague.pillar_id,
            pillar_label=pillar_label,
            status="unclear",
            title=f'Vague term: "{vague.matched_text}"',
            summary=vague.risk_note,
            source="rule_engine",
            verified=True,
            demoted=False,
            quote=vague.matched_text,
            original_quote=matched_orig,
            sanitized_span=vague.sanitized_span,
            original_span=vague.original_span,
            risk_note=vague.risk_note,
        )
        triage_items.append(injected)
        unclear_items.append(injected)
        vague_question_candidates.append(
            (vague.pillar_id, "clarify", vague.suggested_question, vague.risk_note)
        )

    # ------------------------------------------------------------------
    # Stage 5: Domain Rulebook & Strict "To be confirmed" Enforcer
    # ------------------------------------------------------------------
    brief_fields: List[BriefField] = []
    resolved_pillars: List[str] = []

    for pillar in pillars:
        pid = pillar["id"]
        label = pillar["label"]
        weight = int(pillar["weight"])

        confirmed_for_pillar = [
            item
            for item in triage_items
            if item.pillar_id == pid and item.status == "confirmed" and item.verified
        ]
        unclear_for_pillar = [
            item for item in triage_items if item.pillar_id == pid and item.status == "unclear"
        ]
        missing_for_pillar = [
            item for item in triage_items if item.pillar_id == pid and item.status == "missing"
        ]

        if confirmed_for_pillar:
            unique_summaries: List[str] = []
            for ci in confirmed_for_pillar:
                s_text = ci.summary.strip().rstrip(".")
                if s_text and s_text not in unique_summaries:
                    unique_summaries.append(s_text)
            is_resolved = any(ci.resolved_in_followup for ci in confirmed_for_pillar)
            if is_resolved:
                resolved_pillars.append(pid)
            brief_fields.append(
                BriefField(
                    pillar_id=pid,
                    label=label,
                    value="; ".join(unique_summaries) if unique_summaries else confirmed_for_pillar[0].title,
                    status="confirmed",
                    weight=weight,
                    verified=True,
                    supporting_claim_ids=[ci.id for ci in confirmed_for_pillar],
                    resolved_in_followup=is_resolved,
                )
            )
        else:
            # Strict Zero-Assumption Enforcement: unresolved pillars MUST literally say "To be confirmed".
            field_status = "unclear" if unclear_for_pillar else "missing"
            brief_fields.append(
                BriefField(
                    pillar_id=pid,
                    label=label,
                    value="To be confirmed",
                    status=field_status,
                    weight=weight,
                    verified=True if field_status == "missing" else all(u.verified for u in unclear_for_pillar),
                    supporting_claim_ids=[u.id for u in unclear_for_pillar] if unclear_for_pillar else [],
                    resolved_in_followup=False,
                )
            )
            # Guarantee pillar appears in missing list when neither unclear nor missing exists yet.
            if not unclear_for_pillar and not missing_for_pillar:
                rule_engine_injected_count += 1
                triage_items.append(
                    TriageItem(
                        id=next_item_id("rule-missing"),
                        pillar_id=pid,
                        pillar_label=label,
                        status="missing",
                        title=f"{label} not specified",
                        summary=pillar["description"],
                        source="rule_engine",
                        verified=True,
                        demoted=False,
                    )
                )

    # ------------------------------------------------------------------
    # Stage 6A: Confirmed-Only Deliverables Checklist
    # ------------------------------------------------------------------
    confirmed_deliverables: List[DeliverableItem] = []
    seen_deliverables = set()
    for d_idx, item in enumerate(
        (
            t
            for t in triage_items
            if t.status == "confirmed"
            and t.verified is True
            and not t.demoted
            and t.quote
            and t.original_quote
        ),
        start=1,
    ):
        text = (item.deliverable_text or item.summary or item.title).strip()
        norm_text = text.lower()
        if not text or norm_text in seen_deliverables:
            continue
        seen_deliverables.add(norm_text)
        confirmed_deliverables.append(
            DeliverableItem(
                id=f"deliv-{d_idx}",
                pillar_id=item.pillar_id,
                pillar_label=item.pillar_label,
                text=text,
                source_claim_id=item.id,
                quote=item.quote,
                original_quote=item.original_quote,
                sanitized_span=item.sanitized_span,
                original_span=item.original_span,
                verified=True,
            )
        )

    # ------------------------------------------------------------------
    # Stage 6B: Full-Coverage Client Questions (Balanced Top-6 Primary, ZERO Dropped Gaps)
    # ------------------------------------------------------------------
    high_impact_blocker_ids = {
        "pages_screens",
        "screens_assets",
        "platforms",
        "core_features",
        "tech_hosting",
        "backend_integrations",
        "deliverables_format",
        "auth_roles",
        "timeline",
        "budget",
        "content_ownership",
        "definition_of_done",
    }

    unresolved_status: Dict[str, str] = {
        bf.pillar_id: bf.status
        for bf in brief_fields
        if bf.status in ("missing", "unclear")
    }
    unresolved_ids = set(unresolved_status.keys())

    def compute_gap_type(pillar_ids: List[str]) -> GapType:
        statuses = {unresolved_status[pid] for pid in pillar_ids if pid in unresolved_status}
        if "missing" in statuses and "unclear" in statuses:
            return "both"
        if "missing" in statuses:
            return "missing"
        return "unclear"

    def normalize_priority(raw_prio: Optional[str], fallback_pid: str) -> Priority:
        p = (raw_prio or "").strip().lower()
        if p == "blocker":
            return "Blocker"
        if p == "clarify":
            return "Clarify"
        if p == "optional":
            return "Optional"
        meta_prio = str(pillars_by_id[fallback_pid]["priority"]).lower()
        return "Blocker" if meta_prio == "blocker" else "Clarify"

    # Candidate record dict
    raw_candidates: List[Dict[str, Any]] = []
    covered_by_llm: set[str] = set()

    # 1. Normalize LLM questions (multi-pillar safe, capped at 2 canonical pillars per question)
    for q in extraction.questions:
        q_text = q.question.strip()
        if not q_text:
            continue
        raw_pids = [q.pillar_id, *(q.covers_pillars or [])]
        resolved_pids: List[str] = []
        for rp in raw_pids:
            if not rp:
                continue
            pid = _resolve_pillar_id(rp, domain, pillars_by_id)
            if pid not in resolved_pids:
                if pid in unresolved_ids or verified_contradictions_count > 0:
                    resolved_pids.append(pid)
            if len(resolved_pids) >= 2:
                break
        if not resolved_pids:
            continue

        primary_pid = resolved_pids[0]
        prio = normalize_priority(q.priority, primary_pid)
        gap_type = compute_gap_type(resolved_pids)
        for pid in resolved_pids:
            if pid in unresolved_ids:
                covered_by_llm.add(pid)
        raw_candidates.append(
            {
                "pillar_id": primary_pid,
                "covers_pillars": resolved_pids,
                "priority": prio,
                "gap_type": gap_type,
                "question": q_text,
                "reason": q.reason.strip() or pillars_by_id[primary_pid]["description"],
                "source": "llm",
            }
        )

    # 2. Deterministic Coverage Enforcer: add rulebook default question for EVERY uncovered gap
    missing_from_llm = [pid for pid in unresolved_status if pid not in covered_by_llm]
    for pid in missing_from_llm:
        p_meta = pillars_by_id[pid]
        gap = compute_gap_type([pid])
        prio: Priority = (
            "Blocker"
            if (p_meta["priority"] == "blocker" or pid in high_impact_blocker_ids)
            else "Clarify"
        )
        # Prefer vague-term prompt wording when pillar is unclear and has a specific injected note
        vague_match = next(
            (vq for vq in vague_question_candidates if vq[0] == pid),
            None,
        )
        q_text = vague_match[2] if (gap == "unclear" and vague_match) else p_meta["default_question"]
        reason = (
            vague_match[3]
            if (gap == "unclear" and vague_match)
            else f"Unresolved {rulebook['display_name']} pillar ({gap}) currently locked as To be confirmed."
        )
        raw_candidates.append(
            {
                "pillar_id": pid,
                "covers_pillars": [pid],
                "priority": prio,
                "gap_type": gap,
                "question": q_text,
                "reason": reason,
                "source": "rule_engine",
            }
        )

    # Deduplicate near-identical question strings while keeping broader covers_pillars
    deduped_candidates: List[Dict[str, Any]] = []
    seen_q_keys: set[str] = set()
    # Sort LLM first so richer phrasing wins dedupe
    for cand in sorted(raw_candidates, key=lambda c: (0 if c["source"] == "llm" else 1, -len(c["covers_pillars"]))):
        q_key = _normalize_question_key(cand["question"])
        if not q_key or q_key in seen_q_keys:
            continue
        seen_q_keys.add(q_key)
        deduped_candidates.append(cand)

    def candidate_rank(c: Dict[str, Any]) -> Tuple[int, int, int, int]:
        covers = c["covers_pillars"]
        has_high_blocker = any(pid in high_impact_blocker_ids for pid in covers) or c["priority"] == "Blocker"
        total_wt = sum(int(pillars_by_id[pid]["weight"]) for pid in covers)
        max_wt = max(int(pillars_by_id[pid]["weight"]) for pid in covers)
        return (
            0 if has_high_blocker else 1,
            -len(covers),
            -(max_wt * 2 + total_wt),
            0 if c["source"] == "llm" else 1,
        )

    ordered_candidates = sorted(deduped_candidates, key=candidate_rank)

    # Smart Primary Selection (Max 6 primary, balancing BOTH missing & unclear blockers)
    MAX_PRIMARY = 6
    primary_indices: List[int] = []
    primary_covered: set[str] = set()

    def pick_best(predicate) -> Optional[int]:
        best_idx: Optional[int] = None
        best_score: Optional[Tuple[int, int, int, int, int]] = None
        for idx, cand in enumerate(ordered_candidates):
            if idx in primary_indices:
                continue
            if not predicate(cand):
                continue
            newly_covered = [pid for pid in cand["covers_pillars"] if pid in unresolved_ids and pid not in primary_covered]
            if not newly_covered and primary_covered != unresolved_ids:
                continue
            base = candidate_rank(cand)
            score = (-len(newly_covered), base[0], base[1], base[2], base[3])
            if best_score is None or score < best_score:
                best_score = score
                best_idx = idx
        return best_idx

    has_missing = any(st == "missing" for st in unresolved_status.values())
    has_unclear = any(st == "unclear" for st in unresolved_status.values())

    # Guarantee representation of BOTH missing and unclear blockers in the top 6
    if has_missing:
        idx_m = pick_best(lambda c: c["gap_type"] in ("missing", "both"))
        if idx_m is not None:
            primary_indices.append(idx_m)
            primary_covered.update(pid for pid in ordered_candidates[idx_m]["covers_pillars"] if pid in unresolved_ids)

    if has_unclear and len(primary_indices) < MAX_PRIMARY:
        idx_u = pick_best(lambda c: c["gap_type"] in ("unclear", "both"))
        if idx_u is not None:
            primary_indices.append(idx_u)
            primary_covered.update(pid for pid in ordered_candidates[idx_u]["covers_pillars"] if pid in unresolved_ids)

    # Second pass: prefer high-weight missing blocker (e.g., Tech Stack & Hosting / Definition of Done)
    if has_missing and len(primary_indices) < MAX_PRIMARY:
        idx_m2 = pick_best(
            lambda c: any(
                unresolved_status.get(pid) == "missing" and pid in high_impact_blocker_ids
                for pid in c["covers_pillars"]
            )
        )
        if idx_m2 is not None:
            primary_indices.append(idx_m2)
            primary_covered.update(pid for pid in ordered_candidates[idx_m2]["covers_pillars"] if pid in unresolved_ids)

    # Fill remaining primary slots up to 6 with highest-impact candidates covering new unresolved gaps
    while len(primary_indices) < MAX_PRIMARY:
        nxt = pick_best(lambda _c: True)
        if nxt is None:
            break
        primary_indices.append(nxt)
        primary_covered.update(pid for pid in ordered_candidates[nxt]["covers_pillars"] if pid in unresolved_ids)

    primary_set = set(primary_indices)

    # Never drop overflow questions covering remaining unresolved pillars!
    questions: List[ClientQuestion] = []
    all_covered_pillars: set[str] = set()

    # Add primary questions first in balanced priority order
    for idx in primary_indices:
        cand = ordered_candidates[idx]
        covers = cand["covers_pillars"]
        all_covered_pillars.update(pid for pid in covers if pid in unresolved_ids)
        questions.append(
            ClientQuestion(
                id=f"q-{len(questions) + 1}",
                pillar_id=cand["pillar_id"],
                pillar_label=pillars_by_id[cand["pillar_id"]]["label"],
                covers_pillars=covers,
                covers_pillar_labels=[pillars_by_id[pid]["label"] for pid in covers],
                priority=cand["priority"],
                gap_type=cand["gap_type"],
                is_primary=True,
                question=cand["question"],
                reason=cand["reason"],
                source=cand["source"],
            )
        )

    # Add overflow questions (is_primary=False, priority="Optional") for any remaining unresolved pillar
    for idx, cand in enumerate(ordered_candidates):
        if idx in primary_set:
            continue
        uncovered_here = [
            pid for pid in cand["covers_pillars"] if pid in unresolved_ids and pid not in all_covered_pillars
        ]
        if not uncovered_here:
            continue
        covers = cand["covers_pillars"]
        all_covered_pillars.update(uncovered_here)
        questions.append(
            ClientQuestion(
                id=f"q-{len(questions) + 1}",
                pillar_id=uncovered_here[0],
                pillar_label=pillars_by_id[uncovered_here[0]]["label"],
                covers_pillars=covers,
                covers_pillar_labels=[pillars_by_id[pid]["label"] for pid in covers],
                priority="Optional",
                gap_type=cand["gap_type"],
                is_primary=False,
                question=cand["question"],
                reason=cand["reason"],
                source=cand["source"],
            )
        )

    uncovered_pillars = sorted(unresolved_ids - all_covered_pillars)
    question_coverage = QuestionCoverage(
        total_unresolved_pillars=len(unresolved_ids),
        covered_by_primary_count=len(primary_covered),
        covered_by_all_count=len(all_covered_pillars),
        uncovered_pillars=uncovered_pillars,
    )

    # Sort triage items cleanly: confirmed -> unclear (demoted first) -> missing
    status_order = {"confirmed": 0, "unclear": 1, "missing": 2}
    triage_items.sort(
        key=lambda item: (
            status_order.get(item.status, 3),
            0 if item.demoted else (1 if not item.verified else 2),
            item.sanitized_span.start if item.sanitized_span else 10**9,
        )
    )

    # ------------------------------------------------------------------
    # Stage 7: Deterministic Readiness & Integrity Scoring
    # ------------------------------------------------------------------
    score_breakdown, quote_integrity_pct = compute_scores(
        rulebook_pillars=pillars,
        brief_fields=brief_fields,
        verified_contradictions_count=verified_contradictions_count,
        hallucinations_blocked_count=hallucinations_blocked_count,
        total_claims_checked=total_claims_checked,
        verified_quotes_count=verified_quotes_count,
    )

    verification_summary = VerificationSummary(
        total_claims_checked=total_claims_checked,
        verified_quotes_count=verified_quotes_count,
        hallucinations_blocked_count=hallucinations_blocked_count,
        rule_engine_injected_count=rule_engine_injected_count,
        vague_terms_count=sum(1 for v in vague_spans if not v.resolved),
        contradictions_count=len(contradictions),
        verified_contradictions_count=verified_contradictions_count,
        quote_integrity_pct=quote_integrity_pct,
    )

    return {
        "domain": domain,
        "domain_display_name": rulebook["display_name"],
        "mask_pii_applied": mask_pii_applied,
        "source_text": original_text,
        "masked_text": verification_text,
        "pii_redactions_count": pii_redactions_count,
        "pii_summary": pii_summary,
        "readiness_score": score_breakdown.final_score,
        "readiness_band": score_breakdown.band,
        "score_breakdown": score_breakdown,
        "verification_summary": verification_summary,
        "vague_spans": vague_spans,
        "triage_items": triage_items,
        "brief_fields": brief_fields,
        "confirmed_deliverables": confirmed_deliverables,
        "questions": questions,
        "question_coverage": question_coverage,
        "contradictions": contradictions,
        "resolved_pillars": resolved_pillars,
        "is_merged": is_merged,
        "model_used": model_used,
    }
