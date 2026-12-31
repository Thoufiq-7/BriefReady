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
    LLMExtraction,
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
        span = find_verbatim_span(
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
    # Stage 4: Deterministic Vague-Term Scanner & Injection
    # ------------------------------------------------------------------
    vague_spans = scan_vague_terms(
        verification_text=verification_text,
        original_text=original_text,
        domain=domain,
        pillars_by_id=pillars_by_id,
        mappings=mappings,
    )

    unclear_items = [item for item in triage_items if item.status == "unclear"]
    injected_terms_seen = set()
    vague_question_candidates: List[Tuple[str, str, str, str]] = []

    for vague in vague_spans:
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
    # Stage 6B: Deduplicated & Prioritised Client Questions (4-6 Max)
    # ------------------------------------------------------------------
    confirmed_pillar_ids = {bf.pillar_id for bf in brief_fields if bf.status == "confirmed"}

    candidates: List[Tuple[int, int, str, str, str, str, str]] = []
    # tuple: (priority_rank, -weight, pillar_id, priority, question, reason, source)
    for q in extraction.questions:
        pid = _resolve_pillar_id(q.pillar_id, domain, pillars_by_id)
        if pid in confirmed_pillar_ids and verified_contradictions_count == 0:
            continue
        q_text = q.question.strip()
        if not q_text:
            continue
        p_meta = pillars_by_id[pid]
        prio = q.priority if q.priority in ("blocker", "clarify") else p_meta["priority"]
        candidates.append(
            (
                0 if prio == "blocker" else 1,
                -int(p_meta["weight"]),
                pid,
                prio,
                q_text,
                q.reason.strip() or p_meta["description"],
                "llm",
            )
        )

    # Rulebook fallback questions for missing/unclear pillars
    for bf in brief_fields:
        if bf.status == "confirmed":
            continue
        p_meta = pillars_by_id[bf.pillar_id]
        prio = "blocker" if bf.status == "missing" and p_meta["priority"] == "blocker" else p_meta["priority"]
        candidates.append(
            (
                0 if prio == "blocker" else 1,
                -int(p_meta["weight"]),
                bf.pillar_id,
                prio,
                p_meta["default_question"],
                f"Required {rulebook['display_name']} pillar currently marked To be confirmed.",
                "rule_engine",
            )
        )

    # Vague term follow-up questions
    for pid, prio, q_text, reason in vague_question_candidates:
        if pid in confirmed_pillar_ids:
            continue
        p_meta = pillars_by_id[pid]
        candidates.append(
            (
                0 if prio == "blocker" else 1,
                -int(p_meta["weight"]),
                pid,
                prio,
                q_text,
                reason,
                "rule_engine",
            )
        )

    candidates.sort(key=lambda row: (row[0], row[1], 0 if row[6] == "llm" else 1))

    questions: List[ClientQuestion] = []
    used_pillars = set()
    used_q_keys = set()
    overflow: List[Tuple[int, int, str, str, str, str, str]] = []

    for row in candidates:
        _, _, pid, prio, q_text, reason, source = row
        q_key = _normalize_question_key(q_text)
        if not q_key or q_key in used_q_keys:
            continue
        if pid in used_pillars:
            overflow.append(row)
            continue
        used_pillars.add(pid)
        used_q_keys.add(q_key)
        questions.append(
            ClientQuestion(
                id=f"q-{len(questions) + 1}",
                pillar_id=pid,
                pillar_label=pillars_by_id[pid]["label"],
                priority=prio,  # type: ignore[arg-type]
                question=q_text,
                reason=reason,
                source=source,  # type: ignore[arg-type]
            )
        )
        if len(questions) >= 6:
            break

    # Ensure up to 4 actionable questions if unresolved gaps exist and dedupe dropped below 4
    if len(questions) < 4:
        for row in overflow:
            _, _, pid, prio, q_text, reason, source = row
            q_key = _normalize_question_key(q_text)
            if not q_key or q_key in used_q_keys:
                continue
            used_q_keys.add(q_key)
            questions.append(
                ClientQuestion(
                    id=f"q-{len(questions) + 1}",
                    pillar_id=pid,
                    pillar_label=pillars_by_id[pid]["label"],
                    priority=prio,  # type: ignore[arg-type]
                    question=q_text,
                    reason=reason,
                    source=source,  # type: ignore[arg-type]
                )
            )
            if len(questions) >= 4:
                break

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
        vague_terms_count=len(vague_spans),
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
        "contradictions": contradictions,
        "resolved_pillars": resolved_pillars,
        "is_merged": is_merged,
        "model_used": model_used,
    }
