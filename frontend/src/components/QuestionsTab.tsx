import { useState } from "react";
import { AlertOctagon, Check, Copy, Download, HelpCircle, Pencil, X } from "lucide-react";
import type { ClientQuestion } from "../types/audit";
import { MergeDrawer } from "./MergeDrawer";

interface QuestionsTabProps {
  questions: ClientQuestion[];
  domainLabel: string;
  isMerging: boolean;
  mergeError: string | null;
  resolvedPillarLabels: string[];
  isMerged: boolean;
  onUpdateQuestion: (id: string, text: string) => void;
  onCopyClientMessage: () => void;
  onExportMarkdown: () => void;
  onRunMerge: (replyText: string) => void;
}

export function QuestionsTab({
  questions,
  domainLabel,
  isMerging,
  mergeError,
  resolvedPillarLabels,
  isMerged,
  onUpdateQuestion,
  onCopyClientMessage,
  onExportMarkdown,
  onRunMerge,
}: QuestionsTabProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftText, setDraftText] = useState("");

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-serif text-xl font-medium text-ink">
            Prioritised Questions ({questions.length})
          </h3>
          <p className="text-xs text-muted">
            Ordered blockers first, capped at 4–6 polite questions ready to send.
          </p>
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
            className="inline-flex items-center gap-1.5 rounded-full border border-line bg-canvas px-3.5 py-2 text-xs font-semibold text-ink hover:bg-subtle"
          >
            <Download className="h-3.5 w-3.5" />
            Export .md
          </button>
        </div>
      </div>

      {questions.length === 0 ? (
        <div className="rounded-2xl border border-confirmed-border bg-confirmed-bg p-5 text-center text-sm font-medium text-confirmed-text">
          All required {domainLabel.toLowerCase()} pillars are verified — zero open questions.
        </div>
      ) : (
        <ol className="space-y-2.5">
          {questions.map((q, idx) => {
            const isEditing = editingId === q.id;
            const isBlocker = q.priority === "blocker";
            return (
              <li key={q.id} className="rounded-2xl border border-line bg-canvas/75 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-accent font-mono text-[10.5px] font-bold text-accent-ink tabular-nums">
                      {idx + 1}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${
                        isBlocker
                          ? "border-missing-border bg-missing-bg text-missing-text"
                          : "border-unclear-border bg-unclear-bg text-unclear-text"
                      }`}
                    >
                      {isBlocker ? (
                        <AlertOctagon className="h-3 w-3" />
                      ) : (
                        <HelpCircle className="h-3 w-3" />
                      )}
                      {q.priority}
                    </span>
                    <span className="font-mono text-[10.5px] text-muted">{q.pillar_label}</span>
                    {q.edited_by_builder && (
                      <span className="rounded-full bg-subtle px-2 py-0 text-[10px] font-semibold text-muted">
                        Edited
                      </span>
                    )}
                  </div>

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

                {isEditing ? (
                  <div className="mt-2.5 space-y-2">
                    <textarea
                      value={draftText}
                      onChange={(e) => setDraftText(e.target.value)}
                      rows={2}
                      className="w-full rounded-lg border border-accent/50 bg-surface px-3 py-1.5 text-xs text-ink focus:outline-none"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          if (draftText.trim()) onUpdateQuestion(q.id, draftText.trim());
                          setEditingId(null);
                        }}
                        className="inline-flex items-center gap-1 rounded-full bg-accent px-3 py-1 text-[11px] font-semibold text-accent-ink"
                      >
                        <Check className="h-3 w-3" /> Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="inline-flex items-center gap-1 rounded-full border border-line px-3 py-1 text-[11px] font-semibold text-muted"
                      >
                        <X className="h-3 w-3" /> Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <p className="mt-2 text-[14px] font-semibold leading-snug text-ink">
                      {q.question}
                    </p>
                    <p className="mt-1 text-[11.5px] text-muted">{q.reason}</p>
                  </>
                )}
              </li>
            );
          })}
        </ol>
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
