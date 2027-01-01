import { useState } from "react";
import { AlertOctagon, HelpCircle, Sparkles, X } from "lucide-react";
import type { AuditResponse, TriageItem } from "../types/audit";

interface BentoMetricStripProps {
  audit: AuditResponse;
  visibleTriageItems: TriageItem[];
  onFilterSelect: (filter: "all" | "confirmed" | "unclear" | "missing" | "contradictions") => void;
}

const ARC_SEGMENTS = 12;

function arcSegmentPath(
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  startDeg: number,
  endDeg: number,
): string {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const x1 = cx + outerR * Math.cos(toRad(startDeg));
  const y1 = cy - outerR * Math.sin(toRad(startDeg));
  const x2 = cx + outerR * Math.cos(toRad(endDeg));
  const y2 = cy - outerR * Math.sin(toRad(endDeg));
  const x3 = cx + innerR * Math.cos(toRad(endDeg));
  const y3 = cy - innerR * Math.sin(toRad(endDeg));
  const x4 = cx + innerR * Math.cos(toRad(startDeg));
  const y4 = cy - innerR * Math.sin(toRad(startDeg));
  return [
    `M ${x1.toFixed(2)} ${y1.toFixed(2)}`,
    `A ${outerR} ${outerR} 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`,
    `L ${x3.toFixed(2)} ${y3.toFixed(2)}`,
    `A ${innerR} ${innerR} 0 0 0 ${x4.toFixed(2)} ${y4.toFixed(2)}`,
    "Z",
  ].join(" ");
}

function bandClasses(band: AuditResponse["readiness_band"]): string {
  if (band === "Ready to Quote") {
    return "border-confirmed-border bg-confirmed-bg text-confirmed-text";
  }
  if (band === "Needs Clarification") {
    return "border-unclear-border bg-unclear-bg text-unclear-text";
  }
  return "border-missing-border bg-missing-bg text-missing-text";
}

