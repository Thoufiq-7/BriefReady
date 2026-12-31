import { useState } from "react";
import {
  AlertOctagon,
  AlertTriangle,
  Check,
  CheckCircle2,
  CircleDashed,
  EyeOff,
  Pencil,
  Quote,
  RotateCcw,
  ShieldCheck,
  X,
} from "lucide-react";
import type {
  ActiveHighlight,
  ContradictionItem,
  TriageItem,
  TriageStatus,
} from "../types/audit";

export type TriageFilterKey = "all" | "confirmed" | "unclear" | "missing" | "contradictions";

interface TriageTabProps {
  items: TriageItem[];
  contradictions: ContradictionItem[];
  filter: TriageFilterKey;
  onFilterChange: (filter: TriageFilterKey) => void;
  onHighlightQuote: (highlight: ActiveHighlight) => void;
  onUpdateItem: (id: string, patch: Partial<TriageItem>) => void;
}

const STATUS_META: Record<
  TriageStatus,
  { label: string; badge: string; icon: JSX.Element }
> = {
  confirmed: {
    label: "Confirmed",
    badge: "border-confirmed-border bg-confirmed-bg text-confirmed-text",
    icon: <CheckCircle2 className="h-3 w-3" />,
  },
  unclear: {
    label: "Unclear",
    badge: "border-unclear-border bg-unclear-bg text-unclear-text",
    icon: <AlertTriangle className="h-3 w-3" />,
  },
  missing: {
    label: "Missing",
    badge: "border-missing-border bg-missing-bg text-missing-text",
    icon: <CircleDashed className="h-3 w-3" />,
  },
};

