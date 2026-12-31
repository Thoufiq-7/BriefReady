import { useState } from "react";
import {
  AlertOctagon,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  HelpCircle,
  Pencil,
  X,
} from "lucide-react";
import type { ClientQuestion } from "../types/audit";
import { isQuestionIncluded } from "../utils/export";
import { MergeDrawer } from "./MergeDrawer";

interface QuestionsTabProps {
  questions: ClientQuestion[];
  domainLabel: string;
  totalUnresolvedPillars: number;
  isMerging: boolean;
  mergeError: string | null;
  resolvedPillarLabels: string[];
  isMerged: boolean;
  onUpdateQuestion: (id: string, text: string) => void;
  onToggleQuestionIncluded: (id: string) => void;
  onCopyClientMessage: () => void;
  onExportMarkdown: () => void;
  onRunMerge: (replyText: string) => void;
}

export function QuestionsTab({
  questions,
  domainLabel,
  totalUnresolvedPillars,
  isMerging,
  mergeError,
  resolvedPillarLabels,
  isMerged,
  onUpdateQuestion,
  onToggleQuestionIncluded,
  onCopyClientMessage,
  onExportMarkdown,
  onRunMerge,
}: QuestionsTabProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftText, setDraftText] = useState("");
  const [optionalOpen, setOptionalOpen] = useState(false);

  const primaryQuestions = questions.filter((q) => q.is_primary);
  const optionalQuestions = questions.filter((q) => !q.is_primary);

  const coveredSet = new Set<string>();
  for (const q of questions) {
    if (!isQuestionIncluded(q)) continue;
    for (const pid of q.covers_pillars.length > 0 ? q.covers_pillars : [q.pillar_id]) {
      coveredSet.add(pid);
    }
  }
  const coveredCount = Math.min(totalUnresolvedPillars || coveredSet.size, coveredSet.size);
  const allCovered = totalUnresolvedPillars === 0 || coveredCount >= totalUnresolvedPillars;

  const renderCard = (q: ClientQuestion, idx: number, isOptional: boolean) => {
    const included = isQuestionIncluded(q);
    const isEditing = editingId === q.id;
    const isBlocker = q.priority === "Blocker";
    const labels = q.covers_pillar_labels.length > 0 ? q.covers_pillar_labels : [q.pillar_label];

    return (
      <div
        key={q.id}
        className={`rounded-2xl border p-4 ${
          included ? "border-line-inner bg-subtle" : "border-dashed border-line-inner bg-subtle/50"
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onToggleQuestionIncluded(q.id)}
              aria-label={included ? "Exclude question" : "Include question"}
              className={`inline-flex h-5 w-5 items-center justify-center rounded border ${
                included
                  ? "border-accent bg-accent text-accent-ink"
                  : "border-line-inner bg-surface text-transparent"
              }`}
            >
              <Check className="h-3.5 w-3.5" strokeWidth={3} />
            </button>
            {!isOptional && (
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-anchor font-mono text-xs font-bold text-anchor-ink tabular-nums">
                {idx + 1}
              </span>
            )}
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold ${
                isBlocker
                  ? "border-missing-border bg-missing-bg text-missing-text"
                  : q.priority === "Clarify"
                    ? "border-unclear-border bg-unclear-bg text-unclear-text"
                    : "border-line-inner bg-surface text-muted"
              }`}
            >
              {isBlocker ? (
                <AlertOctagon className="h-3.5 w-3.5" />
              ) : (
                <HelpCircle className="h-3.5 w-3.5" />
              )}
              {q.priority}
            </span>
            <span
              className={`rounded-full border px-2 py-0.5 text-xs font-semibold ${
                q.gap_type === "missing"
                  ? "border-missing-border bg-missing-bg text-missing-text"
                  : q.gap_type === "both"
                    ? "border-proof-border bg-proof-bg text-proof-text"
                    : "border-unclear-border bg-unclear-bg text-unclear-text"
              }`}
            >
              {q.gap_type === "both"
                ? "Missing + Unclear"
                : q.gap_type === "missing"
                  ? "Missing"
                  : "Unclear"}
            </span>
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
            {isOptional && (
              <button
                type="button"
                onClick={() => onToggleQuestionIncluded(q.id)}
                className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                  included
                    ? "border-confirmed-border bg-confirmed-bg text-confirmed-text"
                    : "border-accent bg-accent text-accent-ink"
                }`}
              >
                {included ? "Included ✓" : "Include in Reply"}
              </button>
            )}
            {!isEditing && (
              <button
                type="button"
                onClick={() => {
                  setEditingId(q.id);
                  setDraftText(q.question);
                }}
                className="rounded p-1 text-muted hover:text-ink"
                aria-label="Edit question"
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {isEditing ? (
          <div className="mt-2.5 space-y-2">
            <textarea
              value={draftText}
              onChange={(e) => setDraftText(e.target.value)}
              rows={2}
              className="w-full rounded-lg border border-accent bg-surface px-3 py-1.5 text-sm text-ink focus:outline-none"
            />
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (draftText.trim()) onUpdateQuestion(q.id, draftText.trim());
                  setEditingId(null);
                }}
                className="inline-flex items-center gap-1 rounded-full bg-anchor px-3 py-1 text-xs font-semibold text-anchor-ink"
              >
                <Check className="h-3.5 w-3.5" /> Save
              </button>
              <button
                type="button"
                onClick={() => setEditingId(null)}
                className="inline-flex items-center gap-1 rounded-full border border-line-inner px-3 py-1 text-xs font-semibold text-muted"
              >
                <X className="h-3.5 w-3.5" /> Cancel
              </button>
            </div>
          </div>
        ) : (
          <>
            <p className="mt-2 text-[14.5px] font-semibold leading-snug text-ink">{q.question}</p>
            <p className="mt-1 text-xs text-muted">{q.reason}</p>
          </>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-serif text-xl font-medium text-ink">
            Prioritised Questions ({primaryQuestions.length})
          </h3>
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold tabular-nums ${
              allCovered
                ? "border-confirmed-border bg-confirmed-bg text-confirmed-text"
                : "border-unclear-border bg-unclear-bg text-unclear-text"
            }`}
          >
            {allCovered
              ? `${coveredCount}/${totalUnresolvedPillars} gaps covered ✓`
              : `${coveredCount} of ${totalUnresolvedPillars} gaps included in reply`}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onCopyClientMessage}
            className="inline-flex items-center gap-1.5 rounded-full bg-accent px-4 py-2 text-xs font-semibold text-accent-ink hover:bg-accent-hover"
          >
            <Copy className="h-3.5 w-3.5" />
            Copy Ready-to-Send Reply
          </button>
          <button
            type="button"
            onClick={onExportMarkdown}
            className="inline-flex items-center gap-1.5 rounded-full border border-line-inner bg-surface px-3.5 py-2 text-xs font-semibold text-ink hover:bg-subtle"
          >
            <Download className="h-3.5 w-3.5" />
            Export .md
          </button>
        </div>
      </div>

      {primaryQuestions.length === 0 ? (
        <div className="rounded-2xl border border-confirmed-border bg-confirmed-bg p-5 text-center text-sm font-medium text-confirmed-text">
          All required {domainLabel.toLowerCase()} pillars are verified — zero open questions.
        </div>
      ) : (
        <div className="space-y-2.5">
          {primaryQuestions.map((q, idx) => renderCard(q, idx, false))}
        </div>
      )}

      {optionalQuestions.length > 0 && (
        <div className="rounded-2xl border border-line-inner bg-surface">
          <button
            type="button"
            onClick={() => setOptionalOpen((p) => !p)}
            className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left"
          >
            <span className="text-sm font-semibold text-ink">
              + {optionalQuestions.length} more question{optionalQuestions.length === 1 ? "" : "s"} for remaining gaps
            </span>
            {optionalOpen ? (
              <ChevronUp className="h-4 w-4 text-muted" />
            ) : (
              <ChevronDown className="h-4 w-4 text-muted" />
            )}
          </button>
          {optionalOpen && (
            <div className="space-y-2.5 border-t border-line-inner p-4">
              {optionalQuestions.map((q, idx) => renderCard(q, idx, true))}
            </div>
          )}
        </div>
      )}

      <MergeDrawer
        isMerging={isMerging}
        mergeError={mergeError}
        resolvedPillarLabels={resolvedPillarLabels}
        isMerged={isMerged}
        onRunMerge={onRunMerge}
      />
    </div>
  );
}
