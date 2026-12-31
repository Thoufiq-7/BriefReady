import { useState } from "react";
import {
  Check,
  CheckCircle2,
  CircleDashed,
  Pencil,
  Plus,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import type { ActiveHighlight, BriefField, DeliverableItem } from "../types/audit";

interface BriefTabProps {
  briefFields: BriefField[];
  deliverables: DeliverableItem[];
  onUpdateField: (pillarId: string, value: string) => void;
  onToggleDeliverable: (id: string) => void;
  onUpdateDeliverable: (id: string, text: string) => void;
  onDeleteDeliverable: (id: string) => void;
  onAddDeliverable: (text: string) => void;
  onHighlightQuote: (highlight: ActiveHighlight) => void;
}

export function BriefTab({
  briefFields,
  deliverables,
  onUpdateField,
  onToggleDeliverable,
  onUpdateDeliverable,
  onDeleteDeliverable,
  onAddDeliverable,
  onHighlightQuote,
}: BriefTabProps) {
  const [editingPillar, setEditingPillar] = useState<string | null>(null);
  const [draftValue, setDraftValue] = useState("");
  const [editingDelivId, setEditingDelivId] = useState<string | null>(null);
  const [draftDeliv, setDraftDeliv] = useState("");
  const [newDelivText, setNewDelivText] = useState("");

  const saveField = (pillarId: string) => {
    onUpdateField(pillarId, draftValue.trim() || "To be confirmed");
    setEditingPillar(null);
  };

  return (
    <div className="space-y-7">
      {/* Two-Column Key-Value Brief Table */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-serif text-xl font-medium text-ink">Honest Draft Brief</h3>
            <p className="text-xs text-muted">
              Click any field to edit inline. Unconfirmed pillars remain locked to{" "}
              <span className="font-semibold text-missing-text">To be confirmed</span>.
            </p>
          </div>
          <span className="rounded-full border border-line bg-subtle px-2.5 py-0.5 font-mono text-[11px] font-semibold text-muted tabular-nums">
            {briefFields.filter((f) => f.status === "confirmed").length}/{briefFields.length} confirmed
          </span>
        </div>

        <div className="overflow-hidden rounded-2xl border border-line bg-canvas">
          <table className="w-full text-left text-[13px]">
            <tbody className="divide-y divide-line">
              {briefFields.map((field) => {
                const isTbc = field.value === "To be confirmed";
                const isEditing = editingPillar === field.pillar_id;

                return (
                  <tr key={field.pillar_id} className="align-top">
                    <td className="w-40 px-4 py-3 sm:w-52">
                      <div className="font-semibold text-ink">{field.label}</div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5 font-mono text-[10px] text-muted tabular-nums">
                        <span>wt {field.weight}</span>
                        {field.resolved_in_followup && (
                          <span className="rounded-full border border-proof-border bg-proof-bg px-1.5 text-proof-text">
                            Resolved
                          </span>
                        )}
                        {field.edited_by_builder && (
                          <span className="rounded-full bg-subtle px-1.5">Edited</span>
                        )}
                      </div>
                    </td>

                    <td className="px-4 py-3">
                      {isEditing ? (
                        <div className="space-y-2">
                          <textarea
                            value={draftValue}
                            onChange={(e) => setDraftValue(e.target.value)}
                            rows={2}
                            autoFocus
                            className="w-full rounded-lg border border-accent/50 bg-surface px-3 py-1.5 text-xs text-ink focus:outline-none"
                          />
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => saveField(field.pillar_id)}
                              className="inline-flex items-center gap-1 rounded-full bg-accent px-3 py-1 text-[11px] font-semibold text-accent-ink"
                            >
                              <Check className="h-3 w-3" /> Save
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingPillar(null)}
                              className="inline-flex items-center gap-1 rounded-full border border-line px-3 py-1 text-[11px] font-semibold text-muted"
                            >
                              <X className="h-3 w-3" /> Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingPillar(field.pillar_id);
                            setDraftValue(field.value);
                          }}
                          className="group flex w-full items-start justify-between gap-2 text-left"
                        >
                          {isTbc ? (
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-missing-border bg-missing-bg px-2.5 py-0.5 text-[11.5px] font-bold text-missing-text">
                              <CircleDashed className="h-3 w-3" />
                              To be confirmed
                            </span>
                          ) : (
                            <span className="flex items-start gap-1.5 text-ink">
                              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-confirmed-text" />
                              <span>{field.value}</span>
                            </span>
                          )}
                          <Pencil className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted opacity-40 transition-opacity group-hover:opacity-100" />
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Confirmed-Only Deliverables Checklist */}
      <section className="space-y-3">
        <div className="flex items-start gap-2 rounded-2xl border border-proof-border bg-proof-bg px-4 py-3 text-[12px] text-proof-text">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            <strong>Confirmed-Only Checklist:</strong> Only backend-verified confirmed items enter
            automatically. Unclear and missing items are excluded until confirmed.
          </p>
        </div>

        <div className="space-y-2">
          {deliverables.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-line bg-canvas p-5 text-center text-xs text-muted">
              No verified confirmed deliverables yet. Add manual items below or merge a client reply.
            </div>
          ) : (
            deliverables.map((item) => {
              const isEditing = editingDelivId === item.id;
              return (
                <div
                  key={item.id}
                  className="flex items-start gap-3 rounded-2xl border border-confirmed-border bg-confirmed-bg/45 px-4 py-3"
                >
                  <button
                    type="button"
                    onClick={() => onToggleDeliverable(item.id)}
                    aria-label={item.checked ? "Uncheck deliverable" : "Check deliverable"}
                    className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border transition-colors ${
                      item.checked
                        ? "border-accent bg-accent text-accent-ink"
                        : "border-confirmed-border bg-surface text-transparent"
                    }`}
                  >
                    <Check className="h-3.5 w-3.5" strokeWidth={2.8} />
                  </button>

                  <div className="min-w-0 flex-1">
                    {isEditing ? (
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={draftDeliv}
                          onChange={(e) => setDraftDeliv(e.target.value)}
                          className="flex-1 rounded-lg border border-accent/50 bg-surface px-2.5 py-1 text-xs text-ink focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (draftDeliv.trim()) onUpdateDeliverable(item.id, draftDeliv.trim());
                            setEditingDelivId(null);
                          }}
                          className="rounded-full bg-accent px-2.5 py-1 text-[11px] font-semibold text-accent-ink"
                        >
                          Save
                        </button>
                      </div>
                    ) : (
                      <>
                        <p
                          className={`text-[13px] font-semibold text-ink ${
                            item.checked ? "line-through opacity-55" : ""
                          }`}
                        >
                          {item.text}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-[10px] uppercase tracking-wider text-muted">
                            {item.pillar_label}
                          </span>
                          {item.manual ? (
                            <span className="rounded-full bg-subtle px-2 py-0 text-[10px] font-semibold text-muted">
                              Manual
                            </span>
                          ) : (
                            item.original_span &&
                            item.sanitized_span && (
                              <button
                                type="button"
                                onClick={() =>
                                  onHighlightQuote({
                                    id: item.id,
                                    label: item.pillar_label,
                                    tone: "confirmed",
                                    originalSpans: [item.original_span!],
                                    sanitizedSpans: [item.sanitized_span!],
                                  })
                                }
                                className="rounded-full border border-proof-border bg-proof-bg px-2 py-0 font-mono text-[10px] font-semibold text-proof-text hover:border-accent"
                              >
                                &ldquo;{item.original_quote.slice(0, 34)}
                                {item.original_quote.length > 34 ? "…" : ""}&rdquo; →
                              </button>
                            )
                          )}
                        </div>
                      </>
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingDelivId(item.id);
                        setDraftDeliv(item.text);
                      }}
                      className="rounded p-1 text-muted hover:text-ink"
                      aria-label="Edit deliverable"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteDeliverable(item.id)}
                      className="rounded p-1 text-muted hover:text-missing-text"
                      aria-label="Delete deliverable"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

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
            placeholder="Add a confirmed deliverable..."
            className="flex-1 rounded-full border border-line bg-canvas px-4 py-2 text-xs text-ink placeholder:text-muted/70 focus:border-accent focus:outline-none"
          />
          <button
            type="submit"
            disabled={!newDelivText.trim()}
            className="inline-flex items-center gap-1 rounded-full bg-accent px-4 py-2 text-xs font-semibold text-accent-ink hover:bg-accent-hover disabled:opacity-40"
          >
            <Plus className="h-3.5 w-3.5" />
            Add
          </button>
        </form>
      </section>
    </div>
  );
}