export function TriageTab({
  items,
  contradictions,
  filter,
  onFilterChange,
  onHighlightQuote,
  onUpdateItem,
}: TriageTabProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftSummary, setDraftSummary] = useState("");
  const [showDismissed, setShowDismissed] = useState(false);

  const visibleItems = showDismissed ? items : items.filter((item) => !item.dismissed);
  const dismissedCount = items.filter((item) => item.dismissed).length;

  const counts = {
    all: visibleItems.length,
    confirmed: visibleItems.filter((i) => i.status === "confirmed").length,
    unclear: visibleItems.filter((i) => i.status === "unclear").length,
    missing: visibleItems.filter((i) => i.status === "missing").length,
    contradictions: contradictions.length,
  };

  const renderRow = (item: TriageItem) => {
    const meta = STATUS_META[item.status];
    const isEditing = editingId === item.id;

    return (
      <article
        key={item.id}
        className={`group rounded-2xl border border-line bg-canvas/70 px-4 py-3.5 transition-colors hover:border-ink/25 ${
          item.dismissed ? "opacity-50" : ""
        }`}
      >
        {/* 1. Pillar + Status + Tiny Verified/Auto-Demoted Badge */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-mono text-[10.5px] font-semibold uppercase tracking-wider text-muted">
              {item.pillar_label}
            </span>
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-bold ${meta.badge}`}
            >
              {meta.icon}
              {meta.label}
            </span>

            {item.demoted ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-missing-border bg-missing-bg px-2 py-0.5 text-[10px] font-bold text-missing-text">
                <AlertTriangle className="h-3 w-3" />
                Auto-Demoted
              </span>
            ) : !item.verified ? (
              <span className="rounded-full border border-missing-border bg-missing-bg px-2 py-0.5 text-[10px] font-bold text-missing-text">
                Unverified
              </span>
            ) : item.quote ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-proof-border bg-proof-bg px-2 py-0.5 text-[10px] font-semibold text-proof-text">
                <ShieldCheck className="h-3 w-3" />
                Verified
              </span>
            ) : null}

            {item.edited_by_builder && (
              <span className="rounded-full border border-line bg-subtle px-2 py-0.5 text-[10px] font-semibold text-muted">
                Edited
              </span>
            )}
          </div>

          {/* Minimal Action Controls */}
          <div className="flex items-center gap-1 opacity-80 transition-opacity group-hover:opacity-100">
            <select
              value={item.status}
              onChange={(e) =>
                onUpdateItem(item.id, {
                  status: e.target.value as TriageStatus,
                  edited_by_builder: true,
                })
              }
              aria-label={`Change status for ${item.title}`}
              className="rounded-full border border-line bg-surface px-2 py-0.5 text-[10.5px] font-semibold text-muted focus:border-accent focus:outline-none"
            >
              <option value="confirmed">Confirmed</option>
              <option value="unclear">Unclear</option>
              <option value="missing">Missing</option>
            </select>

            <button
              type="button"
              onClick={() => {
                setEditingId(item.id);
                setDraftSummary(item.summary);
              }}
              className="rounded-md p-1 text-muted hover:bg-subtle hover:text-ink"
              title="Edit summary"
              aria-label="Edit item"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onUpdateItem(item.id, { dismissed: !item.dismissed })}
              className="rounded-md p-1 text-muted hover:bg-subtle hover:text-ink"
              title={item.dismissed ? "Restore" : "Dismiss"}
              aria-label={item.dismissed ? "Restore item" : "Dismiss item"}
            >
              {item.dismissed ? <RotateCcw className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>

        {/* 2. Concise 1-line summary */}
        {isEditing ? (
          <div className="mt-2.5 flex items-center gap-2">
            <input
              type="text"
              value={draftSummary}
              onChange={(e) => setDraftSummary(e.target.value)}
              className="flex-1 rounded-lg border border-accent/50 bg-surface px-3 py-1.5 text-xs text-ink focus:outline-none"
            />
            <button
              type="button"
              onClick={() => {
                if (draftSummary.trim()) {
                  onUpdateItem(item.id, { summary: draftSummary.trim(), edited_by_builder: true });
                }
                setEditingId(null);
              }}
              className="rounded-full bg-accent p-1.5 text-accent-ink"
              aria-label="Save edit"
            >
              <Check className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setEditingId(null)}
              className="rounded-full border border-line p-1.5 text-muted"
              aria-label="Cancel edit"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <p className="mt-1.5 text-[13.5px] leading-snug text-ink">
            <span className="font-semibold">{item.title}</span>
            {item.summary && item.summary !== item.title ? (
              <span className="text-muted"> — {item.summary}</span>
            ) : null}
          </p>
        )}

        {/* 3. Clickable verbatim quote pill */}
        {item.quote && item.original_span && item.sanitized_span && (
          <button
            type="button"
            onClick={() =>
              onHighlightQuote({
                id: item.id,
                label: item.title,
                tone: item.status === "confirmed" ? "confirmed" : "unclear",
                originalSpans: [item.original_span!],
                sanitizedSpans: [item.sanitized_span!],
              })
            }
            className="mt-2 inline-flex max-w-full items-center gap-1.5 rounded-full border border-proof-border bg-proof-bg px-2.5 py-1 text-left font-mono text-[11px] text-proof-text transition-colors hover:border-accent"
          >
            <Quote className="h-3 w-3 shrink-0" />
            <span className="truncate">&ldquo;{item.original_quote ?? item.quote}&rdquo;</span>
          </button>
        )}
      </article>
    );
  };

  const renderContradictions = () => {
    if (contradictions.length === 0) {
      return (
        <div className="rounded-2xl border border-dashed border-line bg-canvas p-5 text-center text-xs text-muted">
          No internal scope, timeline, or budget contradictions detected.
        </div>
      );
    }

    return (
      <div className="space-y-3">
        {contradictions.map((c) => {
          const origSpans = [c.original_span_a, c.original_span_b].filter(Boolean) as NonNullable<
            typeof c.original_span_a
          >[];
          const sanSpans = [c.sanitized_span_a, c.sanitized_span_b].filter(Boolean) as NonNullable<
            typeof c.sanitized_span_a
          >[];
          return (
            <div
              key={c.id}
              className="rounded-2xl border border-missing-border bg-missing-bg p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-[13.5px] font-bold text-missing-text">
                  <AlertOctagon className="h-4 w-4" />
                  {c.title}
                </div>
                <span className="rounded-full border border-missing-border bg-surface px-2 py-0.5 font-mono text-[10px] font-semibold text-missing-text">
                  {c.verified ? "Both quotes verified" : "Unverified"}
                </span>
              </div>
              <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink">{c.explanation}</p>
              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div className="rounded-xl border border-missing-border bg-surface p-2.5 font-mono text-[11px] text-ink">
                  <span className="block text-[9.5px] font-bold uppercase text-missing-text">A</span>
                  &ldquo;{c.original_quote_a ?? "Not found verbatim"}&rdquo;
                </div>
                <div className="rounded-xl border border-missing-border bg-surface p-2.5 font-mono text-[11px] text-ink">
                  <span className="block text-[9.5px] font-bold uppercase text-missing-text">B</span>
                  &ldquo;{c.original_quote_b ?? "Not found verbatim"}&rdquo;
                </div>
              </div>
              {origSpans.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    onHighlightQuote({
                      id: c.id,
                      label: `Conflict: ${c.title}`,
                      tone: "contradiction",
                      originalSpans: origSpans,
                      sanitizedSpans: sanSpans,
                    })
                  }
                  className="mt-3 rounded-full border border-missing-border bg-surface px-3 py-1 text-[11px] font-semibold text-missing-text hover:opacity-85"
                >
                  Highlight conflict in source →
                </button>
              )}
            </div>
          );
        })}
      </div>
    );
  };

  const groups: TriageStatus[] =
    filter === "all"
      ? ["confirmed", "unclear", "missing"]
      : filter === "contradictions"
        ? []
        : [filter];

  return (
    <div className="space-y-5">
      {/* Segmented Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              ["all", "All"],
              ["confirmed", "Confirmed"],
              ["unclear", "Unclear"],
              ["missing", "Missing"],
              ["contradictions", "Contradictions"],
            ] as Array<[TriageFilterKey, string]>
          ).map(([key, label]) => {
            const active = filter === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => onFilterChange(key)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11.5px] font-semibold transition-colors ${
                  active
                    ? "border-accent bg-accent text-accent-ink"
                    : "border-line bg-canvas text-muted hover:text-ink"
                }`}
              >
                <span>{label}</span>
                <span className="font-mono text-[10px] opacity-80 tabular-nums">{counts[key]}</span>
              </button>
            );
          })}
        </div>

        {dismissedCount > 0 && (
          <button
            type="button"
            onClick={() => setShowDismissed((p) => !p)}
            className="text-[11.5px] font-semibold text-muted hover:text-ink"
          >
            {showDismissed ? "Hide" : "Show"} dismissed ({dismissedCount})
          </button>
        )}
      </div>

      {/* Contradictions */}
      {(filter === "contradictions" || (filter === "all" && contradictions.length > 0)) && (
        <div className="space-y-2">
          <h3 className="font-mono text-[10.5px] font-bold uppercase tracking-[0.08em] text-missing-text">
            Contradictions ({contradictions.length})
          </h3>
          {renderContradictions()}
        </div>
      )}

      {/* 3 Clean Airy Status Sections */}
      {groups.map((statusKey) => {
        const groupItems = visibleItems.filter((item) => item.status === statusKey);
        if (groupItems.length === 0 && filter === "all") return null;
        return (
          <div key={statusKey} className="space-y-2">
            <h3 className="flex items-center gap-1.5 font-mono text-[10.5px] font-bold uppercase tracking-[0.08em] text-muted">
              {STATUS_META[statusKey].icon}
              <span>
                {STATUS_META[statusKey].label} ({groupItems.length})
              </span>
            </h3>
            {groupItems.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-line bg-canvas p-5 text-center text-xs text-muted">
                No {statusKey} items.
              </div>
            ) : (
              <div className="space-y-2">{groupItems.map(renderRow)}</div>
            )}
          </div>
        );
      })}
    </div>
  );
}
