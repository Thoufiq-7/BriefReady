"""Strict Pydantic v2 schemas for BriefReady API and LLM extraction."""

from __future__ import annotations

from typing import List, Literal, Optional

from pydantic import BaseModel, ConfigDict, Field

Domain = Literal["web", "app", "design"]
TriageStatus = Literal["confirmed", "unclear", "missing"]
ClaimSource = Literal["llm", "rule_engine"]
Priority = Literal["Blocker", "Clarify", "Optional"]
GapType = Literal["missing", "unclear", "both"]
ReadinessBand = Literal["Not Ready", "Needs Clarification", "Ready to Quote"]


# ---------------------------------------------------------------------------
# API Request Models
# ---------------------------------------------------------------------------


class AuditRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=False)

    raw_text: str = Field(..., description="Raw client message pasted by the builder.")
    domain: Domain = Field(default="web", description="Project domain rulebook to evaluate against.")
    mask_pii: bool = Field(
        default=True,
        description="Whether to mask emails, phone numbers, URLs, and handles before LLM call.",
    )


class MergeRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=False)

    original_text: str = Field(..., description="Initial raw client message.")
    client_reply: str = Field(..., description="Client follow-up reply message to merge.")
    domain: Domain = Field(default="web", description="Project domain rulebook.")
    mask_pii: bool = Field(default=True, description="Mask PII across combined messages before LLM call.")


# ---------------------------------------------------------------------------
# Strict LLM Extraction Schema (minimal JSON schema for Gemini structured output)
# ---------------------------------------------------------------------------


class LLMClaim(BaseModel):
    """Single extracted requirement claim from <client_message>."""

    pillar_id: str = Field(
        ...,
        description="Canonical pillar ID from the provided domain rulebook.",
    )
    status: Literal["confirmed", "unclear", "missing"] = Field(
        ...,
        description="confirmed ONLY if explicitly and unambiguously stated verbatim; unclear if vague/partial/ambiguous; missing if explicitly absent.",
    )
    title: str = Field(..., description="Short crisp English label for this claim (4-8 words).")
    summary: str = Field(
        ...,
        description="Concise factual English summary with zero unstated assumptions.",
    )
    quote: Optional[str] = Field(
        default=None,
        description="EXACT verbatim character-for-character substring copied from <client_message>. Required for confirmed and unclear items.",
    )
    risk_note: Optional[str] = Field(
        default=None,
        description="Why this item creates scope risk (primarily for unclear items).",
    )
    deliverable_text: Optional[str] = Field(
        default=None,
        description="Concrete deliverable wording if and only if status is confirmed.",
    )


class LLMContradiction(BaseModel):
    """Detected internal contradiction between two statements in <client_message>."""

    title: str = Field(..., description="Short label describing the conflict.")
    explanation: str = Field(..., description="Concise explanation of why the two statements conflict.")
    quote_a: str = Field(..., description="EXACT verbatim substring for statement A from <client_message>.")
    quote_b: str = Field(..., description="EXACT verbatim substring for statement B from <client_message>.")
    severity: Literal["high", "medium"] = Field(default="high")


class LLMQuestion(BaseModel):
    """Client-ready clarifying question mapped to 1-2 unresolved pillars."""

    pillar_id: str = Field(..., description="Primary canonical pillar ID this question resolves.")
    covers_pillars: List[str] = Field(
        default_factory=list,
        description="1 to 2 canonical unresolved pillar IDs covered by this question (include pillar_id).",
    )
    priority: Literal["Blocker", "Clarify", "Optional", "blocker", "clarify", "optional"] = Field(
        default="Blocker"
    )
    question: str = Field(..., description="Single polite, concise, client-ready question.")
    reason: str = Field(..., description="Internal builder note on why this answer matters before quoting.")


class LLMExtraction(BaseModel):
    """Structured extraction returned by Gemini. Never trusted until verified."""

    claims: List[LLMClaim] = Field(default_factory=list)
    contradictions: List[LLMContradiction] = Field(default_factory=list)
    questions: List[LLMQuestion] = Field(default_factory=list)


# ---------------------------------------------------------------------------
# Verified Output Models
# ---------------------------------------------------------------------------


class TextSpan(BaseModel):
    """Half-open character offset span [start, end) inside a text buffer."""

    start: int = Field(..., ge=0)
    end: int = Field(..., ge=0)


class PIIRedactionSummary(BaseModel):
    kind: Literal["email", "phone", "url", "handle"]
    token: str
    count: int


