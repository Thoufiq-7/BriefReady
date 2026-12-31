import { useMemo, useState } from "react";
import {
  AlertOctagon,
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CircleDashed,
  Copy,
  Download,
  EyeOff,
  Loader2,
  MessageSquarePlus,
  Pencil,
  Plus,
  Quote,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import type {
  ActiveHighlight,
  AuditResponse,
  DeliverableItem,
  TriageItem,
  TriageStatus,
} from "../types/audit";
import {
  computeLiveQuestionCoverage,
  formatClientQuestionsMessage,
  isQuestionIncluded,
  type ReplyTone,
} from "../utils/export";

export type BentoTab = "triage" | "brief" | "questions";
export type BentoFilter = "all" | "confirmed" | "unclear" | "missing" | "contradictions";

interface BentoRightPanelProps {
  audit: AuditResponse;
  activeTab: BentoTab;
  filter: BentoFilter;
  searchQuery: string;
  isMerging: boolean;
  mergeError: string | null;
  mergeRound: number;
  followUpText: string;
  replyTone: ReplyTone;
  replyVariant: number;
  onTabChange: (tab: BentoTab) => void;
  onFilterChange: (filter: BentoFilter) => void;
  onSearchChange: (q: string) => void;
  onHighlightQuote: (highlight: ActiveHighlight) => void;
  onUpdateTriageItem: (id: string, patch: Partial<TriageItem>) => void;
  onUpdateBriefField: (pillarId: string, value: string) => void;
  onToggleDeliverable: (id: string) => void;
  onUpdateDeliverable: (id: string, text: string) => void;
  onDeleteDeliverable: (id: string) => void;
  onAddDeliverable: (text: string) => void;
  onUpdateQuestion: (id: string, question: string) => void;
  onToggleQuestionIncluded: (id: string) => void;
  onFollowUpTextChange: (value: string) => void;
  onReplyToneChange: (tone: ReplyTone) => void;
  onRephraseReply: () => void;
  onCopyQuestions: () => void;
  onExportMarkdown: () => void;
  onRunMerge: (replyText: string) => void;
}

const STATUS_META: Record<TriageStatus, { label: string; cls: string; icon: JSX.Element }> = {
  confirmed: {
    label: "Confirmed",
    cls: "border-confirmed-border bg-confirmed-bg text-confirmed-text",
    icon: <CheckCircle2 className="h-3.5 w-3.5" />,
  },
  unclear: {
    label: "Unclear",
    cls: "border-unclear-border bg-unclear-bg text-unclear-text",
    icon: <AlertTriangle className="h-3.5 w-3.5" />,
  },
  missing: {
    label: "Missing",
    cls: "border-missing-border bg-missing-bg text-missing-text",
    icon: <CircleDashed className="h-3.5 w-3.5" />,
  },
};

export function BentoRightPanel({
  audit,
  activeTab,
  filter,
  searchQuery,
  isMerging,
  mergeError,
  mergeRound,
  followUpText,
  replyTone,
  replyVariant,
  onTabChange,
  onFilterChange,
  onSearchChange,
  onHighlightQuote,
  onUpdateTriageItem,
  onUpdateBriefField,
  onToggleDeliverable,
  onUpdateDeliverable,
  onDeleteDeliverable,
  onAddDeliverable,
  onUpdateQuestion,
  onToggleQuestionIncluded,
  onFollowUpTextChange,
  onReplyToneChange,
  onRephraseReply,
  onCopyQuestions,
  onExportMarkdown,
  onRunMerge,
}: BentoRightPanelProps) {
  const [editingTriageId, setEditingTriageId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState("");
  const [draftSummary, setDraftSummary] = useState("");
  const [showDismissed, setShowDismissed] = useState(false);

  const [editingPillar, setEditingPillar] = useState<string | null>(null);
  const [draftFieldVal, setDraftFieldVal] = useState("");
  const [newDelivText, setNewDelivText] = useState("");
  const [editingDelivId, setEditingDelivId] = useState<string | null>(null);
  const [draftDelivText, setDraftDelivText] = useState("");

  const [editingQId, setEditingQId] = useState<string | null>(null);
  const [draftQText, setDraftQText] = useState("");
  const [optionalOpen, setOptionalOpen] = useState(false);
  const [mergeOpen, setMergeOpen] = useState(false);

  const visibleBase = useMemo(
    () => (showDismissed ? audit.triage_items : audit.triage_items.filter((i) => !i.dismissed)),
    [audit.triage_items, showDismissed],
  );
  const dismissedCount = audit.triage_items.filter((i) => i.dismissed).length;

  const q = searchQuery.trim().toLowerCase();
  const filteredTriage = useMemo(
    () =>
      visibleBase.filter((item) => {
        if (!q) return true;
        return (
          item.title.toLowerCase().includes(q) ||
          item.summary.toLowerCase().includes(q) ||
          item.pillar_label.toLowerCase().includes(q) ||
          (item.original_quote ?? item.quote ?? "").toLowerCase().includes(q)
        );
      }),
    [visibleBase, q],
  );

  const counts = {
    all: visibleBase.length,
    confirmed: visibleBase.filter((i) => i.status === "confirmed").length,
    unclear: visibleBase.filter((i) => i.status === "unclear").length,
    missing: visibleBase.filter((i) => i.status === "missing").length,
    contradictions: audit.contradictions.length,
  };

  const resolvedPillarLabels = useMemo(() => {
    const map = new Map(audit.brief_fields.map((bf) => [bf.pillar_id, bf.label]));
    return audit.resolved_pillars.map((pid) => map.get(pid) ?? pid);
  }, [audit.brief_fields, audit.resolved_pillars]);

  const groups: TriageStatus[] =
    filter === "all"
      ? ["confirmed", "unclear", "missing"]
      : filter === "contradictions"
        ? []
        : [filter];

  return (
    <section
      aria-label="Triage, brief, and questions panel"
      className="flex h-full min-h-[460px] flex-col overflow-hidden rounded-[24px] border border-line bg-surface shadow-card lg:col-span-7 lg:min-h-0"
    >
      {/* Sticky Header */}
      <div className="shrink-0 space-y-3 border-b border-line px-5 pb-3 pt-3.5">
        {/* Top Row: Segmented Tab Bar */}
        <div
          role="tablist"
          aria-label="Audit workbench tabs"
          className="inline-flex flex-wrap gap-1 rounded-full border border-line-inner bg-subtle p-1"
        >
          {(
            [
              { id: "triage" as const, label: "Triage Audit" },
              { id: "brief" as const, label: "Draft Brief & Checklist" },
              { id: "questions" as const, label: "Client Questions & Merge" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => onTabChange(tab.id)}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                activeTab === tab.id
                  ? "bg-anchor text-anchor-ink shadow-sm"
                  : "text-muted hover:text-ink"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Second Row (on Triage tab): Filter pills + Inline search */}
        {activeTab === "triage" && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  ["all", "All"],
                  ["confirmed", "Confirmed"],
                  ["unclear", "Unclear"],
                  ["missing", "Missing"],
                  ["contradictions", "Contradictions"],
                ] as Array<[BentoFilter, string]>
              ).map(([key, label]) => {
                const active = filter === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => onFilterChange(key)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                      active
                        ? "border-accent bg-accent text-accent-ink"
                        : "border-line-inner bg-subtle text-muted hover:text-ink"
                    }`}
                  >
                    <span>{label}</span>
                    <span className="font-mono tabular-nums opacity-85">{counts[key]}</span>
                  </button>
                );
              })}

              {dismissedCount > 0 && (
                <button
                  type="button"
                  onClick={() => setShowDismissed((p) => !p)}
                  className="px-2 text-xs font-semibold text-muted hover:text-ink"
                >
                  {showDismissed ? "Hide" : "Show"} dismissed ({dismissedCount})
                </button>
              )}
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search items or quotes..."
                className="h-8 w-48 rounded-full border border-line-inner bg-subtle pl-8 pr-3 text-xs text-ink placeholder:text-muted focus:border-accent focus:outline-none sm:w-52"
              />
            </div>
          </div>
        )}
      </div>

      {/* Independently Scrollable Body */}
      <div className="pane-scroll flex-1 min-h-0 overflow-y-auto p-5 space-y-4">
        {/* ================= TAB 1: TRIAGE AUDIT ================= */}
        {activeTab === "triage" && (
          <>
            {(filter === "contradictions" ||
              (filter === "all" && audit.contradictions.length > 0)) && (
              <div className="space-y-2.5">
                <div className="text-xs font-semibold uppercase tracking-wider text-missing-text">
                  Contradictions ({audit.contradictions.length})
                </div>
                {audit.contradictions.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-line-inner bg-subtle p-5 text-center text-sm text-muted">
                    No internal scope contradictions detected.
                  </div>
                ) : (
                  audit.contradictions.map((c) => {
                    const origSpans = [c.original_span_a, c.original_span_b].filter(
                      Boolean,
                    ) as NonNullable<typeof c.original_span_a>[];
                    const sanSpans = [c.sanitized_span_a, c.sanitized_span_b].filter(
                      Boolean,
                    ) as NonNullable<typeof c.sanitized_span_a>[];
                    return (
                      <div
                        key={c.id}
                        className="rounded-2xl border border-missing-border bg-missing-bg p-4 space-y-2.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-[15px] font-semibold text-missing-text">
                            <AlertOctagon className="h-4 w-4" />
                            {c.title}
                          </span>
                          <span className="rounded-full border border-missing-border bg-surface px-2.5 py-0.5 text-xs font-semibold text-missing-text">
                            {c.verified ? "Both quotes verified" : "Unverified"}
                          </span>
                        </div>
                        <p className="text-[14px] leading-relaxed text-ink">{c.explanation}</p>
                        {origSpans.length > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              onHighlightQuote({
                                id: c.id,
                                label: c.title,
                                tone: "contradiction",
                                originalSpans: origSpans,
                                sanitizedSpans: sanSpans,
                              })
                            }
                            className="inline-flex items-center gap-1.5 rounded-xl border border-missing-border bg-surface px-3 py-1.5 text-[13.5px] font-medium text-missing-text hover:opacity-85"
                          >
                            Highlight conflict in Client Message →
                          </button>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {groups.map((statusKey) => {
              const items = filteredTriage.filter((item) => item.status === statusKey);
              if (items.length === 0 && filter === "all") return null;
              const meta = STATUS_META[statusKey];
              return (
                <div key={statusKey} className="space-y-2.5">
                  <div className="flex items-center gap-2 pt-1 text-xs font-semibold uppercase tracking-wider text-label">
                    {meta.icon}
                    <span>
                      {meta.label} ({items.length})
                    </span>
                    <div className="h-px flex-1 bg-line" />
                  </div>

                  {items.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-line-inner bg-subtle p-5 text-center text-sm text-muted">
                      No {statusKey} items match.
                    </div>
                  ) : (
                    items.map((item) => {
                      const isEditing = editingTriageId === item.id;
                      return (
                        <article
                          key={item.id}
                          className={`rounded-2xl border border-line-inner bg-subtle p-4 transition-colors hover:border-accent/50 ${
                            item.dismissed ? "opacity-55" : ""
                          }`}
                        >
                          {/* Row 1: Pillar + Status + Proof + Controls */}
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-xs font-semibold uppercase tracking-wider text-label">
                                {item.pillar_label}
                              </span>
                              <span
                                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${meta.cls}`}
                              >
                                {meta.icon}
                                {meta.label}
                              </span>
                              {item.demoted ? (
                                <span className="inline-flex items-center gap-1 rounded-full border border-missing-border bg-missing-bg px-2.5 py-0.5 text-xs font-semibold text-missing-text">
                                  <AlertTriangle className="h-3.5 w-3.5" />
                                  Auto-Demoted
                                </span>
                              ) : item.verified && item.quote ? (
                                <span className="inline-flex items-center gap-1 rounded-full border border-proof-border bg-proof-bg px-2.5 py-0.5 text-xs font-semibold text-proof-text">
                                  <ShieldCheck className="h-3.5 w-3.5" />
                                  Verified
                                </span>
                              ) : null}
                              {item.edited_by_builder && (
                                <span className="rounded-full border border-line-inner bg-surface px-2.5 py-0.5 text-xs font-semibold text-muted">
                                  Edited
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-1.5">
                              <select
                                value={item.status}
                                aria-label={`Status for ${item.title}`}
                                onChange={(e) =>
                                  onUpdateTriageItem(item.id, {
                                    status: e.target.value as TriageStatus,
                                    edited_by_builder: true,
                                  })
                                }
                                className="rounded-full border border-line-inner bg-surface px-2.5 py-1 text-xs font-semibold text-ink focus:border-accent focus:outline-none"
                              >
                                <option value="confirmed">Confirmed</option>
                                <option value="unclear">Unclear</option>
                                <option value="missing">Missing</option>
                              </select>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingTriageId(item.id);
                                  setDraftTitle(item.title);
                                  setDraftSummary(item.summary);
                                }}
                                aria-label="Edit triage item"
                                className="rounded-lg p-1.5 text-muted hover:bg-surface hover:text-ink"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  onUpdateTriageItem(item.id, { dismissed: !item.dismissed })
                                }
                                aria-label={item.dismissed ? "Restore item" : "Dismiss item"}
                                className="rounded-lg p-1.5 text-muted hover:bg-surface hover:text-ink"
                              >
                                {item.dismissed ? (
                                  <RotateCcw className="h-3.5 w-3.5" />
                                ) : (
                                  <EyeOff className="h-3.5 w-3.5" />
                                )}
                              </button>
                            </div>
                          </div>

                          {/* Row 2: Headline + Explanation */}
                          {isEditing ? (
                            <div className="mt-3 space-y-2.5">
                              <input
                                type="text"
                                value={draftTitle}
                                onChange={(e) => setDraftTitle(e.target.value)}
                                className="w-full rounded-xl border border-accent bg-surface px-3 py-2 text-[15px] font-semibold text-ink focus:outline-none"
                              />
                              <textarea
                                value={draftSummary}
                                onChange={(e) => setDraftSummary(e.target.value)}
                                rows={2}
                                className="w-full rounded-xl border border-accent bg-surface px-3 py-2 text-[14px] text-ink focus:outline-none"
                              />
                              <div className="flex gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    onUpdateTriageItem(item.id, {
                                      title: draftTitle.trim() || item.title,
                                      summary: draftSummary.trim() || item.summary,
                                      edited_by_builder: true,
                                    });
                                    setEditingTriageId(null);
                                  }}
                                  className="inline-flex items-center gap-1 rounded-full bg-anchor px-4 py-1.5 text-xs font-semibold text-anchor-ink"
                                >
                                  <Check className="h-3.5 w-3.5" />
                                  Save
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingTriageId(null)}
                                  className="inline-flex items-center gap-1 rounded-full border border-line-inner px-4 py-1.5 text-xs font-semibold text-muted"
                                >
                                  <X className="h-3.5 w-3.5" />
                                  Cancel
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="mt-2.5 space-y-1">
                              <h3 className="text-[15px] font-semibold leading-snug text-ink">
                                {item.title}
                              </h3>
                              <p className="text-[14px] leading-relaxed text-muted">
                                {item.summary}
                              </p>
                              {item.demotion_reason && (
                                <p className="pt-1 text-xs font-semibold text-missing-text">
                                  Blocked: {item.demotion_reason}.
                                </p>
                              )}
                            </div>
                          )}

                          {/* Row 3: Clickable Verbatim Quote Pill */}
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
                              className="mt-3 inline-flex max-w-full items-center gap-2 rounded-xl border border-proof-border bg-proof-bg px-3 py-1.5 text-left text-[13.5px] font-medium text-proof-text transition-colors hover:border-accent"
                            >
                              <Quote className="h-3.5 w-3.5 shrink-0" />
                              <span className="truncate">
                                &ldquo;{item.original_quote ?? item.quote}&rdquo;
                              </span>
                            </button>
                          )}
                        </article>
                      );
                    })
                  )}
                </div>
              );
            })}
          </>
        )}

        {/* ================= TAB 2: DRAFT BRIEF & CHECKLIST ================= */}
        {activeTab === "brief" && (
          <div className="space-y-6">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="text-xs font-semibold uppercase tracking-wider text-label">
                  Honest Draft Brief ({audit.brief_fields.length} Pillars)
                </div>
                <span className="text-xs font-semibold text-muted tabular-nums">
                  {audit.brief_fields.filter((f) => f.status === "confirmed").length} confirmed
                </span>
              </div>

              {audit.brief_fields.map((field) => {
                const isTbc = field.value === "To be confirmed";
                const isEditing = editingPillar === field.pillar_id;
                return (
                  <div
                    key={field.pillar_id}
                    className="rounded-2xl border border-line-inner bg-subtle p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-[15px] font-semibold text-ink">{field.label}</span>
                        <span className="font-mono text-xs text-muted">wt {field.weight}</span>
                        {field.resolved_in_followup && (
                          <span className="rounded-full border border-proof-border bg-proof-bg px-2.5 py-0.5 text-xs font-semibold text-proof-text">
                            Resolved
                          </span>
                        )}
                      </div>
                      {!isEditing && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingPillar(field.pillar_id);
                            setDraftFieldVal(field.value);
                          }}
                          className="inline-flex items-center gap-1 rounded-full border border-line-inner bg-surface px-3 py-1 text-xs font-semibold text-muted hover:text-ink"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Edit
                        </button>
                      )}
                    </div>

                    <div className="mt-2">
                      {isEditing ? (
                        <div className="space-y-2">
                          <textarea
                            value={draftFieldVal}
                            onChange={(e) => setDraftFieldVal(e.target.value)}
                            rows={2}
                            autoFocus
                            className="w-full rounded-xl border border-accent bg-surface px-3 py-2 text-[14.5px] text-ink focus:outline-none"
                          />
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                onUpdateBriefField(
                                  field.pillar_id,
                                  draftFieldVal.trim() || "To be confirmed",
                                );
                                setEditingPillar(null);
                              }}
                              className="rounded-full bg-anchor px-4 py-1.5 text-xs font-semibold text-anchor-ink"
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingPillar(null)}
                              className="rounded-full border border-line-inner px-4 py-1.5 text-xs font-semibold text-muted"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : isTbc ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-missing-border bg-missing-bg px-3 py-1 text-xs font-semibold text-missing-text">
                          <CircleDashed className="h-3.5 w-3.5" />
                          To be confirmed
                        </span>
                      ) : (
                        <p className="text-[14.5px] leading-relaxed text-ink">{field.value}</p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Confirmed-Only Deliverables Checklist */}
            <div className="space-y-3 border-t border-line pt-5">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-label">
                  Confirmed-Only Deliverables ({audit.confirmed_deliverables.length})
                </div>
                <p className="mt-1 text-sm text-muted">
                  Only code-verified confirmed items enter automatically. Unclear &amp; missing
                  items stay excluded until confirmed.
                </p>
              </div>

              {audit.confirmed_deliverables.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-line-inner bg-subtle p-5 text-center text-sm text-muted">
                  No verified confirmed deliverables yet.
                </div>
              ) : (
                <div className="space-y-2">
                  {audit.confirmed_deliverables.map((d: DeliverableItem) => (
                    <div
                      key={d.id}
                      className="flex items-start gap-3 rounded-2xl border border-confirmed-border bg-confirmed-bg/50 p-3.5"
                    >
                      <button
                        type="button"
                        onClick={() => onToggleDeliverable(d.id)}
                        aria-label="Toggle deliverable"
                        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border ${
                          d.checked
                            ? "border-accent bg-accent text-accent-ink"
                            : "border-confirmed-border bg-surface text-transparent"
                        }`}
                      >
                        <Check className="h-3.5 w-3.5" strokeWidth={3} />
                      </button>

                      <div className="min-w-0 flex-1">
                        {editingDelivId === d.id ? (
                          <div className="flex gap-2">
                            <input
                              type="text"
                              value={draftDelivText}
                              onChange={(e) => setDraftDelivText(e.target.value)}
                              className="flex-1 rounded-lg border border-accent bg-surface px-2.5 py-1 text-sm text-ink focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                if (draftDelivText.trim()) {
                                  onUpdateDeliverable(d.id, draftDelivText.trim());
                                }
                                setEditingDelivId(null);
                              }}
                              className="rounded-full bg-anchor px-3 py-1 text-xs font-semibold text-anchor-ink"
                            >
                              Save
                            </button>
                          </div>
                        ) : (
                          <>
                            <p
                              className={`text-[14.5px] font-medium text-ink ${
                                d.checked ? "line-through opacity-55" : ""
                              }`}
                            >
                              {d.text}
                            </p>
                            <div className="mt-1 text-xs font-medium text-confirmed-text">
                              {d.manual ? "Manual addition" : `Verified: ${d.pillar_label}`}
                            </div>
                          </>
                        )}
                      </div>

                      <div className="flex gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingDelivId(d.id);
                            setDraftDelivText(d.text);
                          }}
                          className="rounded p-1 text-muted hover:text-ink"
                          aria-label="Edit deliverable"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteDeliverable(d.id)}
                          className="rounded p-1 text-muted hover:text-missing-text"
                          aria-label="Delete deliverable"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newDelivText.trim()) return;
                  onAddDeliverable(newDelivText.trim());
                  setNewDelivText("");
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={newDelivText}
                  onChange={(e) => setNewDelivText(e.target.value)}
                  placeholder="Add confirmed deliverable..."
                  className="flex-1 rounded-full border border-line-inner bg-subtle px-4 py-2 text-sm text-ink placeholder:text-muted focus:border-accent focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!newDelivText.trim()}
                  className="inline-flex items-center gap-1 rounded-full bg-anchor px-4 py-2 text-xs font-semibold text-anchor-ink disabled:opacity-40"
                >
                  <Plus className="h-4 w-4" />
                  Add
                </button>
              </form>
            </div>
          </div>
        )}

        {/* ================= TAB 3: CLIENT QUESTIONS & MERGE ================= */}
        {activeTab === "questions" && (() => {
          const coverage = computeLiveQuestionCoverage(audit);
          const primaryQuestions = audit.questions.filter((item) => item.is_primary);
          const optionalQuestions = audit.questions.filter((item) => !item.is_primary);
          const includedCount = audit.questions.filter(isQuestionIncluded).length;

          const renderGapBadge = (gapType: "missing" | "unclear" | "both") => {
            if (gapType === "missing") {
              return (
                <span className="rounded-full border border-missing-border bg-missing-bg px-2 py-0.5 text-xs font-semibold text-missing-text">
                  Missing
                </span>
              );
            }
            if (gapType === "both") {
              return (
                <span className="rounded-full border border-proof-border bg-proof-bg px-2 py-0.5 text-xs font-semibold text-proof-text">
                  Missing + Unclear
                </span>
              );
            }
            return (
              <span className="rounded-full border border-unclear-border bg-unclear-bg px-2 py-0.5 text-xs font-semibold text-unclear-text">
                Unclear
              </span>
            );
          };

          const renderQuestionCard = (qItem: typeof audit.questions[number], idx: number, isOverflow: boolean) => {
            const included = isQuestionIncluded(qItem);
            const labels =
              qItem.covers_pillar_labels.length > 0
                ? qItem.covers_pillar_labels
                : [qItem.pillar_label];

            return (
              <li
                key={qItem.id}
                className={`rounded-2xl border p-4 transition-colors ${
                  included
                    ? "border-line-inner bg-subtle"
                    : "border-dashed border-line-inner bg-subtle/55"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onToggleQuestionIncluded(qItem.id)}
                      aria-label={included ? "Exclude from reply" : "Include in reply"}
                      className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded border transition-colors ${
                        included
                          ? "border-accent bg-accent text-accent-ink"
                          : "border-line-inner bg-surface text-transparent hover:border-accent"
                      }`}
                    >
                      <Check className="h-3.5 w-3.5" strokeWidth={3} />
                    </button>

                    {!isOverflow && (
                      <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-anchor font-mono text-xs font-bold text-anchor-ink tabular-nums">
                        {idx + 1}
                      </span>
                    )}

                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                        qItem.priority === "Blocker"
                          ? "border-missing-border bg-missing-bg text-missing-text"
                          : qItem.priority === "Clarify"
                            ? "border-unclear-border bg-unclear-bg text-unclear-text"
                            : "border-line-inner bg-surface text-muted"
                      }`}
                    >
                      {qItem.priority}
                    </span>

                    {renderGapBadge(qItem.gap_type)}

                    {labels.map((label) => (
                      <span
                        key={label}
                        className="rounded-full border border-line-inner bg-surface px-2.5 py-0.5 text-xs font-semibold text-ink"
                      >
                        {label}
                      </span>
                    ))}
                  </div>

                  <div className="flex items-center gap-1.5">
                    {isOverflow && (
                      <button
                        type="button"
                        onClick={() => onToggleQuestionIncluded(qItem.id)}
                        className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                          included
                            ? "border-confirmed-border bg-confirmed-bg text-confirmed-text"
                            : "border-accent bg-accent text-accent-ink hover:bg-accent-hover"
                        }`}
                      >
                        {included ? "Included ✓" : "Include in Reply"}
                      </button>
                    )}

                    {editingQId !== qItem.id && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingQId(qItem.id);
                          setDraftQText(qItem.question);
                        }}
                        className="rounded-full border border-line-inner bg-surface px-2.5 py-1 text-xs font-semibold text-muted hover:text-ink"
                      >
                        Edit
                      </button>
                    )}
                  </div>
                </div>

                {editingQId === qItem.id ? (
                  <div className="mt-2.5 space-y-2">
                    <textarea
                      value={draftQText}
                      onChange={(e) => setDraftQText(e.target.value)}
                      rows={2}
                      className="w-full rounded-xl border border-accent bg-surface px-3 py-2 text-[14.5px] text-ink focus:outline-none"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          if (draftQText.trim()) onUpdateQuestion(qItem.id, draftQText.trim());
                          setEditingQId(null);
                        }}
                        className="rounded-full bg-anchor px-4 py-1.5 text-xs font-semibold text-anchor-ink"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingQId(null)}
                        className="rounded-full border border-line-inner px-4 py-1.5 text-xs font-semibold text-muted"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <p className="mt-2 text-[15px] font-medium leading-relaxed text-ink">
                      {qItem.question}
                    </p>
                    <p className="mt-1 text-[13.5px] text-muted">{qItem.reason}</p>
                  </>
                )}
              </li>
            );
          };

          const previewMessage = formatClientQuestionsMessage(
            audit.questions,
            audit.domain_display_name,
            { tone: replyTone, mergeRound, variantIndex: replyVariant },
          );
          const toneOptions: Array<{ id: ReplyTone; label: string }> = [
            { id: "whatsapp", label: "WhatsApp" },
            { id: "email", label: "Email" },
            { id: "quick", label: "Quick Ping" },
          ];
          const followUpPlaceholder =
            mergeRound >= 1
              ? "Paste the client's next follow-up reply..."
              : "Paste the client's reply here to resolve open gaps...";

          return (
            <div className="space-y-4">
              {/* Top Header + Coverage Summary Pill */}
              {audit.questions.length === 0 ? (
                <div className="rounded-2xl border border-confirmed-border bg-confirmed-bg p-6 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-confirmed-border bg-surface text-confirmed-text">
                        <CheckCircle2 className="h-5 w-5" />
                      </span>
                      <div>
                        <h3 className="text-base font-bold text-confirmed-text">
                          Scope Complete — Ready to Quote
                        </h3>
                        <p className="mt-1 text-sm text-ink">
                          Every required {audit.domain_display_name.toLowerCase()} pillar is confirmed with verified proof.
                        </p>
                      </div>
                    </div>
                    <span className="rounded-full border border-confirmed-border bg-surface px-3 py-1 font-mono text-xs font-bold text-confirmed-text">
                      0 open gaps
                    </span>
                  </div>

                  {/* Tone & Preview */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="inline-flex rounded-full border border-confirmed-border bg-surface p-1">
                      {toneOptions.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => onReplyToneChange(t.id)}
                          className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                            replyTone === t.id
                              ? "bg-anchor text-anchor-ink"
                              : "text-muted hover:text-ink"
                          }`}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={onRephraseReply}
                      className="inline-flex items-center gap-1.5 rounded-full border border-confirmed-border bg-surface px-3 py-1.5 text-xs font-semibold text-ink hover:bg-subtle"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      Rephrase
                    </button>
                  </div>

                  <pre className="whitespace-pre-wrap rounded-xl border border-confirmed-border bg-surface p-4 font-sans text-[14px] leading-relaxed text-ink">
                    {previewMessage}
                  </pre>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={onCopyQuestions}
                      className="inline-flex items-center gap-1.5 rounded-full bg-accent px-4 py-2 text-xs font-semibold text-accent-ink hover:bg-accent-hover"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      Copy &ldquo;Ready to Quote&rdquo; Reply
                    </button>
                    <button
                      type="button"
                      onClick={onExportMarkdown}
                      className="inline-flex items-center gap-1.5 rounded-full border border-confirmed-border bg-surface px-4 py-2 text-xs font-semibold text-ink hover:bg-subtle"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Review &amp; Export Final Brief (.md)
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-[15px] font-semibold text-ink">
                          Prioritised Client Questions ({primaryQuestions.length} primary)
                        </h3>
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold tabular-nums ${
                            coverage.isFullCoverage
                              ? "border-confirmed-border bg-confirmed-bg text-confirmed-text"
                              : "border-unclear-border bg-unclear-bg text-unclear-text"
                          }`}
                        >
                          {coverage.isFullCoverage ? (
                            <>
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              {coverage.includedCount}/{coverage.totalUnresolved} gaps covered
                            </>
                          ) : (
                            <>
                              {coverage.includedCount} of {coverage.totalUnresolved} gaps included in reply
                            </>
                          )}
                        </span>
                      </div>
                      <p className="text-sm text-muted">
                        Toggle questions to include in your copied reply ({includedCount} selected). Zero missing pillars are silently dropped.
                      </p>
                    </div>
                  </div>

                  {/* Tone / Channel Switcher + Rephrase + Copyable Live Preview */}
                  <div className="rounded-2xl border border-line-inner bg-subtle p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <div className="inline-flex rounded-full border border-line-inner bg-surface p-1">
                          {toneOptions.map((t) => (
                            <button
                              key={t.id}
                              type="button"
                              onClick={() => onReplyToneChange(t.id)}
                              className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                                replyTone === t.id
                                  ? "bg-anchor text-anchor-ink"
                                  : "text-muted hover:text-ink"
                              }`}
                            >
                              {t.label}
                            </button>
                          ))}
                        </div>

                        <button
                          type="button"
                          onClick={onRephraseReply}
                          title="Cycle message phrasing"
                          className="inline-flex items-center gap-1.5 rounded-full border border-line-inner bg-surface px-3 py-1.5 text-xs font-semibold text-ink hover:border-accent"
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                          Rephrase
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={onCopyQuestions}
                        className="inline-flex items-center gap-1.5 rounded-full bg-accent px-4 py-2 text-xs font-semibold text-accent-ink hover:bg-accent-hover"
                      >
                        <Copy className="h-3.5 w-3.5" />
                        Copy Ready-to-Send Reply ({includedCount})
                      </button>
                    </div>

                    <pre className="pane-scroll max-h-40 overflow-y-auto whitespace-pre-wrap rounded-xl border border-line-inner bg-surface p-3.5 font-sans text-[13.5px] leading-relaxed text-ink">
                      {previewMessage}
                    </pre>
                  </div>

                  {/* Primary Questions List */}
                  <ol className="space-y-2.5">
                    {primaryQuestions.map((qItem, idx) => renderQuestionCard(qItem, idx, false))}
                  </ol>

                  {/* Expandable "Additional Unasked Gaps" Drawer */}
                  {optionalQuestions.length > 0 && (
                    <div className="rounded-2xl border border-line-inner bg-surface">
                      <button
                        type="button"
                        onClick={() => setOptionalOpen((p) => !p)}
                        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[14px] font-semibold text-ink">
                            + {optionalQuestions.length} more question
                            {optionalQuestions.length === 1 ? "" : "s"} for remaining gaps
                          </span>
                          <span className="rounded-full border border-line-inner bg-subtle px-2.5 py-0.5 text-xs font-semibold text-muted tabular-nums">
                            {optionalQuestions.filter(isQuestionIncluded).length} included
                          </span>
                        </div>
                        {optionalOpen ? (
                          <ChevronUp className="h-4 w-4 text-muted" />
                        ) : (
                          <ChevronDown className="h-4 w-4 text-muted" />
                        )}
                      </button>

                      {optionalOpen && (
                        <ul className="space-y-2.5 border-t border-line-inner p-4">
                          {optionalQuestions.map((qItem, idx) => renderQuestionCard(qItem, idx, true))}
                        </ul>
                      )}
                    </div>
                  )}
                </>
              )}

              {/* Collapsible Follow-Up Reply Merge */}
              <div className="rounded-2xl border border-line-inner bg-subtle">
                <button
                  type="button"
                  onClick={() => setMergeOpen((p) => !p)}
                  className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-line-inner bg-surface text-ink">
                      <MessageSquarePlus className="h-4 w-4" />
                    </span>
                    <div>
                      <div className="flex items-center gap-2 text-[14px] font-semibold text-ink">
                        <span>Paste Client Follow-Up Reply</span>
                        {mergeRound >= 1 && (
                          <span className="rounded-full border border-proof-border bg-proof-bg px-2 py-0.5 font-mono text-xs font-semibold text-proof-text">
                            Round #{mergeRound}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-muted">
                        Calls <code className="font-mono">POST /api/merge</code> to re-verify resolved scope.
                      </div>
                    </div>
                  </div>
                  {mergeOpen ? (
                    <ChevronUp className="h-4 w-4 text-muted" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-muted" />
                  )}
                </button>

                {audit.is_merged && resolvedPillarLabels.length > 0 && (
                  <div className="mx-4 mb-3 flex items-center gap-2 rounded-xl border border-confirmed-border bg-confirmed-bg px-3 py-2 text-xs font-semibold text-confirmed-text">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>Resolved: {resolvedPillarLabels.join(", ")}</span>
                  </div>
                )}

                {mergeOpen && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (isMerging || followUpText.trim().length < 10) return;
                      onRunMerge(followUpText);
                    }}
                    className="space-y-3 border-t border-line-inner p-4"
                  >
                    <textarea
                      value={followUpText}
                      onChange={(e) => onFollowUpTextChange(e.target.value)}
                      disabled={isMerging}
                      rows={4}
                      placeholder={followUpPlaceholder}
                      className="w-full resize-y rounded-xl border border-line-inner bg-surface p-3 text-[14.5px] text-ink placeholder:text-muted focus:border-accent focus:outline-none"
                    />
                    {mergeError && (
                      <div className="rounded-xl border border-missing-border bg-missing-bg px-3 py-2 text-xs font-semibold text-missing-text">
                        {mergeError}
                      </div>
                    )}
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs text-muted tabular-nums">
                        {followUpText.length.toLocaleString()} chars
                      </span>
                      <button
                        type="submit"
                        disabled={isMerging || followUpText.trim().length < 10}
                        className="inline-flex items-center gap-1.5 rounded-full bg-anchor px-4 py-2 text-xs font-semibold text-anchor-ink disabled:opacity-45"
                      >
                        {isMerging ? (
                          <>
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            Merging...
                          </>
                        ) : (
                          <>
                            <Send className="h-3.5 w-3.5" />
                            Merge &amp; Re-Verify
                          </>
                        )}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </div>
          );
        })()}
      </div>
    </section>
  );
}
