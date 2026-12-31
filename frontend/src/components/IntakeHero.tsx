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
} from "lucide-react";
import type { Domain, SampleMessage } from "../types/audit";

const MAX_CHARS = 6000;
const PIPELINE_STEPS = [
  "1. Masking PII",
  "2. Extracting Scope",
  "3. Verifying Quotes",
  "4. Computing Readiness",
];

interface IntakeHeroProps {
  rawText: string;
  domain: Domain;
  maskPii: boolean;
  isLoading: boolean;
  activeStepIndex: number;
  errorMessage: string | null;
  samples: SampleMessage[];
  onRawTextChange: (value: string) => void;
  onDomainChange: (domain: Domain) => void;
  onToggleMaskPii: () => void;
  onClear: () => void;
  onRunAudit: () => void;
  onSelectSample: (sample: SampleMessage) => void;
}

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

export function IntakeHero({
  rawText,
  domain,
  maskPii,
  isLoading,
  activeStepIndex,
  errorMessage,
  samples,
  onRawTextChange,
  onDomainChange,
  onToggleMaskPii,
  onClear,
  onRunAudit,
  onSelectSample,
}: IntakeHeroProps) {
  const charCount = rawText.length;
  const isOverLimit = charCount > MAX_CHARS;
  const canSubmit = !isLoading && rawText.trim().length >= 10 && !isOverLimit;

  return (
    <div className="mx-auto flex max-w-3xl flex-col px-5 py-10 sm:px-8 sm:py-14">
      <div className="text-center">
        <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.09em] text-highlight">
          Zero-Assumption Triage
        </span>
        <h1 className="mt-2 font-serif text-3xl font-medium tracking-tight text-ink sm:text-[42px] sm:leading-[1.1]">
          Paste a client message to audit scope
        </h1>
        <p className="mt-2.5 text-sm text-muted sm:text-[15px]">
          Every confirmed claim must match verbatim text. Missing decisions stay locked as To be confirmed.
        </p>
      </div>

      {/* Single-Focus Input Card */}
      <div className="mt-8 rounded-3xl border border-line bg-surface p-5 shadow-card sm:p-6">
        <div className="flex items-center justify-between gap-2 pb-2.5">
          <label
            htmlFor="client-request-input"
            className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted"
          >
            Raw Request (WhatsApp, Slack, Email, or Hinglish)
          </label>
          <span
            className={`font-mono text-[11px] font-semibold tabular-nums ${
              isOverLimit
                ? "text-missing-text"
                : charCount > MAX_CHARS * 0.85
                  ? "text-unclear-text"
                  : "text-muted"
            }`}
          >
            {charCount.toLocaleString()} / {MAX_CHARS.toLocaleString()} chars
          </span>
        </div>

        <textarea
          id="client-request-input"
          value={rawText}
          onChange={(e) => onRawTextChange(e.target.value)}
          disabled={isLoading}
          rows={6}
          placeholder="Paste one messy client message here..."
          className="w-full resize-y rounded-2xl border border-line bg-canvas p-4 text-[14.5px] leading-relaxed text-ink placeholder:text-muted/70 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25 disabled:opacity-60"
        />

        {isLoading && (
          <div className="mt-4 rounded-2xl border border-line bg-canvas px-4 py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              {PIPELINE_STEPS.map((step, idx) => {
                const done = idx < activeStepIndex;
                const active = idx === activeStepIndex;
                return (
                  <div key={step} className="flex items-center gap-1.5 text-[11.5px] font-semibold">
                    {done ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-confirmed-text" />
                    ) : active ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-accent" />
                    ) : (
                      <span className="h-2 w-2 rounded-full bg-border" />
                    )}
                    <span className={done ? "text-confirmed-text" : active ? "text-ink" : "text-muted"}>
                      {step}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-2xl border border-missing-border bg-missing-bg px-4 py-3 text-xs text-missing-text"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-full border border-line bg-canvas p-0.5">
              {DOMAIN_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  disabled={isLoading}
                  onClick={() => onDomainChange(opt.value)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                    domain === opt.value
                      ? "bg-subtle text-ink"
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
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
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
              className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold text-muted hover:bg-subtle hover:text-ink disabled:opacity-40"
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
                  Audit Scope
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Minimal 2×2 Sample Launcher Grid */}
      {samples.length > 0 && (
        <div className="mt-7 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          {samples.map((sample) => (
            <button
              key={sample.id}
              type="button"
              disabled={isLoading}
              onClick={() => onSelectSample(sample)}
              className="group flex items-start gap-3.5 rounded-2xl border border-line bg-surface p-4 text-left transition-colors hover:border-ink/30"
            >
              <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-line bg-canvas">
                <SampleIcon id={sample.id} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-[13.5px] font-bold text-ink">{sample.title}</span>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-ink" />
                </div>
                <p className="mt-1 line-clamp-2 text-[12px] leading-snug text-muted">
                  {sample.subtitle}
                </p>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
