export type Domain = "web" | "app" | "design";
export type TriageStatus = "confirmed" | "unclear" | "missing";
export type ClaimSource = "llm" | "rule_engine";
export type Priority = "Blocker" | "Clarify" | "Optional";
export type GapType = "missing" | "unclear" | "both";
export type ReadinessBand = "Not Ready" | "Needs Clarification" | "Ready to Quote";

export interface TextSpan {
  start: number;
  end: number;
}

export interface PIIRedactionSummary {
  kind: "email" | "phone" | "url" | "handle";
  token: string;
  count: number;
}

export interface VagueSpan {
  id: string;
  term: string;
  matched_text: string;
  category: string;
  risk_note: string;
  suggested_question: string;
  pillar_id: string;
  sanitized_span: TextSpan;
  original_span: TextSpan;
  resolved?: boolean;
}

export interface TriageItem {
  id: string;
  pillar_id: string;
  pillar_label: string;
  status: TriageStatus;
  title: string;
  summary: string;
  source: ClaimSource;
  verified: boolean;
  demoted: boolean;
  demotion_reason: string | null;
  quote: string | null;
  original_quote: string | null;
  sanitized_span: TextSpan | null;
  original_span: TextSpan | null;
  risk_note: string | null;
  deliverable_text: string | null;
  resolved_in_followup: boolean;
  // Client-only human-in-the-loop edit metadata
  edited_by_builder?: boolean;
  dismissed?: boolean;
}

export interface ContradictionItem {
  id: string;
  title: string;
  explanation: string;
  severity: "high" | "medium";
  verified: boolean;
  demotion_reason: string | null;
  quote_a: string | null;
  original_quote_a: string | null;
  sanitized_span_a: TextSpan | null;
  original_span_a: TextSpan | null;
  quote_b: string | null;
  original_quote_b: string | null;
  sanitized_span_b: TextSpan | null;
  original_span_b: TextSpan | null;
}

export interface BriefField {
  pillar_id: string;
  label: string;
  value: string;
  status: TriageStatus;
  weight: number;
  verified: boolean;
  supporting_claim_ids: string[];
  resolved_in_followup: boolean;
  edited_by_builder?: boolean;
}

export interface DeliverableItem {
  id: string;
  pillar_id: string;
  pillar_label: string;
  text: string;
  source_claim_id: string;
  quote: string;
  original_quote: string;
  sanitized_span: TextSpan | null;
  original_span: TextSpan | null;
  verified: boolean;
  // Client-only UI flags
  checked?: boolean;
  manual?: boolean;
  edited_by_builder?: boolean;
}

export interface ClientQuestion {
  id: string;
  pillar_id: string;
  pillar_label: string;
  covers_pillars: string[];
  covers_pillar_labels: string[];
  priority: Priority;
  gap_type: GapType;
  is_primary: boolean;
  question: string;
  reason: string;
  source: ClaimSource;
  edited_by_builder?: boolean;
  included?: boolean;
}

export interface QuestionCoverage {
  total_unresolved_pillars: number;
  covered_by_primary_count: number;
  covered_by_all_count: number;
  uncovered_pillars: string[];
}

export interface VerificationSummary {
  total_claims_checked: number;
  verified_quotes_count: number;
  hallucinations_blocked_count: number;
  rule_engine_injected_count: number;
  vague_terms_count: number;
  contradictions_count: number;
  verified_contradictions_count: number;
  quote_integrity_pct: number;
}

export interface PillarScoreDetail {
  pillar_id: string;
  label: string;
  weight: number;
  status: TriageStatus;
  factor: number;
  points_earned: number;
}

export interface ScoreBreakdown {
  confirmed_pillars_count: number;
  unclear_pillars_count: number;
  missing_pillars_count: number;
  total_pillars_count: number;
  weighted_points_earned: number;
  total_weight: number;
  raw_percentage: number;
  contradiction_penalty: number;
  blocked_claim_penalty: number;
  final_score: number;
  band: ReadinessBand;
  formula_summary: string;
  pillars: PillarScoreDetail[];
}

export interface AuditResponse {
  domain: Domain;
  domain_display_name: string;
  mask_pii_applied: boolean;
  source_text: string;
  masked_text: string;
  pii_redactions_count: number;
  pii_summary: PIIRedactionSummary[];
  readiness_score: number;
  readiness_band: ReadinessBand;
  score_breakdown: ScoreBreakdown;
  verification_summary: VerificationSummary;
  vague_spans: VagueSpan[];
  triage_items: TriageItem[];
  brief_fields: BriefField[];
  confirmed_deliverables: DeliverableItem[];
  questions: ClientQuestion[];
  question_coverage: QuestionCoverage;
  contradictions: ContradictionItem[];
  resolved_pillars: string[];
  is_merged: boolean;
  model_used: string;
}

export interface SampleMessage {
  id: string;
  title: string;
  channel: string;
  domain: Domain;
  subtitle: string;
  raw_text: string;
}

export interface HealthResponse {
  status: string;
  model: string;
  stateless: boolean;
  gemini_configured: boolean;
}

export interface SessionAuditEntry {
  id: string;
  title: string;
  domain: Domain;
  score: number;
  band: ReadinessBand;
  createdAt: string;
  audit: AuditResponse;
}

export interface ActiveHighlight {
  id: string;
  label: string;
  tone: "confirmed" | "unclear" | "contradiction";
  originalSpans: TextSpan[];
  sanitizedSpans: TextSpan[];
}
