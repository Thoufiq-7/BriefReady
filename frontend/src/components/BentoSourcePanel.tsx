import { useEffect, useMemo, useRef, useState } from "react";
import { ShieldCheck, Sparkles, X } from "lucide-react";
import type { ActiveHighlight, AuditResponse, VagueSpan } from "../types/audit";
import { buildHighlightedSegments } from "../utils/spans";

interface BentoSourcePanelProps {
  audit: AuditResponse;
  activeHighlight: ActiveHighlight | null;
  onClearHighlight: () => void;
}

export function BentoSourcePanel({
  audit,
  activeHighlight,
  onClearHighlight,
}: BentoSourcePanelProps) {
  const [mode, setMode] = useState<"raw" | "masked">("raw");
  const [hoveredVague, setHoveredVague] = useState<VagueSpan | null>(null);
  const bodyRef = useRef<HTMLDivElement | null>(null);

  const isMasked = mode === "masked";
  const text = isMasked ? audit.masked_text : audit.source_text;
  const spans = useMemo(() => {
    if (!activeHighlight) return [];
    return isMasked ? activeHighlight.sanitizedSpans : activeHighlight.originalSpans;
  }, [activeHighlight, isMasked]);

  const segments = useMemo(
    () =>
      buildHighlightedSegments({
        text,
        activeSpans: spans,
        highlightTone: activeHighlight?.tone,
        vagueSpans: audit.vague_spans,
        useSanitizedOffsets: isMasked,
      }),
    [text, spans, activeHighlight?.tone, audit.vague_spans, isMasked],
  );

  useEffect(() => {
    if (!activeHighlight || !bodyRef.current) return;
    const mark = bodyRef.current.querySelector<HTMLElement>("[data-active-quote='true']");
    if (mark) mark.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [activeHighlight, mode]);

  const markClass =
    activeHighlight?.tone === "confirmed"
      ? "rounded-md bg-confirmed-bg px-1 py-0.5 text-confirmed-text ring-2 ring-accent quote-highlight-active"
      : activeHighlight?.tone === "contradiction"
        ? "rounded-md bg-missing-bg px-1 py-0.5 text-missing-text ring-2 ring-missing-border quote-highlight-active"
        : "rounded-md bg-unclear-bg px-1 py-0.5 text-unclear-text ring-2 ring-accent quote-highlight-active";

  return (
    <section
      aria-label="Client source message"
      className="flex h-full min-h-[360px] flex-col overflow-hidden rounded-[24px] border border-line bg-surface shadow-card lg:col-span-5 lg:min-h-0"
    >
      {/* Sticky Header */}
      <div className="shrink-0 space-y-3 border-b border-line px-5 py-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="text-[15px] font-semibold text-ink">Client Message</h2>
            <span className="rounded-full border border-line-inner bg-subtle px-2.5 py-0.5 font-mono text-xs font-semibold text-muted tabular-nums">
              {audit.source_text.length} chars
            </span>
          </div>

          {audit.mask_pii_applied && (
            <span className="inline-flex items-center gap-1 rounded-full border border-proof-border bg-proof-bg px-2.5 py-0.5 text-xs font-semibold text-proof-text tabular-nums">
              <ShieldCheck className="h-3.5 w-3.5" />
              {audit.pii_redactions_count} PII masked
            </span>
          )}
        </div>

        {/* Segmented Toggle */}
        <div className="grid grid-cols-2 gap-1 rounded-full border border-line-inner bg-subtle p-1">
          <button
            type="button"
            onClick={() => setMode("raw")}
            className={`rounded-full py-1.5 text-xs font-semibold transition-colors ${
              mode === "raw"
                ? "bg-anchor text-anchor-ink shadow-sm"
                : "text-muted hover:text-ink"
            }`}
          >
            Raw Input
          </button>
          <button
            type="button"
            onClick={() => setMode("masked")}
            className={`rounded-full py-1.5 text-xs font-semibold transition-colors ${
              mode === "masked"
                ? "bg-anchor text-anchor-ink shadow-sm"
                : "text-muted hover:text-ink"
            }`}
          >
            Masked Sent to AI
          </button>
        </div>

        {activeHighlight && (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-accent/40 bg-subtle px-3 py-1.5 text-xs text-ink">
            <span className="truncate font-semibold">Highlighting: {activeHighlight.label}</span>
            <button
              type="button"
              onClick={onClearHighlight}
              className="rounded p-0.5 text-muted hover:text-ink"
              aria-label="Clear highlight"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Independently Scrollable Body */}
      <div
        ref={bodyRef}
        className="pane-scroll flex-1 min-h-0 overflow-y-auto whitespace-pre-wrap break-words p-5 text-[14.5px] leading-[1.75] text-ink"
      >
        {segments.map((seg) => {
          if (seg.isHighlighted) {
            return (
              <mark key={seg.key} data-active-quote="true" className={markClass}>
                {seg.text}
              </mark>
            );
          }
          if (seg.piiToken) {
            return (
              <span
                key={seg.key}
                className="mx-0.5 inline-block rounded-md border border-proof-border bg-proof-bg px-1.5 font-mono text-xs font-bold text-proof-text"
                title="Redacted before sending to Gemini"
              >
                {seg.text}
              </span>
            );
          }
          if (seg.vague) {
            const v = seg.vague;
            if (v.resolved) {
              return (
                <span
                  key={seg.key}
                  className="rounded-sm bg-confirmed-bg/45 px-0.5 text-ink"
                  title={`${v.term}: Resolved with concrete proof in follow-up`}
                >
                  {seg.text}
                </span>
              );
            }
            return (
              <span
                key={seg.key}
                tabIndex={0}
                onMouseEnter={() => setHoveredVague(v)}
                onMouseLeave={() => setHoveredVague((p) => (p?.id === v.id ? null : p))}
                onFocus={() => setHoveredVague(v)}
                onBlur={() => setHoveredVague((p) => (p?.id === v.id ? null : p))}
                className="vague-underline cursor-help rounded-sm bg-unclear-bg/70 px-0.5 font-medium text-unclear-text focus:outline-none"
                title={`${v.term}: ${v.risk_note}`}
              >
                {seg.text}
              </span>
            );
          }
          return <span key={seg.key}>{seg.text}</span>;
        })}
      </div>

      {/* Sticky Compact Footer Inspector */}
      <div className="shrink-0 border-t border-line bg-subtle/60 px-5 py-3 text-xs text-muted">
        {hoveredVague ? (
          <div className="flex items-start gap-2 text-unclear-text">
            <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>
              <strong>&ldquo;{hoveredVague.matched_text}&rdquo;:</strong> {hoveredVague.risk_note}
            </span>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>
              <span className="vague-underline font-medium text-unclear-text">underlined</span> = vague trigger
            </span>
            <span>Click any quote pill on the right →</span>
          </div>
        )}
      </div>
    </section>
  );
}
