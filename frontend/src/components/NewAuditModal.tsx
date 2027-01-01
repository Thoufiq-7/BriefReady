import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  GitCompareArrows,
  Languages,
  Loader2,
  Mail,
  MessageCircle,
  Shield,
  ShieldOff,
  Trash2,
  X,
} from "lucide-react";
import type { Domain, SampleMessage } from "../types/audit";

const MAX_CHARS = 6000;
const PIPELINE_STEPS = [
  "1. Masking PII",
  "2. Extracting Scope",
  "3. Verifying Quotes",
  "4. Scoring Readiness",
];

const DOMAIN_OPTIONS: Array<{ value: Domain; label: string }> = [
  { value: "web", label: "Web" },
  { value: "app", label: "App" },
  { value: "design", label: "Design" },
];

function SampleIcon({ id }: { id: string }) {
  if (id.includes("cafe") || id.includes("whatsapp")) {
    return <MessageCircle className="h-4 w-4 text-confirmed-text" />;
  }
  if (id.includes("app")) {
    return <Mail className="h-4 w-4 text-proof-text" />;
  }
  if (id.includes("contradictory")) {
    return <GitCompareArrows className="h-4 w-4 text-missing-text" />;
  }
  return <Languages className="h-4 w-4 text-unclear-text" />;
}

interface NewAuditModalProps {
  isModal: boolean;
  rawText: string;
  domain: Domain;
  maskPii: boolean;
  isLoading: boolean;
  isSlow?: boolean;
  activeStepIndex: number;
  errorMessage: string | null;
  samples: SampleMessage[];
  onClose?: () => void;
  onRawTextChange: (value: string) => void;
  onDomainChange: (domain: Domain) => void;
  onToggleMaskPii: () => void;
  onClear: () => void;
  onRunAudit: () => void;
  onSelectSample: (sample: SampleMessage) => void;
}

export function NewAuditModal({
  isModal,
  rawText,
  domain,
  maskPii,
  isLoading,
  isSlow = false,
  activeStepIndex,
  errorMessage,
  samples,
  onClose,
  onRawTextChange,
  onDomainChange,
  onToggleMaskPii,
  onClear,
  onRunAudit,
  onSelectSample,
}: NewAuditModalProps) {
  const charCount = rawText.length;
  const isOverLimit = charCount > MAX_CHARS;
  const canSubmit = !isLoading && rawText.trim().length >= 10 && !isOverLimit;

  const card = (
    <div className="w-full max-w-3xl rounded-[24px] border border-line bg-surface p-6 shadow-editorial sm:p-8">
      <div className="flex items-start justify-between gap-4">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-accent">
            Zero-Assumption Audit
          </span>
          <h2 className="mt-1 font-serif text-3xl font-medium tracking-tight text-ink">
            Paste a client request to audit scope
          </h2>
          <p className="mt-1.5 text-[15px] text-muted">
            Every confirmed claim is verified verbatim in code. Missing scope stays locked as To be confirmed.
          </p>
        </div>

        {isModal && onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close new audit dialog"
            className="rounded-full border border-line-inner bg-subtle p-2 text-muted hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Textarea */}
      <div className="mt-5">
        <div className="mb-2 flex items-center justify-between text-xs font-semibold">
          <label htmlFor="audit-raw-textarea" className="text-label">
            Raw Client Message (WhatsApp, Slack, Email, or Hinglish)
          </label>
          <span
            className={`font-mono tabular-nums ${
              isOverLimit
                ? "text-missing-text"
                : charCount > MAX_CHARS * 0.85
                  ? "text-unclear-text"
                  : "text-muted"
            }`}
          >
            {charCount.toLocaleString()} / {MAX_CHARS.toLocaleString()}
          </span>
        </div>

        <textarea
          id="audit-raw-textarea"
          value={rawText}
          onChange={(e) => onRawTextChange(e.target.value)}
          disabled={isLoading}
          rows={6}
          placeholder="Paste one raw client message here..."
          className="w-full resize-y rounded-2xl border border-line-inner bg-subtle p-4 text-[15px] leading-relaxed text-ink placeholder:text-muted/80 focus:border-accent focus:outline-none disabled:opacity-60"
        />
      </div>

      {/* Live Pipeline Stepper */}
      {isLoading && (
        <div className="mt-4 rounded-2xl border border-line-inner bg-subtle px-4 py-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {PIPELINE_STEPS.map((step, idx) => {
              const done = idx < activeStepIndex;
              const active = idx === activeStepIndex;
              return (
                <div key={step} className="flex items-center gap-1.5 text-xs font-semibold">
                  {done ? (
                    <CheckCircle2 className="h-4 w-4 text-confirmed-text" />
                  ) : active ? (
                    <Loader2 className="h-4 w-4 animate-spin text-accent" />
                  ) : (
                    <span className="h-2.5 w-2.5 rounded-full bg-line-inner" />
                  )}
                  <span className={done ? "text-confirmed-text" : active ? "text-ink" : "text-muted"}>
                    {step}
                  </span>
                </div>
              );
            })}
          </div>
          {isSlow && (
            <p className="mt-2.5 flex items-center gap-1.5 text-xs font-medium text-unclear-text">
              <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
              Waking up backend server... First request on a free tier can take up to 60 seconds.
            </p>
          )}
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2.5 rounded-2xl border border-missing-border bg-missing-bg px-4 py-3 text-sm text-missing-text"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Action Bar */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-full border border-line-inner bg-subtle p-1">
            {DOMAIN_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                disabled={isLoading}
                onClick={() => onDomainChange(opt.value)}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                  domain === opt.value
                    ? "bg-anchor text-anchor-ink"
                    : "text-muted hover:text-ink"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={isLoading}
            onClick={onToggleMaskPii}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
              maskPii
                ? "border-proof-border bg-proof-bg text-proof-text"
                : "border-unclear-border bg-unclear-bg text-unclear-text"
            }`}
          >
            {maskPii ? <Shield className="h-3.5 w-3.5" /> : <ShieldOff className="h-3.5 w-3.5" />}
            Mask PII: {maskPii ? "ON" : "OFF"}
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={isLoading || charCount === 0}
            onClick={onClear}
            className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold text-muted hover:bg-subtle hover:text-ink disabled:opacity-40"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear
          </button>

          <button
            type="button"
            disabled={!canSubmit}
            onClick={onRunAudit}
            className="inline-flex items-center gap-2 rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-accent-ink transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-45"
          >
            {isLoading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Auditing...
              </>
            ) : (
              <>
                Run Scope Audit
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </div>
      </div>

      {/* 2×2 Sample Loader Cards */}
      {samples.length > 0 && (
        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {samples.map((s) => (
            <button
              key={s.id}
              type="button"
              disabled={isLoading}
              onClick={() => onSelectSample(s)}
              className="group flex items-start gap-3 rounded-2xl border border-line-inner bg-subtle p-3.5 text-left transition-colors hover:border-accent"
            >
              <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-line-inner bg-surface">
                <SampleIcon id={s.id} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-sm font-semibold text-ink">{s.title}</span>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 text-muted group-hover:text-ink" />
                </div>
                <p className="mt-0.5 line-clamp-1 text-xs text-muted">{s.subtitle}</p>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );

  if (!isModal) {
    return (
      <div className="pane-scroll flex flex-1 min-h-0 items-center justify-center overflow-y-auto p-4 sm:p-6">
        {card}
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#080A0F]/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
    >
      <div className="pane-scroll max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-[24px]">
        {card}
      </div>
    </div>
  );
}
