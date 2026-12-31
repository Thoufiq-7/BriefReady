import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  CircleDashed,
  MessageSquare,
  Pause,
  Play,
  ShieldCheck,
} from "lucide-react";

const STAGES = [
  { key: 0, label: "1. Raw Chat" },
  { key: 1, label: "2. Verifier" },
  { key: 2, label: "3. Clean Triage" },
  { key: 3, label: "4. Honest Brief" },
] as const;

const STAGE_DURATION_MS = 3200;

export function HeroInfographic() {
  const prefersReducedMotion = useReducedMotion();
  const [stage, setStage] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused || prefersReducedMotion) return;
    const timer = window.setInterval(() => {
      setStage((prev) => (prev + 1) % STAGES.length);
    }, STAGE_DURATION_MS);
    return () => window.clearInterval(timer);
  }, [paused, prefersReducedMotion]);

  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const targetScore = 38;
  const dashOffset = circumference * (1 - targetScore / 100);

  return (
    <div className="rounded-3xl border border-line bg-surface p-5 shadow-editorial sm:p-6">
      {/* Top Frame Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-confirmed-text" />
          <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
            Deterministic Audit Pipeline
          </span>
        </div>

        <button
          type="button"
          onClick={() => setPaused((p) => !p)}
          className="inline-flex items-center gap-1.5 rounded-full border border-line bg-subtle px-2.5 py-1 text-[11px] font-semibold text-muted transition-colors hover:text-ink"
          aria-label={paused ? "Play animation" : "Pause animation"}
        >
          {paused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
          <span>{paused ? "Play" : "Live"}</span>
        </button>
      </div>

      {/* Stage Step Tabs */}
      <div className="mt-4 grid grid-cols-2 gap-1.5 sm:grid-cols-4">
        {STAGES.map((s) => {
          const active = stage === s.key;
          return (
            <button
              key={s.key}
              type="button"
              onClick={() => setStage(s.key)}
              className={`rounded-xl border px-2.5 py-2 text-left text-[11px] font-semibold transition-all ${
                active
                  ? "border-accent bg-accent text-accent-ink"
                  : "border-line bg-canvas text-muted hover:text-ink"
              }`}
            >
              <span className="block truncate">{s.label}</span>
            </button>
          );
        })}
      </div>

      {/* Animated Stage Canvas */}
      <div className="relative mt-5 min-h-[290px] overflow-hidden rounded-2xl border border-line bg-canvas p-5 sm:p-6">
        <AnimatePresence mode="wait">
          {stage === 0 && (
            <motion.div
              key="stage-0"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.42, ease: "easeInOut" }}
              className="space-y-4"
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-muted">
                  <MessageSquare className="h-3.5 w-3.5 text-confirmed-text" />
                  Incoming WhatsApp snippet
                </span>
                <span className="font-mono text-[10.5px] text-muted">82 chars</span>
              </div>

              <div className="rounded-2xl border border-line bg-surface p-4 text-[15px] leading-[1.9] text-ink">
                &ldquo;Hey! Need a{" "}
                <motion.span
                  initial={{ backgroundColor: "transparent" }}
                  animate={{ backgroundColor: "var(--br-unclear-bg)" }}
                  transition={{ delay: 0.4, duration: 0.5 }}
                  className="vague-underline rounded px-1 font-medium text-unclear-text"
                >
                  modern
                </motion.span>{" "}
                site for my cafe{" "}
                <motion.span
                  initial={{ backgroundColor: "transparent" }}
                  animate={{ backgroundColor: "var(--br-unclear-bg)" }}
                  transition={{ delay: 0.65, duration: 0.5 }}
                  className="vague-underline rounded px-1 font-medium text-unclear-text"
                >
                  ASAP
                </motion.span>{" "}
                with{" "}
                <motion.span
                  initial={{ backgroundColor: "transparent" }}
                  animate={{ backgroundColor: "var(--br-confirmed-bg)" }}
                  transition={{ delay: 0.2, duration: 0.5 }}
                  className="rounded border border-confirmed-border px-1 font-medium text-confirmed-text"
                >
                  menu &amp; booking
                </motion.span>
                . Keep it{" "}
                <motion.span
                  initial={{ backgroundColor: "transparent" }}
                  animate={{ backgroundColor: "var(--br-unclear-bg)" }}
                  transition={{ delay: 0.9, duration: 0.5 }}
                  className="vague-underline rounded px-1 font-medium text-unclear-text"
                >
                  simple
                </motion.span>
                .&rdquo;
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-confirmed-border bg-confirmed-bg px-2.5 py-1 text-[11px] font-semibold text-confirmed-text">
                  <CheckCircle2 className="h-3.5 w-3.5" />1 stated feature
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-unclear-border bg-unclear-bg px-2.5 py-1 text-[11px] font-semibold text-unclear-text">
                  <AlertTriangle className="h-3.5 w-3.5" />3 vague triggers
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-missing-border bg-missing-bg px-2.5 py-1 text-[11px] font-semibold text-missing-text">
                  <CircleDashed className="h-3.5 w-3.5" />
                  Missing: Content · Budget · Deadline
                </span>
              </div>
            </motion.div>
          )}

          {stage === 1 && (
            <motion.div
              key="stage-1"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.42, ease: "easeInOut" }}
              className="flex h-full flex-col justify-between gap-5"
            >
              <div className="text-[11.5px] font-semibold text-muted">
                Every claim passes deterministic code checks before entering your brief
              </div>

              {/* Animated SVG Pipeline Flow */}
              <div className="grid grid-cols-1 items-center gap-3 sm:grid-cols-[1fr_auto_1fr_auto_1fr]">
                <div className="rounded-xl border border-proof-border bg-proof-bg p-3 text-center">
                  <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-proof-text">
                    Stage 01
                  </div>
                  <div className="mt-1 text-[12.5px] font-bold text-ink">PII Mask</div>
                  <div className="mt-1 font-mono text-[10px] text-muted">[PHONE_1]</div>
                </div>

                <svg className="mx-auto h-5 w-8 rotate-90 sm:rotate-0" viewBox="0 0 36 20" fill="none">
                  <line x1="2" y1="10" x2="30" y2="10" stroke="var(--br-border)" strokeWidth="2" />
                  <motion.line
                    x1="2"
                    y1="10"
                    x2="30"
                    y2="10"
                    stroke="var(--br-accent)"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ duration: 0.7, ease: "easeInOut" }}
                  />
                  <path d="M26 5L32 10L26 15" stroke="var(--br-accent)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>

                <div className="rounded-xl border border-line bg-surface p-3 text-center">
                  <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted">
                    Stage 02
                  </div>
                  <div className="mt-1 text-[12.5px] font-bold text-ink">Gemini JSON</div>
                  <div className="mt-1 font-mono text-[10px] text-muted">store=False</div>
                </div>

                <svg className="mx-auto h-5 w-8 rotate-90 sm:rotate-0" viewBox="0 0 36 20" fill="none">
                  <line x1="2" y1="10" x2="30" y2="10" stroke="var(--br-border)" strokeWidth="2" />
                  <motion.line
                    x1="2"
                    y1="10"
                    x2="30"
                    y2="10"
                    stroke="var(--br-confirmed-text)"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ duration: 0.7, delay: 0.35, ease: "easeInOut" }}
                  />
                  <path d="M26 5L32 10L26 15" stroke="var(--br-confirmed-text)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>

                <div className="rounded-xl border border-confirmed-border bg-confirmed-bg p-3 text-center">
                  <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-confirmed-text">
                    Stage 03
                  </div>
                  <div className="mt-1 inline-flex items-center gap-1 text-[12.5px] font-bold text-ink">
                    <ShieldCheck className="h-3.5 w-3.5 text-confirmed-text" />
                    Verifier
                  </div>
                  <div className="mt-1 font-mono text-[10px] text-confirmed-text">substring OK</div>
                </div>
              </div>

              {/* Intercepted Hallucination Micro-Badge */}
              <motion.div
                initial={{ opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.65, duration: 0.45, ease: "easeOut" }}
                className="flex items-start gap-2.5 rounded-xl border border-missing-border bg-missing-bg px-3.5 py-2.5 text-[12px] text-missing-text"
              >
                <AlertOctagon className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <span className="font-bold">✕ Hallucinated &ldquo;5 pages&rdquo; blocked</span>
                  <span className="mt-0.5 block text-[11px] opacity-90">
                    Quote not found verbatim in source message — auto-demoted from Confirmed.
                  </span>
                </div>
              </motion.div>
            </motion.div>
          )}

          {stage === 2 && (
            <motion.div
              key="stage-2"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.42, ease: "easeInOut" }}
              className="space-y-3"
            >
              <div className="text-[11.5px] font-semibold text-muted">
                Instant, zero-clutter triage sorted by proof status
              </div>

              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.12 }}
                className="flex items-center justify-between gap-3 rounded-xl border border-confirmed-border bg-confirmed-bg p-3.5"
              >
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-confirmed-text" />
                  <div>
                    <div className="text-[13px] font-bold text-ink">Menu &amp; Booking</div>
                    <div className="font-mono text-[10.5px] text-confirmed-text">
                      &ldquo;menu &amp; booking&rdquo; · ✓ verbatim
                    </div>
                  </div>
                </div>
                <span className="rounded-full bg-surface px-2.5 py-0.5 text-[10.5px] font-bold text-confirmed-text">
                  Confirmed
                </span>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.28 }}
                className="flex items-center justify-between gap-3 rounded-xl border border-unclear-border bg-unclear-bg p-3.5"
              >
                <div className="flex items-center gap-2.5">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-unclear-text" />
                  <div>
                    <div className="text-[13px] font-bold text-ink">&ldquo;modern&rdquo;, &ldquo;ASAP&rdquo;, &ldquo;simple&rdquo;</div>
                    <div className="text-[11px] text-unclear-text">Flagged by deterministic vague-term scanner</div>
                  </div>
                </div>
                <span className="rounded-full bg-surface px-2.5 py-0.5 text-[10.5px] font-bold text-unclear-text">
                  Unclear
                </span>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.44 }}
                className="flex items-center justify-between gap-3 rounded-xl border border-missing-border bg-missing-bg p-3.5"
              >
                <div className="flex items-center gap-2.5">
                  <CircleDashed className="h-4 w-4 shrink-0 text-missing-text" />
                  <div>
                    <div className="text-[13px] font-bold text-ink">Content · Budget · Deadline</div>
                    <div className="font-mono text-[10.5px] text-missing-text">
                      Locked → &ldquo;To be confirmed&rdquo;
                    </div>
                  </div>
                </div>
                <span className="rounded-full bg-surface px-2.5 py-0.5 text-[10.5px] font-bold text-missing-text">
                  Missing
                </span>
              </motion.div>
            </motion.div>
          )}

          {stage === 3 && (
            <motion.div
              key="stage-3"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.42, ease: "easeInOut" }}
              className="flex h-full flex-col justify-between gap-4"
            >
              <div className="flex items-center gap-5 rounded-2xl border border-line bg-surface p-4">
                <div className="relative h-24 w-24 shrink-0">
                  <svg className="h-24 w-24 -rotate-90" viewBox="0 0 84 84">
                    <circle
                      cx="42"
                      cy="42"
                      r={radius}
                      fill="none"
                      stroke="var(--br-subtle)"
                      strokeWidth="7"
                    />
                    <motion.circle
                      cx="42"
                      cy="42"
                      r={radius}
                      fill="none"
                      stroke="var(--br-highlight)"
                      strokeWidth="7"
                      strokeLinecap="round"
                      strokeDasharray={circumference}
                      initial={{ strokeDashoffset: circumference }}
                      animate={{ strokeDashoffset: dashOffset }}
                      transition={{ duration: 1.0, ease: "easeOut" }}
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="font-mono text-xl font-bold text-ink tabular-nums">
                      {targetScore}%
                    </span>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="inline-flex rounded-full border border-unclear-border bg-unclear-bg px-2.5 py-0.5 text-[11px] font-bold text-unclear-text">
                    Needs Clarification
                  </span>
                  <div className="font-serif text-xl font-medium text-ink">
                    Honest Brief Ready
                  </div>
                  <p className="text-xs text-muted">
                    Weighted score computed in Python — never guessed by the model.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div className="rounded-xl border border-line bg-surface px-3.5 py-3">
                  <div className="font-mono text-[10.5px] font-semibold uppercase tracking-wider text-muted">
                    Deliverables
                  </div>
                  <div className="mt-1 text-[13px] font-bold text-ink">
                    1 Confirmed · 0 Hallucinated
                  </div>
                </div>
                <div className="rounded-xl border border-accent/50 bg-accent/10 px-3.5 py-3">
                  <div className="font-mono text-[10.5px] font-semibold uppercase tracking-wider text-ink">
                    Follow-Up Ready
                  </div>
                  <div className="mt-1 text-[13px] font-bold text-ink">
                    4 Client Questions Ready
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Subtle Progress Bar */}
      <div className="mt-4 flex gap-1.5" aria-hidden="true">
        {STAGES.map((s) => (
          <div key={s.key} className="h-1 flex-1 overflow-hidden rounded-full bg-subtle">
            <motion.div
              key={`${s.key}-${stage}-${paused}`}
              className="h-full bg-accent"
              initial={{ width: stage > s.key ? "100%" : "0%" }}
              animate={{
                width:
                  stage > s.key
                    ? "100%"
                    : stage === s.key
                      ? "100%"
                      : "0%",
              }}
              transition={{
                duration: stage === s.key && !paused && !prefersReducedMotion ? STAGE_DURATION_MS / 1000 : 0.25,
                ease: "linear",
              }}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
