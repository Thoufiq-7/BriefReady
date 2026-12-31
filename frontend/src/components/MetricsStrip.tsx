import { useState } from "react";
import { AlertOctagon, Info, ShieldCheck, Sparkles, X } from "lucide-react";
import type { AuditResponse, TriageItem } from "../types/audit";

interface MetricsStripProps {
  audit: AuditResponse;
  visibleTriageItems: TriageItem[];
  onFilterContradictions: () => void;
}

function bandClasses(band: AuditResponse["readiness_band"]): { badge: string; bar: string } {
  if (band === "Ready to Quote") {
    return {
      badge: "border-confirmed-border bg-confirmed-bg text-confirmed-text",
      bar: "bg-confirmed-text",
    };
  }
  if (band === "Needs Clarification") {
    return {
      badge: "border-unclear-border bg-unclear-bg text-unclear-text",
      bar: "bg-unclear-text",
    };
  }
  return {
    badge: "border-missing-border bg-missing-bg text-missing-text",
    bar: "bg-missing-text",
  };
}

export function MetricsStrip({
  audit,
  visibleTriageItems,
  onFilterContradictions,
}: MetricsStripProps) {
  const [showFormula, setShowFormula] = useState(false);

  const { score_breakdown: sb, verification_summary: vs } = audit;
  const bandStyle = bandClasses(audit.readiness_band);

  const confirmedCount = visibleTriageItems.filter((t) => t.status === "confirmed").length;
  const unclearCount = visibleTriageItems.filter((t) => t.status === "unclear").length;
  const missingCount = visibleTriageItems.filter((t) => t.status === "missing").length;

  return (
    <section className="space-y-3" aria-label="Audit metrics">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* 1. Readiness Score */}
        <div className="rounded-2xl border border-line bg-surface p-4 shadow-card">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted">
              Readiness Score
            </span>
            <button
              type="button"
              onClick={() => setShowFormula((prev) => !prev)}
              className="rounded-full p-1 text-muted hover:bg-subtle hover:text-ink"
              title="Show exact deterministic formula"
              aria-label="Toggle readiness formula breakdown"
            >
              <Info className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="font-mono text-3xl font-bold text-ink tabular-nums">
              {audit.readiness_score}%
            </span>
            <span className={`rounded-full border px-2 py-0.5 text-[10.5px] font-bold ${bandStyle.badge}`}>
              {audit.readiness_band}
            </span>
          </div>
          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-subtle">
            <div
              className={`h-full rounded-full transition-all duration-500 ${bandStyle.bar}`}
              style={{ width: `${audit.readiness_score}%` }}
            />
          </div>
        </div>

        {/* 2. Triage Summary (1-second glance) */}
        <div className="rounded-2xl border border-line bg-surface p-4 shadow-card">
          <span className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted">
            Triage Summary
          </span>
          <div className="mt-3 flex flex-wrap items-center gap-2 font-mono text-[12px] font-semibold tabular-nums">
            <span className="rounded-full border border-confirmed-border bg-confirmed-bg px-2.5 py-1 text-confirmed-text">
              Confirmed ({confirmedCount})
            </span>
            <span className="rounded-full border border-unclear-border bg-unclear-bg px-2.5 py-1 text-unclear-text">
              Unclear ({unclearCount})
            </span>
            <span className="rounded-full border border-missing-border bg-missing-bg px-2.5 py-1 text-missing-text">
              Missing ({missingCount})
            </span>
          </div>
        </div>

        {/* 3. Verifier Proof */}
        <div className="rounded-2xl border border-line bg-surface p-4 shadow-card">
          <span className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted">
            Verifier Proof
          </span>
          <div className="mt-2 flex items-center gap-2">
            {vs.hallucinations_blocked_count > 0 ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-missing-border bg-missing-bg px-2.5 py-1 text-[12px] font-bold text-missing-text tabular-nums">
                <AlertOctagon className="h-3.5 w-3.5" />
                {vs.hallucinations_blocked_count} Hallucination
                {vs.hallucinations_blocked_count === 1 ? "" : "s"} Blocked
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-proof-border bg-proof-bg px-2.5 py-1 text-[12px] font-bold text-proof-text tabular-nums">
                <ShieldCheck className="h-3.5 w-3.5" />
                100% Verbatim
              </span>
            )}
          </div>
          <p className="mt-2 font-mono text-[11px] text-muted tabular-nums">
            {vs.verified_quotes_count}/{vs.total_claims_checked} claims matched ({vs.quote_integrity_pct}%)
          </p>
        </div>

        {/* 4. Risk Radar (clickable to filter) */}
        <button
          type="button"
          onClick={onFilterContradictions}
          className="rounded-2xl border border-line bg-surface p-4 text-left shadow-card transition-colors hover:border-ink/30"
        >
          <span className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted">
            Risk Radar
          </span>
          <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[12.5px] font-bold tabular-nums">
            <span className="inline-flex items-center gap-1 text-unclear-text">
              <Sparkles className="h-3.5 w-3.5" />
              {vs.vague_terms_count} Vague Term{vs.vague_terms_count === 1 ? "" : "s"}
            </span>
            <span className="text-border">·</span>
            <span
              className={
                vs.contradictions_count > 0 ? "text-missing-text" : "text-muted"
              }
            >
              {vs.contradictions_count} Contradiction{vs.contradictions_count === 1 ? "" : "s"}
            </span>
          </div>
          <p className="mt-2 text-[11px] text-muted">
            Click to filter contradictions in Triage →
          </p>
        </button>
      </div>

      {/* Expandable Formula Breakdown Popover */}
      {showFormula && (
        <div className="rounded-2xl border border-line bg-surface p-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2.5">
            <div>
              <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-ink">
                Deterministic Formula · {audit.domain_display_name}
              </div>
              <p className="mt-0.5 font-mono text-[11.5px] text-muted tabular-nums">
                {sb.formula_summary}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowFormula(false)}
              className="rounded-lg p-1 text-muted hover:bg-subtle hover:text-ink"
              aria-label="Close formula"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
            {sb.pillars.map((p) => (
              <div key={p.pillar_id} className="rounded-xl border border-line bg-canvas px-2.5 py-2">
                <div className="truncate text-[11px] font-semibold text-ink">{p.label}</div>
                <div className="mt-0.5 flex items-center justify-between font-mono text-[10px] tabular-nums">
                  <span
                    className={
                      p.status === "confirmed"
                        ? "text-confirmed-text"
                        : p.status === "unclear"
                          ? "text-unclear-text"
                          : "text-missing-text"
                    }
                  >
                    {p.status}
                  </span>
                  <span className="text-muted">
                    {p.points_earned}/{p.weight}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
