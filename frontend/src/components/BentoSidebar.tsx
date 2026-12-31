import { useEffect, useRef, useState } from "react";
import {
  Clock,
  GitCompareArrows,
  History,
  Languages,
  Layers,
  Mail,
  MessageCircle,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  ShieldCheck,
  Sun,
  X,
} from "lucide-react";
import { Link } from "react-router-dom";
import { useTheme } from "../context/ThemeContext";
import type { Domain, SampleMessage, SessionAuditEntry } from "../types/audit";
import { BrandMark } from "./BrandMark";

const COLLAPSE_KEY = "briefready-sidebar-collapsed";
const DOMAIN_OPTIONS: Array<{ value: Domain; label: string; letter: string }> = [
  { value: "web", label: "Web", letter: "W" },
  { value: "app", label: "App", letter: "A" },
  { value: "design", label: "Design", letter: "D" },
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

function scoreChip(score: number): string {
  if (score >= 75) return "border-confirmed-border bg-confirmed-bg text-confirmed-text";
  if (score >= 40) return "border-unclear-border bg-unclear-bg text-unclear-text";
  return "border-missing-border bg-missing-bg text-missing-text";
}

interface BentoSidebarProps {
  domain: Domain;
  maskPii: boolean;
  samples: SampleMessage[];
  sessionAudits: SessionAuditEntry[];
  activeAuditId: string | null;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onDomainChange: (domain: Domain) => void;
  onNewAudit: () => void;
  onSelectSample: (sample: SampleMessage) => void;
  onSelectSessionAudit: (entry: SessionAuditEntry) => void;
}

export function BentoSidebar({
  domain,
  maskPii,
  samples,
  sessionAudits,
  activeAuditId,
  mobileOpen,
  onCloseMobile,
  onDomainChange,
  onNewAudit,
  onSelectSample,
  onSelectSessionAudit,
}: BentoSidebarProps) {
  const { theme, toggleTheme } = useTheme();
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(COLLAPSE_KEY) === "true";
    } catch {
      return false;
    }
  });
  const [openPopover, setOpenPopover] = useState<"samples" | "history" | null>(null);
  const railRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(COLLAPSE_KEY, String(collapsed));
    } catch {
      // Ignore storage errors
    }
    if (!collapsed) setOpenPopover(null);
  }, [collapsed]);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (railRef.current && !railRef.current.contains(e.target as Node)) {
        setOpenPopover(null);
      }
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, []);

  const cycleDomain = () => {
    const idx = DOMAIN_OPTIONS.findIndex((d) => d.value === domain);
    const next = DOMAIN_OPTIONS[(idx + 1) % DOMAIN_OPTIONS.length];
    onDomainChange(next.value);
  };

  const activeLetter = DOMAIN_OPTIONS.find((d) => d.value === domain)?.letter ?? "W";

  const expandedContent = (
    <div className="flex h-full w-[252px] shrink-0 flex-col rounded-[24px] border border-line bg-surface p-4 shadow-card transition-all duration-200 ease-out">
      {/* Top */}
      <div className="flex shrink-0 items-center justify-between gap-2 px-1">
        <Link to="/" className="flex items-center gap-2.5 text-ink hover:opacity-85">
          <BrandMark className="h-7 w-7" />
          <span className="text-[15px] font-bold tracking-tight">BriefReady</span>
        </Link>

        <button
          type="button"
          onClick={() => setCollapsed(true)}
          title="Collapse sidebar"
          aria-label="Collapse sidebar"
          className="hidden h-8 w-8 items-center justify-center rounded-xl border border-line-inner bg-subtle text-muted transition-colors hover:text-ink lg:inline-flex"
        >
          <PanelLeftClose className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close menu"
          className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-line-inner bg-subtle text-muted lg:hidden"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Primary CTA */}
      <button
        type="button"
        onClick={() => {
          onNewAudit();
          onCloseMobile();
        }}
        className="mt-4 flex shrink-0 w-full items-center justify-center gap-2 rounded-full bg-anchor px-4 py-2.5 text-[13.5px] font-semibold text-anchor-ink transition-opacity hover:opacity-90"
      >
        <Plus className="h-4 w-4" />
        <span>New Audit</span>
      </button>

      {/* Domain Selector Pills */}
      <div className="mt-4 shrink-0">
        <div className="mb-1.5 px-1 text-xs font-semibold uppercase tracking-wider text-label">
          Domain
        </div>
        <div className="grid grid-cols-3 gap-1 rounded-full border border-line-inner bg-subtle p-1">
          {DOMAIN_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => onDomainChange(opt.value)}
              className={`rounded-full py-1 text-xs font-semibold transition-colors ${
                domain === opt.value
                  ? "bg-surface text-ink shadow-sm"
                  : "text-muted hover:text-ink"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Scrollable Middle: Samples + Session History */}
      <div className="pane-scroll mt-5 flex-1 min-h-0 space-y-5 overflow-y-auto pr-1">
        <div>
          <div className="mb-2 px-1 text-xs font-semibold uppercase tracking-wider text-label">
            Sample Chats
          </div>
          <div className="space-y-1.5">
            {samples.length === 0 ? (
              <p className="rounded-xl border border-dashed border-line-inner bg-subtle px-3 py-2.5 text-xs text-muted">
                Connect backend to load samples.
              </p>
            ) : (
              samples.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    onSelectSample(s);
                    onCloseMobile();
                  }}
                  className="flex w-full items-center gap-2.5 rounded-xl border border-transparent bg-subtle/70 px-2.5 py-2 text-left transition-colors hover:border-line-inner hover:bg-subtle"
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-line-inner bg-surface">
                    <SampleIcon id={s.id} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-semibold text-ink">
                      {s.title}
                    </span>
                    <span className="block text-xs text-muted">
                      {s.domain.toUpperCase()} · {s.channel}
                    </span>
                  </span>
                </button>
              ))
            )}
          </div>
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between px-1">
            <span className="text-xs font-semibold uppercase tracking-wider text-label">
              Session Audits
            </span>
            <span className="text-xs font-medium text-muted">RAM</span>
          </div>
          {sessionAudits.length === 0 ? (
            <div className="rounded-xl border border-dashed border-line-inner bg-subtle/50 px-3 py-3 text-center">
              <Clock className="mx-auto mb-1 h-4 w-4 text-muted" />
              <p className="text-xs text-muted">Clears on page refresh</p>
            </div>
          ) : (
            <div className="space-y-1.5">
              {sessionAudits.map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => {
                    onSelectSessionAudit(entry);
                    onCloseMobile();
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-xl border px-2.5 py-2 text-left transition-colors ${
                    entry.id === activeAuditId
                      ? "border-accent bg-subtle"
                      : "border-transparent bg-subtle/60 hover:border-line-inner"
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[13px] font-semibold text-ink">{entry.title}</div>
                    <div className="text-xs text-muted">
                      {entry.domain.toUpperCase()} · {entry.createdAt}
                    </div>
                  </div>
                  <span
                    className={`shrink-0 rounded-full border px-2 py-0.5 font-mono text-xs font-bold tabular-nums ${scoreChip(entry.score)}`}
                  >
                    {entry.score}%
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Pinned Bottom Privacy Badge */}
      <div className="mt-4 shrink-0 flex items-center gap-2 rounded-2xl border border-confirmed-border bg-confirmed-bg px-3 py-2.5 text-xs font-semibold text-confirmed-text">
        <ShieldCheck className="h-4 w-4 shrink-0" />
        <span className="truncate">Stateless · Zero DB · PII {maskPii ? "ON" : "OFF"}</span>
      </div>
    </div>
  );

  const collapsedRail = (
    <div
      ref={railRef}
      className="relative flex h-full w-[64px] shrink-0 flex-col items-center rounded-[24px] border border-line bg-surface py-4 shadow-card transition-all duration-200 ease-out"
    >
      {/* Top Expand Toggle */}
      <button
        type="button"
        onClick={() => setCollapsed(false)}
        title="Expand sidebar"
        aria-label="Expand sidebar"
        className="flex h-10 w-10 items-center justify-center rounded-xl border border-line-inner bg-subtle text-ink transition-colors hover:border-accent"
      >
        <PanelLeftOpen className="h-4 w-4" />
      </button>

      {/* New Audit (+) */}
      <button
        type="button"
        onClick={onNewAudit}
        title="New Audit"
        aria-label="New Audit"
        className="mt-3 flex h-10 w-10 items-center justify-center rounded-full bg-anchor text-anchor-ink transition-opacity hover:opacity-90"
      >
        <Plus className="h-4 w-4" />
      </button>

      <div className="my-3 h-px w-8 bg-line" />

      {/* Domain Cycle Badge */}
      <button
        type="button"
        onClick={cycleDomain}
        title={`Domain: ${domain.toUpperCase()} (click to switch)`}
        aria-label={`Cycle domain from ${domain}`}
        className="flex h-10 w-10 items-center justify-center rounded-xl border border-line-inner bg-subtle font-mono text-sm font-bold text-ink transition-colors hover:border-accent"
      >
        {activeLetter}
      </button>

      {/* Samples Popover Trigger */}
      <button
        type="button"
        onClick={() => setOpenPopover((p) => (p === "samples" ? null : "samples"))}
        title="Sample Chats"
        aria-label="Open sample chats"
        className={`mt-2.5 flex h-10 w-10 items-center justify-center rounded-xl border transition-colors ${
          openPopover === "samples"
            ? "border-accent bg-accent text-accent-ink"
            : "border-line-inner bg-subtle text-muted hover:text-ink"
        }`}
      >
        <Layers className="h-4 w-4" />
      </button>

      {/* Session History Popover Trigger */}
      <button
        type="button"
        onClick={() => setOpenPopover((p) => (p === "history" ? null : "history"))}
        title="Session History (In-Memory)"
        aria-label="Open session history"
        className={`mt-2.5 flex h-10 w-10 items-center justify-center rounded-xl border transition-colors ${
          openPopover === "history"
            ? "border-accent bg-accent text-accent-ink"
            : "border-line-inner bg-subtle text-muted hover:text-ink"
        }`}
      >
        <History className="h-4 w-4" />
      </button>

      {/* Floating Popover */}
      {openPopover === "samples" && (
        <div className="absolute left-[74px] top-36 z-50 w-72 rounded-2xl border border-line bg-surface p-2.5 shadow-editorial">
          <div className="px-2 pb-1.5 text-xs font-semibold uppercase tracking-wider text-label">
            Sample Chats
          </div>
          <div className="space-y-1">
            {samples.length === 0 ? (
              <p className="px-2 py-2 text-xs text-muted">Start backend to load samples.</p>
            ) : (
              samples.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    onSelectSample(s);
                    setOpenPopover(null);
                  }}
                  className="flex w-full items-center gap-2.5 rounded-xl px-2 py-2 text-left transition-colors hover:bg-subtle"
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-line-inner bg-canvas">
                    <SampleIcon id={s.id} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-semibold text-ink">{s.title}</div>
                    <div className="text-xs text-muted">
                      {s.domain.toUpperCase()} · {s.channel}
                    </div>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      )}

      {openPopover === "history" && (
        <div className="absolute left-[74px] top-48 z-50 w-72 rounded-2xl border border-line bg-surface p-2.5 shadow-editorial">
          <div className="px-2 pb-1.5 text-xs font-semibold uppercase tracking-wider text-label">
            Session Audits (RAM)
          </div>
          {sessionAudits.length === 0 ? (
            <p className="px-2 py-2 text-xs text-muted">No audits yet in this session.</p>
          ) : (
            <div className="pane-scroll max-h-60 space-y-1 overflow-y-auto">
              {sessionAudits.map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => {
                    onSelectSessionAudit(entry);
                    setOpenPopover(null);
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left ${
                    entry.id === activeAuditId ? "bg-subtle" : "hover:bg-subtle"
                  }`}
                >
                  <span className="truncate text-xs font-semibold text-ink">{entry.title}</span>
                  <span
                    className={`shrink-0 rounded-full border px-2 py-0.5 font-mono text-xs font-bold tabular-nums ${scoreChip(entry.score)}`}
                  >
                    {entry.score}%
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Bottom Pinned: PII Shield Dot + Theme Toggle */}
      <div className="mt-auto flex flex-col items-center gap-2.5">
        <div
          title={`Stateless · Zero DB · PII Mask ${maskPii ? "ON" : "OFF"}`}
          className={`flex h-9 w-9 items-center justify-center rounded-xl border ${
            maskPii
              ? "border-confirmed-border bg-confirmed-bg text-confirmed-text"
              : "border-unclear-border bg-unclear-bg text-unclear-text"
          }`}
        >
          <ShieldCheck className="h-4 w-4" />
        </div>
        <button
          type="button"
          onClick={toggleTheme}
          title={`Switch to ${theme === "dark" ? "Light" : "Dark"} mode`}
          aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-line-inner bg-subtle text-muted hover:text-ink"
        >
          {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden h-full shrink-0 py-4 pl-4 lg:block">
        {collapsed ? collapsedRail : expandedContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex p-3 lg:hidden">
          <div
            className="fixed inset-0 bg-[#080A0F]/65 backdrop-blur-sm"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full">{expandedContent}</div>
        </div>
      )}
    </>
  );
}
