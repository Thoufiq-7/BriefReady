import { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Loader2,
  MessageSquarePlus,
  Send,
} from "lucide-react";

interface MergeDrawerProps {
  isMerging: boolean;
  mergeError: string | null;
  resolvedPillarLabels: string[];
  isMerged: boolean;
  onRunMerge: (replyText: string) => void;
}

export function MergeDrawer({
  isMerging,
  mergeError,
  resolvedPillarLabels,
  isMerged,
  onRunMerge,
}: MergeDrawerProps) {
  const [open, setOpen] = useState(false);
  const [replyText, setReplyText] = useState("");

  const canMerge = !isMerging && replyText.trim().length >= 10;

  return (
    <div className="rounded-2xl border border-line bg-canvas">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left"
      >
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-line bg-surface text-ink">
            <MessageSquarePlus className="h-4 w-4" />
          </span>
          <div>
            <div className="text-[13px] font-bold text-ink">Paste Client Follow-Up Reply</div>
            <div className="text-[11.5px] text-muted">
              Re-runs `/api/merge` verification to resolve To be confirmed pillars.
            </div>
          </div>
        </div>
        {open ? (
          <ChevronUp className="h-4 w-4 shrink-0 text-muted" />
        ) : (
          <ChevronDown className="h-4 w-4 shrink-0 text-muted" />
        )}
      </button>

      {isMerged && resolvedPillarLabels.length > 0 && (
        <div className="mx-4 mb-3 flex items-start gap-2 rounded-xl border border-confirmed-border bg-confirmed-bg px-3 py-2 text-xs text-confirmed-text">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            <strong>Resolved from follow-up:</strong> {resolvedPillarLabels.join(", ")}
          </span>
        </div>
      )}

      {open && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (canMerge) onRunMerge(replyText);
          }}
          className="space-y-3 border-t border-line p-4"
        >
          <textarea
            value={replyText}
            onChange={(e) => setReplyText(e.target.value)}
            disabled={isMerging}
            rows={4}
            placeholder="Paste the client's follow-up reply (e.g., 'Home, Menu, Reservations, Contact. We will provide copy & photos. Launch by May 20, budget $2,500.')"
            className="w-full resize-y rounded-xl border border-line bg-surface p-3 text-[13px] text-ink placeholder:text-muted/70 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
          />

          {mergeError && (
            <div className="flex items-start gap-2 rounded-xl border border-missing-border bg-missing-bg px-3 py-2 text-xs text-missing-text">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{mergeError}</span>
            </div>
          )}

          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[10.5px] text-muted tabular-nums">
              {replyText.length.toLocaleString()} chars · combined max 6,000
            </span>
            <button
              type="submit"
              disabled={!canMerge}
              className="inline-flex items-center gap-1.5 rounded-full bg-accent px-4 py-2 text-xs font-semibold text-accent-ink hover:bg-accent-hover disabled:opacity-45"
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
  );
}
