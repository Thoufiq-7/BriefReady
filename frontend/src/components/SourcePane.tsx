import { useEffect, useMemo, useRef, useState } from "react";
import { ShieldCheck, Sparkles, X } from "lucide-react";
import type { ActiveHighlight, AuditResponse, VagueSpan } from "../types/audit";
import { buildHighlightedSegments } from "../utils/spans";

interface SourcePaneProps {
  audit: AuditResponse;
  activeHighlight: ActiveHighlight | null;
  onClearHighlight: () => void;
}

type ViewMode = "original" | "sanitized";

export function SourcePane({ audit, activeHighlight, onClearHighlight }: SourcePaneProps) {
  const [viewMode, setViewMode] = useState<ViewMode>("original");
  const [hoveredVague, setHoveredVague] = useState<VagueSpan | null>(null);
  const bodyRef = useRef<HTMLDivElement | null>(null);

  const useSanitized = viewMode === "sanitized";
  const displayText = useSanitized ? audit.masked_text : audit.source_text;
  const activeSpans = useMemo(() => {
    if (!activeHighlight) return [];
    return useSanitized ? activeHighlight.sanitizedSpans : activeHighlight.originalSpans;
  }, [activeHighlight, useSanitized]);

  const segments = useMemo(
    () =>
      buildHighlightedSegments({
        text: displayText,
        activeSpans,
        highlightTone: activeHighlight?.tone,
        vagueSpans: audit.vague_spans,
        useSanitizedOffsets: useSanitized,
      }),
    [displayText, activeSpans, activeHighlight?.tone, audit.vague_spans, useSanitized],
  );

  useEffect(() => {
    if (!activeHighlight || !bodyRef.current) return;
    const target = bodyRef.current.querySelector<HTMLElement>("[data-active-quote='true']");
    target?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [activeHighlight, viewMode]);

  const markClass =
    activeHighlight?.tone === "confirmed"
      ? "rounded bg-confirmed-bg px-0.5 text-confirmed-text ring-2 ring-accent quote-highlight-active"
      : activeHighlight?.tone === "contradiction"
        ? "rounded bg-missing-bg px-0.5 text-missing-text ring-2 ring-highlight quote-highlight-active"
        : "rounded bg-unclear-bg px-0.5 text-unclear-text ring-2 ring-accent quote-highlight-active";

  return (
    <div className="flex flex-col rounded-2xl border border-line bg-surface shadow-card lg:sticky lg:top-4 lg:max-h-[calc(100vh-110px)]">
      {/* Header */}
      <div className="border-b border-line p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[13px] font-bold text-ink">Pinned Client Message</h2>
          {audit.mask_pii_applied && (
            <span className="inline-flex items-center gap-1 rounded-full border border-proof-border bg-proof-bg px-2 py-0.5 font-mono text-[10px] font-semibold text-proof-text tabular-nums">
              <ShieldCheck className="h-3 w-3" />
              {audit.pii_redactions_count} masked
            </span>
          )}
        </div>

        <div className="mt-3 grid grid-cols-2 rounded-full border border-line bg-canvas p-0.5">
          <button
            type="button"
            onClick={() => setViewMode("original")}
            className={`rounded-full py-1.5 text-[11.5px] font-semibold transition-colors ${
              viewMode === "original" ? "bg-subtle text-ink" : "text-muted hover:text-ink"
            }`}
          >
            Raw Input
          </button>
          <button
            type="button"
            onClick={() => setViewMode("sanitized")}
            className={`rounded-full py-1.5 text-[11.5px] font-semibold transition-colors ${
              viewMode === "sanitized" ? "bg-proof-bg text-proof-text" : "text-muted hover:text-ink"
            }`}
          >
            Masked Sent to AI
          </button>
        </div>

        {activeHighlight && (
          <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-accent/40 bg-subtle px-3 py-1.5 text-[11.5px] text-ink">
            <span className="truncate font-semibold">Proof: {activeHighlight.label}</span>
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

      {/* Body */}
      <div
        ref={bodyRef}
        className="pane-scroll flex-1 overflow-y-auto px-5 py-4 text-[14px] leading-[1.9] text-ink whitespace-pre-wrap break-words"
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
                className="mx-0.5 inline-block rounded border border-proof-border bg-proof-bg px-1.5 font-mono text-[11.5px] font-bold text-proof-text"
                title="Redacted before sending to Gemini"
              >
                {seg.text}
              </span>
            );
          }
          if (seg.vague) {
            const v = seg.vague;
            return (
              <span
                key={seg.key}
                tabIndex={0}
                onMouseEnter={() => setHoveredVague(v)}
                onMouseLeave={() => setHoveredVague((p) => (p?.id === v.id ? null : p))}
                onFocus={() => setHoveredVague(v)}
                onBlur={() => setHoveredVague((p) => (p?.id === v.id ? null : p))}
                className="vague-underline cursor-help rounded-sm bg-unclear-bg/65 px-0.5 text-unclear-text focus:outline-none"
                title={`${v.term}: ${v.risk_note}`}
              >
                {seg.text}
              </span>
            );
          }
          return <span key={seg.key}>{seg.text}</span>;
        })}
      </div>

      {/* Footer Risk Inspector */}
      <div className="border-t border-line bg-canvas px-4 py-2.5 text-[11.5px] text-muted">
        {hoveredVague ? (
          <div className="flex items-start gap-1.5 text-unclear-text">
            <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>
              <strong>&ldquo;{hoveredVague.matched_text}&rdquo;:</strong> {hoveredVague.risk_note}
            </span>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>
              <span className="vague-underline text-unclear-text">underlined</span> = vague word
            </span>
            <span>Click a quote on the right →</span>
          </div>
        )}
      </div>
    </div>
  );
}