export function BentoMetricStrip({
  audit,
  visibleTriageItems,
  onFilterSelect,
}: BentoMetricStripProps) {
  const [showMath, setShowMath] = useState(false);

  const { score_breakdown: sb, verification_summary: vs } = audit;
  const confirmedCount = visibleTriageItems.filter((i) => i.status === "confirmed").length;
  const unclearCount = visibleTriageItems.filter((i) => i.status === "unclear").length;
  const missingCount = visibleTriageItems.filter((i) => i.status === "missing").length;
  const maxBar = Math.max(1, confirmedCount, unclearCount, missingCount);

  // 12 rounded semicircular segments sweeping from 180deg (left) to 0deg (right)
  const litSegments = Math.round((audit.readiness_score / 100) * ARC_SEGMENTS);
  const segSpan = 180 / ARC_SEGMENTS;
  const gapDeg = 3.2;
  const activeColor = audit.readiness_score >= 75 ? "#22B573" : "var(--br-accent-gauge)";

  // Circular verifier ring with 12 subtle radial dots (inspired by reference dark gauge)
  const ringR = 40;
  const ringCirc = 2 * Math.PI * ringR;
  const ringOffset = ringCirc * (1 - vs.quote_integrity_pct / 100);
  const dotPositions = Array.from({ length: 12 }, (_, i) => {
    const angle = ((i * 30 - 90) * Math.PI) / 180;
    return {
      cx: 54 + 31 * Math.cos(angle),
      cy: 54 + 31 * Math.sin(angle),
    };
  });

  return (
    <section aria-label="Bento audit overview" className="relative shrink-0">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Card 1: Scope Readiness — 12-Segment Semicircular Arc Gauge */}
        <div className="flex min-h-[146px] items-center justify-between gap-4 rounded-[24px] border border-line bg-surface px-5 py-3.5 shadow-card lg:col-span-4">
          <div className="relative flex h-[112px] w-[190px] shrink-0 items-end justify-center">
            <svg viewBox="0 0 220 120" className="h-full w-full" aria-hidden="true">
              {Array.from({ length: ARC_SEGMENTS }, (_, i) => {
                const start = 180 - i * segSpan - gapDeg / 2;
                const end = 180 - (i + 1) * segSpan + gapDeg / 2;
                const isLit = i < litSegments;
                return (
                  <path
                    key={i}
                    d={arcSegmentPath(110, 108, 96, 62, start, end)}
                    fill={isLit ? activeColor : "var(--bg-subtle)"}
                    stroke={isLit ? activeColor : "var(--br-border-inner)"}
                    strokeWidth="2"
                    strokeLinejoin="round"
                  />
                );
              })}
            </svg>
            <div className="pointer-events-none absolute bottom-1 text-center">
              <div className="text-3xl font-bold leading-none tracking-tight text-ink tabular-nums">
                {audit.readiness_score}%
              </div>
            </div>
          </div>

          <div className="flex min-w-0 flex-1 flex-col items-start gap-2">
            <div className="flex w-full items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-label">
                Readiness
              </span>
              <button
                type="button"
                onClick={() => setShowMath((p) => !p)}
                title="Show deterministic formula breakdown"
                aria-label="Toggle readiness formula breakdown"
                className="rounded-full p-1 text-muted hover:bg-subtle hover:text-ink"
              >
                <HelpCircle className="h-4 w-4" />
              </button>
            </div>
            <span
              className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${bandClasses(audit.readiness_band)}`}
            >
              {audit.readiness_band}
            </span>
            <span className="text-xs font-medium text-muted tabular-nums">
              {sb.confirmed_pillars_count}/{sb.total_pillars_count} pillars confirmed
            </span>
          </div>
        </div>

        {/* Card 2: Triage & Risk Breakdown */}
        <div className="flex min-h-[146px] flex-col justify-between gap-2.5 rounded-[24px] border border-line bg-surface px-5 py-3.5 shadow-card lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-label">
              Triage Overview
            </span>
            <span className="rounded-full border border-line-inner bg-subtle px-2.5 py-0.5 font-mono text-xs font-semibold text-ink tabular-nums">
              {visibleTriageItems.length} items
            </span>
          </div>

          <div className="grid grid-cols-3 gap-3">
            {[
              {
                key: "confirmed" as const,
                label: "Confirmed",
                count: confirmedCount,
                bar: "bg-confirmed-text",
                text: "text-confirmed-text",
              },
              {
                key: "unclear" as const,
                label: "Unclear",
                count: unclearCount,
                bar: "bg-unclear-text",
                text: "text-unclear-text",
              },
              {
                key: "missing" as const,
                label: "Missing",
                count: missingCount,
                bar: "bg-missing-text",
                text: "text-missing-text",
              },
            ].map((col) => (
              <button
                key={col.key}
                type="button"
                onClick={() => onFilterSelect(col.key)}
                className="group rounded-2xl border border-line-inner bg-subtle px-3 py-2 text-left transition-colors hover:border-accent"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className={`text-2xl font-bold leading-none tabular-nums ${col.text}`}>
                    {col.count}
                  </span>
                  <div className="h-6 w-2 overflow-hidden rounded-full bg-surface flex items-end">
                    <div
                      className={`w-full rounded-full ${col.bar}`}
                      style={{ height: `${Math.max(20, Math.round((col.count / maxBar) * 100))}%` }}
                    />
                  </div>
                </div>
                <div className="mt-1 text-xs font-semibold text-muted group-hover:text-ink">
                  {col.label}
                </div>
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onFilterSelect("unclear")}
              className="inline-flex items-center gap-1.5 rounded-full border border-unclear-border bg-unclear-bg px-2.5 py-0.5 text-xs font-semibold text-unclear-text tabular-nums hover:opacity-85"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {vs.vague_terms_count} Vague Terms
            </button>
            <button
              type="button"
              onClick={() => onFilterSelect("contradictions")}
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold tabular-nums hover:opacity-85 ${
                vs.contradictions_count > 0
                  ? "border-missing-border bg-missing-bg text-missing-text"
                  : "border-line-inner bg-subtle text-muted"
              }`}
            >
              <AlertOctagon className="h-3.5 w-3.5" />
              {vs.contradictions_count} Contradiction{vs.contradictions_count === 1 ? "" : "s"}
            </button>
          </div>
        </div>

        {/* Card 3: Quote Verifier Integrity — Midnight Contrast Anchor Circular Ring */}
        <div className="flex min-h-[146px] items-center justify-between gap-3 rounded-[24px] border border-[rgba(224,180,178,0.16)] bg-[#1A1836] px-5 py-3.5 text-[#F7F2F2] shadow-card dark:bg-[#1A1836] lg:col-span-3">
          <div className="relative h-[104px] w-[104px] shrink-0">
            <svg viewBox="0 0 108 108" className="h-full w-full" aria-hidden="true">
              {dotPositions.map((d, i) => (
                <circle key={i} cx={d.cx} cy={d.cy} r="2.2" fill="#4B436E" />
              ))}
              <circle
                cx="54"
                cy="54"
                r={ringR}
                fill="none"
                stroke="#2C2752"
                strokeWidth="7"
              />
              <circle
                cx="54"
                cy="54"
                r={ringR}
                fill="none"
                stroke={vs.hallucinations_blocked_count > 0 ? "#E99856" : "#6EE7B7"}
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={ringCirc}
                strokeDashoffset={ringOffset}
                transform="rotate(-90 54 54)"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="text-xl font-bold leading-none text-[#F7F2F2] tabular-nums">
                {Math.round(vs.quote_integrity_pct)}%
              </span>
              <span className="mt-1 text-xs font-medium text-[#E0B4B2]">Proof</span>
            </div>
          </div>

          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="text-xs font-semibold uppercase tracking-wider text-[#E0B4B2]">
              Quote Verifier
            </div>
            <div className="text-base font-bold text-[#F7F2F2] tabular-nums">
              {vs.verified_quotes_count}/{vs.total_claims_checked} Verbatim
            </div>
            <div
              className={`text-xs font-semibold ${
                vs.hallucinations_blocked_count > 0 ? "text-[#E99856]" : "text-[#6EE7B7]"
              }`}
            >
              {vs.hallucinations_blocked_count > 0
                ? `⚠ ${vs.hallucinations_blocked_count} Blocked`
                : "0 Hallucinations"}
            </div>
          </div>
        </div>
      </div>

      {/* Expandable Formula Breakdown Popover */}
      {showMath && (
        <div className="absolute left-0 top-[160px] z-40 w-full max-w-2xl rounded-2xl border border-line bg-surface p-5 shadow-editorial">
          <div className="flex items-start justify-between gap-3 border-b border-line pb-3">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-label">
                Deterministic Readiness Formula ({audit.domain_display_name})
              </div>
              <p className="mt-1 font-mono text-xs font-semibold text-ink tabular-nums">
                {sb.formula_summary}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowMath(false)}
              className="rounded-lg p-1 text-muted hover:bg-subtle hover:text-ink"
              aria-label="Close formula details"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
            {sb.pillars.map((p) => (
              <div key={p.pillar_id} className="rounded-xl border border-line-inner bg-subtle px-2.5 py-2">
                <div className="truncate text-xs font-semibold text-ink">{p.label}</div>
                <div className="mt-0.5 flex items-center justify-between font-mono text-xs tabular-nums">
                  <span
                    className={
                      p.status === "confirmed"
                        ? "text-confirmed-text"
                        : p.status === "unclear"
                          ? "text-unclear-text"
                          : "text-missing-text"
                    }
                  >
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
