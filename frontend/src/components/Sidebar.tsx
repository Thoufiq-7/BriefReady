import {
  Clock,
  GitCompareArrows,
  Languages,
  Mail,
  MessageCircle,
  Plus,
  ShieldCheck,
  X,
} from "lucide-react";
import { Link } from "react-router-dom";
import type { Domain, SampleMessage, SessionAuditEntry } from "../types/audit";
import { BrandMark } from "./BrandMark";

interface SidebarProps {
  domain: Domain;
  samples: SampleMessage[];
  sessionAudits: SessionAuditEntry[];
  activeAuditId: string | null;
  maskPii: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onDomainChange: (domain: Domain) => void;
  onNewAudit: () => void;
  onSelectSample: (sample: SampleMessage) => void;
  onSelectSessionAudit: (entry: SessionAuditEntry) => void;
}

const DOMAIN_OPTIONS: Array<{ value: Domain; label: string }> = [
  { value: "web", label: "Web" },
  { value: "app", label: "App" },
  { value: "design", label: "Design" },
];

function SampleIcon({ id }: { id: string }) {
  if (id.includes("cafe") || id.includes("whatsapp")) {
    return <MessageCircle className="h-3.5 w-3.5 text-confirmed-text" />;
  }
  if (id.includes("app")) {
    return <Mail className="h-3.5 w-3.5 text-proof-text" />;
  }
  if (id.includes("contradictory")) {
    return <GitCompareArrows className="h-3.5 w-3.5 text-missing-text" />;
  }
  return <Languages className="h-3.5 w-3.5 text-unclear-text" />;
}

function scoreColor(score: number): string {
  if (score >= 75) return "bg-confirmed-bg text-confirmed-text border-confirmed-border";
  if (score >= 40) return "bg-unclear-bg text-unclear-text border-unclear-border";
  return "bg-missing-bg text-missing-text border-missing-border";
}

export function Sidebar({
  domain,
  samples,
  sessionAudits,
  activeAuditId,
  maskPii,
  mobileOpen,
  onCloseMobile,
  onDomainChange,
  onNewAudit,
  onSelectSample,
  onSelectSessionAudit,
}: SidebarProps) {
  const inner = (
    <div className="flex h-full w-[240px] flex-col border-r border-line bg-surface px-3.5 py-4">
      {/* Brand Lockup */}
      <div className="flex items-center justify-between px-1">
        <Link to="/" className="flex items-center gap-2 text-ink hover:opacity-85">
          <BrandMark className="h-6 w-6" />
          <span className="text-[14.5px] font-bold tracking-tight">BriefReady</span>
        </Link>
        <button
          type="button"
          onClick={onCloseMobile}
          className="rounded-lg p-1 text-muted hover:bg-subtle hover:text-ink lg:hidden"
          aria-label="Close sidebar"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Primary Action */}
      <button
        type="button"
        onClick={() => {
          onNewAudit();
          onCloseMobile();
        }}
        className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-full bg-accent px-4 py-2 text-[13px] font-semibold text-accent-ink transition-colors hover:bg-accent-hover"
      >
        <Plus className="h-4 w-4" />
        New Audit
      </button>

      {/* Domain Selector */}
      <div className="mt-4">
        <div className="mb-1.5 px-1 font-mono text-[10px] font-semibold uppercase tracking-[0.09em] text-muted">
          Domain
        </div>
        <div className="grid grid-cols-3 rounded-full border border-line bg-canvas p-0.5">
          {DOMAIN_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => onDomainChange(opt.value)}
              className={`rounded-full py-1 text-[11px] font-semibold transition-colors ${
                domain === opt.value
                  ? "bg-subtle text-ink"
                  : "text-muted hover:text-ink"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Scrollable Sections */}
      <div className="pane-scroll mt-5 flex-1 space-y-5 overflow-y-auto pr-0.5">
        {/* Sample Chats */}
        <div>
          <div className="mb-2 px-1 font-mono text-[10px] font-semibold uppercase tracking-[0.09em] text-muted">
            Sample Chats
          </div>
          <div className="space-y-1">
            {samples.length === 0 ? (
              <p className="rounded-xl border border-dashed border-line bg-canvas px-3 py-2 text-[11.5px] text-muted">
                Start backend to load samples.
              </p>
            ) : (
              samples.map((sample) => (
                <button
                  key={sample.id}
                  type="button"
                  onClick={() => {
                    onSelectSample(sample);
                    onCloseMobile();
                  }}
                  className="flex w-full items-center gap-2 rounded-xl border border-transparent px-2 py-2 text-left transition-colors hover:border-line hover:bg-canvas"
                >
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-line bg-canvas">
                    <SampleIcon id={sample.id} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12px] font-semibold text-ink">
                      {sample.title}
                    </span>
                    <span className="block font-mono text-[9.5px] uppercase tracking-wider text-muted">
                      {sample.domain} · {sample.channel}
                    </span>
                  </span>
                </button>
              ))
            )}
          </div>
        </div>

        {/* Ephemeral Session History */}
        <div>
          <div className="mb-2 flex items-center justify-between px-1">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.09em] text-muted">
              Session History
            </span>
            <span className="font-mono text-[9.5px] text-muted">RAM</span>
          </div>
          {sessionAudits.length === 0 ? (
            <div className="rounded-xl border border-dashed border-line bg-canvas px-3 py-3 text-center">
              <Clock className="mx-auto mb-1 h-3.5 w-3.5 text-muted" />
              <p className="text-[11px] text-muted">Clears on page refresh</p>
            </div>
          ) : (
            <div className="space-y-1">
              {sessionAudits.map((entry) => {
                const active = entry.id === activeAuditId;
                return (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => {
                      onSelectSessionAudit(entry);
                      onCloseMobile();
                    }}
                    className={`flex w-full items-center justify-between gap-2 rounded-xl border px-2.5 py-2 text-left transition-colors ${
                      active
                        ? "border-accent/60 bg-subtle"
                        : "border-transparent hover:border-line hover:bg-canvas"
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[12px] font-semibold text-ink">
                        {entry.title}
                      </div>
                      <div className="font-mono text-[9.5px] text-muted">
                        {entry.domain.toUpperCase()} · {entry.createdAt}
                      </div>
                    </div>
                    <span
                      className={`shrink-0 rounded-full border px-1.5 py-0 font-mono text-[10px] font-bold tabular-nums ${scoreColor(entry.score)}`}
                    >
                      {entry.score}%
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Privacy Status Pill */}
      <div className="mt-4 flex items-center gap-2 rounded-xl border border-line bg-canvas px-2.5 py-2 text-[10.5px] font-semibold text-muted">
        <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-confirmed-text" />
        <span className="truncate">Stateless · Zero DB · PII {maskPii ? "ON" : "OFF"}</span>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden shrink-0 lg:block">{inner}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-canvas/70 backdrop-blur-[2px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full shadow-editorial">{inner}</div>
        </div>
      )}
    </>
  );
}
