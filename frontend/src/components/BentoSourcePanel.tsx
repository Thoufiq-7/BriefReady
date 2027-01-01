import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import {
  CheckCircle2,
  Loader2,
  MessageSquarePlus,
  Send,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import type { ActiveHighlight, AuditResponse, VagueSpan } from "../types/audit";
import { buildHighlightedSegments } from "../utils/spans";

interface BentoSourcePanelProps {
  audit: AuditResponse;
  activeHighlight: ActiveHighlight | null;
  followUpText: string;
  mergeRound: number;
  isMerging: boolean;
  isSlowMerge?: boolean;
  mergeError: string | null;
  isDemoPreview: boolean;
  mergePulse: boolean;
  followUpInputRef: RefObject<HTMLTextAreaElement>;
  onClearHighlight: () => void;
  onFollowUpTextChange: (value: string) => void;
  onLoadSampleReply: () => void;
  onRunMerge: (replyText: string) => void;
}

export function BentoSourcePanel({
  audit,
  activeHighlight,
  followUpText,
  mergeRound,
  isMerging,
  isSlowMerge = false,
  mergeError,
  isDemoPreview,
  mergePulse,
  followUpInputRef,
  onClearHighlight,
  onFollowUpTextChange,
  onLoadSampleReply,
  onRunMerge,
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

  const resolvedPillarLabels = useMemo(() => {
    const map = new Map(audit.brief_fields.map((bf) => [bf.pillar_id, bf.label]));
    return audit.resolved_pillars.map((pid) => map.get(pid) ?? pid);
  }, [audit.brief_fields, audit.resolved_pillars]);

  const followUpPlaceholder =
    mergeRound >= 1
      ? "Paste the client's next follow-up reply..."
      : "Paste the client's reply here to resolve open gaps...";

  const canMerge = !isMerging && followUpText.trim().length >= 10;

  return (
    <div className="flex h-full min-h-0 flex-col gap-3.5 lg:col-span-5">
      {/* TOP (~62%): Client Source Message & Verified Highlight View */}
      <section
        aria-label="Client source message"
        className="flex min-h-[240px] flex-[62] flex-col overflow-hidden rounded-[24px] border border-line bg-surface shadow-card lg:min-h-0"
      >
        {/* Sticky Header */}
        <div className="shrink-0 space-y-2.5 border-b border-line px-4 py-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h2 className="text-[14.5px] font-semibold text-ink">Client Message</h2>
              <span className="rounded-full border border-line-inner bg-subtle px-2 py-0.5 font-mono text-xs font-semibold text-muted tabular-nums">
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

          <div className="grid grid-cols-2 gap-1 rounded-full border border-line-inner bg-subtle p-0.5">
            <button
              type="button"
              onClick={() => setMode("raw")}
              className={`rounded-full py-1 text-xs font-semibold transition-colors ${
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
              className={`rounded-full py-1 text-xs font-semibold transition-colors ${
                mode === "masked"
                  ? "bg-anchor text-anchor-ink shadow-sm"
                  : "text-muted hover:text-ink"
              }`}
            >
              Masked Sent to AI
            </button>
          </div>

          {activeHighlight && (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-[#E99856]/60 bg-subtle px-3 py-1 text-xs text-ink">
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

        {/* Independently Scrollable Source Text */}
        <div
          ref={bodyRef}
          className="pane-scroll flex-1 min-h-0 overflow-y-auto whitespace-pre-wrap break-words px-4 py-3 text-[14.5px] leading-[1.7] text-ink"
        >
          {segments.map((seg) => {
            if (seg.isHighlighted) {
              return (
                <mark
                  key={seg.key}
                  data-active-quote="true"
                  className="quote-jump-mark quote-highlight-active"
                >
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
                    className="rounded-sm bg-confirmed-bg/50 px-0.5 text-ink"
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

        {/* Compact Footer Hint */}
        <div className="shrink-0 border-t border-line bg-subtle/60 px-4 py-2 text-xs text-muted">
          {hoveredVague ? (
            <div className="flex items-start gap-1.5 text-unclear-text">
              <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span className="line-clamp-1">
                <strong>&ldquo;{hoveredVague.matched_text}&rdquo;:</strong> {hoveredVague.risk_note}
              </span>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-2">
              <span>
                <span className="vague-underline font-medium text-unclear-text">amber</span> = vague trigger
              </span>
              <span>Click any quote pill →</span>
            </div>
          )}
        </div>
      </section>

      {/* BOTTOM (~38%): ALWAYS-VISIBLE Pinned Merge Client Follow-Up Dock */}
      <section
        aria-label="Merge client follow-up reply"
        className={`flex min-h-[206px] flex-[38] shrink-0 flex-col overflow-hidden rounded-[24px] border bg-surface p-4 shadow-card transition-all lg:min-h-[206px] ${
          mergePulse
            ? "border-[#E99856] ring-2 ring-[#E99856]/50"
            : "border-line"
        }`}
      >
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-[#E99856] px-2.5 py-0.5 text-xs font-bold text-[#1A1836]">
              <MessageSquarePlus className="h-3.5 w-3.5" />
              {mergeRound >= 1 ? `Round #${mergeRound}` : "Step 3 · Merge Reply"}
            </span>
            <h2 className="text-[13.5px] font-semibold text-ink">Merge Client Follow-Up</h2>
          </div>

          {isDemoPreview && (
            <button
              type="button"
              onClick={onLoadSampleReply}
              className="rounded-full border border-line-inner bg-subtle px-2.5 py-0.5 text-xs font-semibold text-berry hover:border-berry"
            >
              Load Sample Reply
            </button>
          )}
        </div>

        {audit.is_merged && resolvedPillarLabels.length > 0 && (
          <div className="mt-2 flex shrink-0 items-center gap-1.5 rounded-xl border border-confirmed-border bg-confirmed-bg px-2.5 py-1 text-xs font-semibold text-confirmed-text">
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">Resolved: {resolvedPillarLabels.join(", ")}</span>
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!canMerge) return;
            onRunMerge(followUpText);
          }}
          className="mt-2.5 flex min-h-0 flex-1 flex-col gap-2"
        >
          <textarea
            ref={followUpInputRef}
            value={followUpText}
            onChange={(e) => onFollowUpTextChange(e.target.value)}
            disabled={isMerging}
            placeholder={followUpPlaceholder}
            className="pane-scroll min-h-[72px] flex-1 resize-none rounded-xl border border-line-inner bg-subtle px-3 py-2 text-[13.5px] leading-snug text-ink placeholder:text-label focus:border-[#E99856] focus:outline-none focus:ring-2 focus:ring-[#E99856]/30 disabled:opacity-60"
          />

          {mergeError && (
            <div className="shrink-0 rounded-lg border border-missing-border bg-missing-bg px-2.5 py-1 text-xs font-semibold text-missing-text line-clamp-2">
              {mergeError}
            </div>
          )}

          <div className="flex shrink-0 items-center justify-between gap-2">
            {isMerging && isSlowMerge ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-unclear-text">
                <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
                Waking up backend server...
              </span>
            ) : (
              <span className="font-mono text-xs text-muted tabular-nums">
                {followUpText.length.toLocaleString()} chars · live /api/merge
              </span>
            )}
            <button
              type="submit"
              disabled={!canMerge}
              className="inline-flex items-center gap-1.5 rounded-full bg-accent px-4 py-1.5 text-xs font-bold text-accent-ink transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-45"
            >
              {isMerging ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  {isSlowMerge ? "Waking up..." : "Merging..."}
                </>
              ) : (
                <>
                  <Send className="h-3.5 w-3.5" />
                  Merge Follow-Up
                </>
              )}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
