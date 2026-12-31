"""Deterministic regex PII masker with exact character-offset mapping.

Masks emails, URLs, phone numbers (international + Indian 10-digit), and @handles
before any text leaves the server for the LLM. Also maps spans back from
masked_text to raw_text so UI click-to-highlight stays exact in both views.
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from typing import Dict, List, Literal, Tuple

from .schemas import PIIRedactionSummary

PIIKind = Literal["email", "phone", "url", "handle"]

# Ordered strictly by specificity so emails/URLs capture before phones/@handles.
_EMAIL_RE = re.compile(
    r"\b[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}\b"
)
_URL_RE = re.compile(
    r"(?:https?://|www\.)[^\s<>\"')\]}]+",
    re.IGNORECASE,
)
# International numbers (+91 98765 43210, +1 (415) 555-0192, etc.) and bare Indian 10-digit mobiles
_PHONE_RE = re.compile(
    r"(?<![\w.])(?:\+\d{1,3}[\s.\-]?)?(?:\(\d{2,5}\)[\s.\-]?)?\d{3,5}[\s.\-]?\d{3,5}[\s.\-]?\d{0,4}(?![\w])"
)
_HANDLE_RE = re.compile(
    r"(?<![A-Za-z0-9._%+\-])@[A-Za-z0-9_]{2,30}\b"
)

_KIND_PREFIX: Dict[PIIKind, str] = {
    "email": "EMAIL",
    "url": "URL",
    "phone": "PHONE",
    "handle": "HANDLE",
}


@dataclass(frozen=True)
class RedactionMapping:
    token: str
    kind: PIIKind
    orig_start: int
    orig_end: int
    masked_start: int
    masked_end: int


@dataclass(frozen=True)
class MaskResult:
    original_text: str
    masked_text: str
    redactions_count: int
    pii_summary: List[PIIRedactionSummary]
    mappings: List[RedactionMapping]


def _is_plausible_phone(candidate: str) -> bool:
    """Filter out plain dates, years, budgets, or short numeric IDs."""
    stripped = candidate.strip()
    if not stripped:
        return False
    # Reject trailing punctuation artifacts
    digits = re.sub(r"\D", "", stripped)
    # Reject decimal/currency-like or hyphenated date patterns (YYYY-MM-DD, DD-MM-YYYY)
    if re.fullmatch(r"\d{4}[-/]\d{1,2}[-/]\d{1,2}", stripped):
        return False
    if re.fullmatch(r"\d{1,2}[-/]\d{1,2}[-/]\d{2,4}", stripped):
        return False
    # If explicitly starts with '+', accept 8..15 digits
    if stripped.startswith("+"):
        return 8 <= len(digits) <= 15
    # Indian bare 10-digit mobile (6-9xxxxxxxxx) or 0-prefixed 11-digit
    if len(digits) == 10 and digits[0] in "6789":
        return True
    if len(digits) == 11 and digits[0] == "0" and digits[1] in "6789":
        return True
    # Formatted phone with separators and 10..15 digits
    if len(digits) >= 10 and len(digits) <= 15 and re.search(r"[\s.\-()]", stripped):
        return True
    return False


def _overlaps(span: Tuple[int, int], occupied: List[Tuple[int, int]]) -> bool:
    start, end = span
    return any(start < occ_end and end > occ_start for occ_start, occ_end in occupied)


def _trim_phone_bounds(text: str, start: int, end: int) -> Tuple[int, int]:
    """Trim trailing whitespace or punctuation that regex greediness may include."""
    while end > start and text[end - 1] in " \t.-)":
        # Keep closing paren only if opening paren exists inside the match
        if text[end - 1] == ")" and "(" in text[start:end - 1]:
            break
        end -= 1
    while start < end and text[start] in " \t":
        start += 1
    return start, end


def _trim_url_bounds(text: str, start: int, end: int) -> Tuple[int, int]:
    """Trim trailing sentence punctuation from detected URLs."""
    while end > start and text[end - 1] in ".,;:!?":
        end -= 1
    return start, end


def _collect_candidates(text: str) -> List[Tuple[int, int, PIIKind]]:
    """Collect non-overlapping PII spans ordered by start index."""
    occupied: List[Tuple[int, int]] = []
    found: List[Tuple[int, int, PIIKind]] = []

    def add(start: int, end: int, kind: PIIKind) -> None:
        if end <= start or _overlaps((start, end), occupied):
            return
        occupied.append((start, end))
        found.append((start, end, kind))

    # 1. Emails
    for m in _EMAIL_RE.finditer(text):
        add(m.start(), m.end(), "email")

    # 2. URLs
    for m in _URL_RE.finditer(text):
        s, e = _trim_url_bounds(text, m.start(), m.end())
        add(s, e, "url")

    # 3. Phone numbers
    for m in _PHONE_RE.finditer(text):
        s, e = _trim_phone_bounds(text, m.start(), m.end())
        candidate = text[s:e]
        if _is_plausible_phone(candidate):
            add(s, e, "phone")

    # 4. Social/chat @handles (skip already masked emails)
    for m in _HANDLE_RE.finditer(text):
        add(m.start(), m.end(), "handle")

    found.sort(key=lambda item: item[0])
    return found


def mask_pii(text: str) -> MaskResult:
    """Deterministically mask PII entities and record exact bidirectional offset mappings."""
    candidates = _collect_candidates(text)
    if not candidates:
        return MaskResult(
            original_text=text,
            masked_text=text,
            redactions_count=0,
            pii_summary=[],
            mappings=[],
        )

    value_to_token: Dict[Tuple[PIIKind, str], str] = {}
    kind_counters: Dict[PIIKind, int] = {"email": 0, "phone": 0, "url": 0, "handle": 0}
    token_counts: Dict[str, Tuple[PIIKind, int]] = {}

    parts: List[str] = []
    mappings: List[RedactionMapping] = []
    cursor = 0
    masked_cursor = 0

    for orig_start, orig_end, kind in candidates:
        # Copy untouched segment
        unchanged = text[cursor:orig_start]
        parts.append(unchanged)
        masked_cursor += len(unchanged)

        raw_value = text[orig_start:orig_end]
        norm_key = (
            kind,
            re.sub(r"\D", "", raw_value) if kind == "phone" else raw_value.lower(),
        )
        token = value_to_token.get(norm_key)
        if token is None:
            kind_counters[kind] += 1
            token = f"[{_KIND_PREFIX[kind]}_{kind_counters[kind]}]"
            value_to_token[norm_key] = token
            token_counts[token] = (kind, 0)

        prev_kind, prev_count = token_counts[token]
        token_counts[token] = (prev_kind, prev_count + 1)

        parts.append(token)
        mappings.append(
            RedactionMapping(
                token=token,
                kind=kind,
                orig_start=orig_start,
                orig_end=orig_end,
                masked_start=masked_cursor,
                masked_end=masked_cursor + len(token),
            )
        )
        masked_cursor += len(token)
        cursor = orig_end

    parts.append(text[cursor:])
    masked_text = "".join(parts)

    pii_summary = [
        PIIRedactionSummary(kind=kind, token=tok, count=cnt)
        for tok, (kind, cnt) in token_counts.items()
    ]

    return MaskResult(
        original_text=text,
        masked_text=masked_text,
        redactions_count=len(mappings),
        pii_summary=pii_summary,
        mappings=mappings,
    )


def map_masked_span_to_original(
    masked_start: int,
    masked_end: int,
    mappings: List[RedactionMapping],
) -> Tuple[int, int]:
    """Map a half-open span [masked_start, masked_end) in masked_text back to original_text."""
    if not mappings:
        return masked_start, masked_end

    def map_point(pos: int, is_end: bool) -> int:
        delta = 0
        for m in mappings:
            if m.masked_end < pos:
                delta += (m.masked_end - m.masked_start) - (m.orig_end - m.orig_start)
            elif m.masked_end == pos:
                if is_end:
                    return m.orig_end
                delta += (m.masked_end - m.masked_start) - (m.orig_end - m.orig_start)
            elif m.masked_start < pos < m.masked_end:
                return m.orig_end if is_end else m.orig_start
            elif m.masked_start == pos:
                return pos - delta if is_end else m.orig_start
            else:
                break
        return max(0, pos - delta)

    orig_start = map_point(masked_start, is_end=False)
    orig_end = map_point(masked_end, is_end=True)
    if orig_end < orig_start:
        orig_end = orig_start
    return orig_start, orig_end