class VagueSpan(BaseModel):
    id: str
    term: str
    matched_text: str
    category: str
    risk_note: str
    suggested_question: str
    pillar_id: str
    sanitized_span: TextSpan
    original_span: TextSpan
    resolved: bool = False


class TriageItem(BaseModel):
    id: str
    pillar_id: str
    pillar_label: str
    status: TriageStatus
    title: str
    summary: str
    source: ClaimSource
    verified: bool
    demoted: bool = False
    demotion_reason: Optional[str] = None
    quote: Optional[str] = None
    original_quote: Optional[str] = None
    sanitized_span: Optional[TextSpan] = None
    original_span: Optional[TextSpan] = None
    risk_note: Optional[str] = None
    deliverable_text: Optional[str] = None
    resolved_in_followup: bool = False


class ContradictionItem(BaseModel):
    id: str
    title: str
    explanation: str
    severity: Literal["high", "medium"]
    verified: bool
    demotion_reason: Optional[str] = None
    quote_a: Optional[str] = None
    original_quote_a: Optional[str] = None
    sanitized_span_a: Optional[TextSpan] = None
    original_span_a: Optional[TextSpan] = None
    quote_b: Optional[str] = None
    original_quote_b: Optional[str] = None
    sanitized_span_b: Optional[TextSpan] = None
    original_span_b: Optional[TextSpan] = None


class BriefField(BaseModel):
    pillar_id: str
    label: str
    value: str
    status: TriageStatus
    weight: int
    verified: bool
    supporting_claim_ids: List[str] = Field(default_factory=list)
    resolved_in_followup: bool = False


class DeliverableItem(BaseModel):
    id: str
    pillar_id: str
    pillar_label: str
    text: str
    source_claim_id: str
    quote: str
    original_quote: str
    sanitized_span: Optional[TextSpan] = None
    original_span: Optional[TextSpan] = None
    verified: bool = True


class ClientQuestion(BaseModel):
    id: str
    pillar_id: str
    pillar_label: str
    covers_pillars: List[str] = Field(default_factory=list)
    covers_pillar_labels: List[str] = Field(default_factory=list)
    priority: Priority
    gap_type: GapType = "missing"
    is_primary: bool = True
    question: str
    reason: str
    source: ClaimSource


class QuestionCoverage(BaseModel):
    total_unresolved_pillars: int
    covered_by_primary_count: int
    covered_by_all_count: int
    uncovered_pillars: List[str] = Field(default_factory=list)


class VerificationSummary(BaseModel):
    total_claims_checked: int
    verified_quotes_count: int
    hallucinations_blocked_count: int
    rule_engine_injected_count: int
    vague_terms_count: int
    contradictions_count: int
    verified_contradictions_count: int
    quote_integrity_pct: float


class PillarScoreDetail(BaseModel):
    pillar_id: str
    label: str
    weight: int
    status: TriageStatus
    factor: float
    points_earned: float


class ScoreBreakdown(BaseModel):
    confirmed_pillars_count: int
    unclear_pillars_count: int
    missing_pillars_count: int
    total_pillars_count: int
    weighted_points_earned: float
    total_weight: int
    raw_percentage: float
    contradiction_penalty: int
    blocked_claim_penalty: int
    final_score: int
    band: ReadinessBand
    formula_summary: str
    pillars: List[PillarScoreDetail] = Field(default_factory=list)


class AuditResponse(BaseModel):
    domain: Domain
    domain_display_name: str
    mask_pii_applied: bool
    source_text: str
    masked_text: str
    pii_redactions_count: int
    pii_summary: List[PIIRedactionSummary] = Field(default_factory=list)
    readiness_score: int
    readiness_band: ReadinessBand
    score_breakdown: ScoreBreakdown
    verification_summary: VerificationSummary
    vague_spans: List[VagueSpan] = Field(default_factory=list)
    triage_items: List[TriageItem] = Field(default_factory=list)
    brief_fields: List[BriefField] = Field(default_factory=list)
    confirmed_deliverables: List[DeliverableItem] = Field(default_factory=list)
    questions: List[ClientQuestion] = Field(default_factory=list)
    question_coverage: QuestionCoverage
    contradictions: List[ContradictionItem] = Field(default_factory=list)
    resolved_pillars: List[str] = Field(default_factory=list)
    is_merged: bool = False
    model_used: str


class SampleMessage(BaseModel):
    id: str
    title: str
    channel: str
    domain: Domain
    subtitle: str
    raw_text: str


class HealthResponse(BaseModel):
    status: str
    model: str
    stateless: bool
    gemini_configured: bool
