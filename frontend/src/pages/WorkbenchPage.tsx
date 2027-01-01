import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Download,
  Home,
  Info,
  Menu,
  Moon,
  Shield,
  ShieldOff,
  Sun,
} from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { fetchHealth, fetchSamples, runAudit, runMergeAudit } from "../api/client";
import { BentoMetricStrip } from "../components/BentoMetricStrip";
import { BentoRightPanel, type BentoFilter, type BentoTab } from "../components/BentoRightPanel";
import { BentoSidebar } from "../components/BentoSidebar";
import { BentoSourcePanel } from "../components/BentoSourcePanel";
import { NewAuditModal } from "../components/NewAuditModal";
import { useTheme } from "../context/ThemeContext";
import { buildDemoWalkthroughAudit } from "../data/demoAudit";
import type {
  ActiveHighlight,
  AuditResponse,
  DeliverableItem,
  Domain,
  SampleMessage,
  SessionAuditEntry,
  TriageItem,
} from "../types/audit";
import {
  buildBriefMarkdown,
  formatClientQuestionsMessage,
  triggerMarkdownDownload,
  type ReplyTone,
} from "../utils/export";

function buildSessionTitle(text: string, fallback: string): string {
  const firstLine = text
    .split(/\n+/)
    .map((line) => line.replace(/^\[INITIAL REQUEST\]\s*/i, "").trim())
    .find(Boolean);
  if (!firstLine) return fallback;
  return firstLine.length > 32 ? `${firstLine.slice(0, 32).trim()}…` : firstLine;
}

export function WorkbenchPage() {
  const { theme, toggleTheme } = useTheme();
  const [searchParams, setSearchParams] = useSearchParams();
  const isDemoParam = searchParams.get("demo") === "true";

  const [samples, setSamples] = useState<SampleMessage[]>([]);
  const [geminiConfigured, setGeminiConfigured] = useState<boolean | null>(null);

  const [rawText, setRawText] = useState("");
  const [domain, setDomain] = useState<Domain>("web");
  const [maskPii, setMaskPii] = useState(true);

  const [sessionAudits, setSessionAudits] = useState<SessionAuditEntry[]>([]);
  const [activeAuditId, setActiveAuditId] = useState<string | null>(null);
  const [activeAudit, setActiveAudit] = useState<AuditResponse | null>(null);
  const [isDemoPreview, setIsDemoPreview] = useState(false);

  const [activeTab, setActiveTab] = useState<BentoTab>("triage");
  const [filter, setFilter] = useState<BentoFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [activeHighlight, setActiveHighlight] = useState<ActiveHighlight | null>(null);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [showNewModal, setShowNewModal] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [isSlowRequest, setIsSlowRequest] = useState(false);
  const [pipelineStep, setPipelineStep] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isMerging, setIsMerging] = useState(false);
  const [isSlowMerge, setIsSlowMerge] = useState(false);
  const [mergeError, setMergeError] = useState<string | null>(null);
  const [mergeRound, setMergeRound] = useState(0);
  const [followUpText, setFollowUpText] = useState("");
  const [replyTone, setReplyTone] = useState<ReplyTone>("whatsapp");
  const [replyVariant, setReplyVariant] = useState(0);
  const [mergePulse, setMergePulse] = useState(false);

  const followUpInputRef = useRef<HTMLTextAreaElement>(null);
  const mergePulseTimerRef = useRef<number | null>(null);

  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetchHealth()
      .then((h) => {
        if (!cancelled) setGeminiConfigured(h.gemini_configured);
      })
      .catch(() => {
        if (!cancelled) setGeminiConfigured(null);
      });

    fetchSamples()
      .then((list) => {
        if (!cancelled) setSamples(list);
      })
      .catch(() => {
        // Silent when backend isn't running
      });

    return () => {
      cancelled = true;
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      if (mergePulseTimerRef.current) window.clearTimeout(mergePulseTimerRef.current);
    };
  }, []);

  const commitAudit = useCallback(
    (result: AuditResponse, labelHint?: string, replaceId?: string | null, demo = false) => {
      const id = replaceId ?? `audit-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const title =
        labelHint ?? buildSessionTitle(result.source_text, `${result.domain_display_name} Audit`);
      const normalized: AuditResponse = {
        ...result,
        questions: result.questions.map((q) => ({
          ...q,
          included: q.included ?? q.is_primary,
        })),
      };
      const entry: SessionAuditEntry = {
        id,
        title,
        domain: normalized.domain,
        score: normalized.readiness_score,
        band: normalized.readiness_band,
        createdAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        audit: normalized,
      };
      setActiveAuditId(id);
      setActiveAudit(normalized);
      setIsDemoPreview(demo);
      setActiveHighlight(null);
      setFilter("all");
      setSearchQuery("");
      setShowNewModal(false);
      setSessionAudits((prev) => [entry, ...prev.filter((item) => item.id !== id)].slice(0, 12));
    },
    [],
  );

  // Instant 1-click cafe walkthrough when visiting `/workbench?demo=true`
  useEffect(() => {
    if (isDemoParam && !activeAudit) {
      const demo = buildDemoWalkthroughAudit();
      commitAudit(demo, "Demo: Messy Cafe Website", "demo-cafe-walkthrough", true);
      setRawText(demo.source_text);
      setDomain("web");
      setActiveTab("triage");
    }
  }, [isDemoParam, activeAudit, commitAudit]);

  useEffect(() => {
    if (!isLoading) {
      setPipelineStep(0);
      return;
    }
    setPipelineStep(0);
    const t1 = window.setTimeout(() => setPipelineStep(1), 500);
    const t2 = window.setTimeout(() => setPipelineStep(2), 2000);
    const t3 = window.setTimeout(() => setPipelineStep(3), 3200);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [isLoading]);

  const updateActiveAudit = useCallback(
    (updater: (prev: AuditResponse) => AuditResponse) => {
      setActiveAudit((prev) => {
        if (!prev) return null;
        const next = updater(prev);
        if (activeAuditId) {
          setSessionAudits((entries) =>
            entries.map((entry) => (entry.id === activeAuditId ? { ...entry, audit: next } : entry)),
          );
        }
        return next;
      });
    },
    [activeAuditId],
  );

  const handleRunAudit = async (overrideText?: string, overrideDomain?: Domain) => {
    const textToAudit = overrideText ?? rawText;
    const domainToAudit = overrideDomain ?? domain;
    setErrorMessage(null);
    setMergeError(null);
    setIsLoading(true);
    setIsSlowRequest(false);
    try {
      const result = await runAudit(
        {
          raw_text: textToAudit,
          domain: domainToAudit,
          mask_pii: maskPii,
        },
        { onSlow: () => setIsSlowRequest(true) },
      );
      if (isDemoParam) setSearchParams({}, { replace: true });
      setMergeRound(0);
      setFollowUpText("");
      setReplyVariant(0);
      commitAudit(result, undefined, null, false);
      setActiveTab("triage");
      showToast(`Live audit complete — ${result.readiness_score}% readiness`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Failed to audit client request.");
    } finally {
      setIsSlowRequest(false);
      setIsLoading(false);
    }
  };

  const handleRunMerge = async (clientReply: string) => {
    if (!activeAudit) return;
    setMergeError(null);
    setIsMerging(true);
    setIsSlowMerge(false);
    try {
      const result = await runMergeAudit(
        {
          original_text: activeAudit.source_text,
          client_reply: clientReply,
          domain: activeAudit.domain,
          mask_pii: maskPii,
        },
        { onSlow: () => setIsSlowMerge(true) },
      );
      const existingTitle = sessionAudits.find((e) => e.id === activeAuditId)?.title;
      const nextRound = mergeRound + 1;
      setMergeRound(nextRound);
      setFollowUpText("");
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      commitAudit(result, existingTitle, activeAuditId, false);
      setActiveTab("questions");
      showToast(
        result.resolved_pillars.length > 0
          ? `Follow-up #${nextRound} merged — ${result.resolved_pillars.length} gap${result.resolved_pillars.length === 1 ? "" : "s"} resolved`
          : `Follow-up #${nextRound} merged — quotes re-verified`,
      );
    } catch (err) {
      setMergeError(err instanceof Error ? err.message : "Failed to merge follow-up reply.");
    } finally {
      setIsSlowMerge(false);
      setIsMerging(false);
    }
  };

  const handleSelectSample = (sample: SampleMessage) => {
    setRawText(sample.raw_text);
    setDomain(sample.domain);
    setErrorMessage(null);
    setMergeError(null);
    setMergeRound(0);
    setFollowUpText("");
    setReplyVariant(0);
    if (activeAudit) {
      setShowNewModal(true);
    }
    showToast(`Loaded "${sample.title}"`);
  };

  const handleFocusMergeDock = () => {
    setMergePulse(true);
    followUpInputRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    followUpInputRef.current?.focus();
    if (mergePulseTimerRef.current) window.clearTimeout(mergePulseTimerRef.current);
    mergePulseTimerRef.current = window.setTimeout(() => setMergePulse(false), 1800);
  };

  const handleLoadSampleReply = () => {
    const sampleReplies = [
      "Pages needed: Home, Menu, Reservations, Gallery, and Contact. Design references we love: https://roastlab.example and https://brewco.example using our existing logo. Target launch date is 20 June 2027. Budget is $3,000 fixed.",
      "Target audience is neighborhood coffee commuters and weekend brunch guests. We will supply all final drink menu copy and photos. Build in React hosted on Vercel with our domain roastcafe.example. Done means live deployment, 2 revision rounds, and mobile Chrome/Safari QA.",
    ];
    setFollowUpText(sampleReplies[mergeRound % sampleReplies.length]);
    handleFocusMergeDock();
  };

  const handleCopyQuestions = async () => {
    if (!activeAudit) return;
    const message = formatClientQuestionsMessage(
      activeAudit.questions,
      activeAudit.domain_display_name,
      { tone: replyTone, mergeRound, variantIndex: replyVariant },
    );
    try {
      await navigator.clipboard.writeText(message);
      showToast(
        activeAudit.questions.length === 0
          ? "Ready-to-Quote reply copied"
          : `Copied ${replyTone === "quick" ? "Quick Ping" : replyTone === "email" ? "Email" : "WhatsApp"} reply`,
      );
    } catch {
      showToast("Clipboard unavailable");
    }
  };

  const handleExportMarkdown = () => {
    if (!activeAudit) return;
    triggerMarkdownDownload(buildBriefMarkdown(activeAudit), activeAudit.domain);
    showToast("Exported brief as .md");
  };

  const visibleTriageItems = useMemo(
    () => (activeAudit ? activeAudit.triage_items.filter((t) => !t.dismissed) : []),
    [activeAudit],
  );

  return (
    <div className="flex min-h-screen bg-wb-canvas text-ink lg:h-screen lg:max-h-screen lg:overflow-hidden">
      {/* Collapsible Side Panel → 64px Thin Icon Rail */}
      <BentoSidebar
        domain={activeAudit ? activeAudit.domain : domain}
        maskPii={maskPii}
        samples={samples}
        sessionAudits={sessionAudits}
        activeAuditId={activeAuditId}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        onDomainChange={(next) => {
          setDomain(next);
          if (activeAudit) showToast(`Next audit domain: ${next.toUpperCase()}`);
        }}
        onNewAudit={() => {
          setErrorMessage(null);
          setMergeError(null);
          setMergeRound(0);
          setFollowUpText("");
          setReplyVariant(0);
          setShowNewModal(true);
        }}
        onSelectSample={handleSelectSample}
        onSelectSessionAudit={(entry) => {
          setActiveAuditId(entry.id);
          setActiveAudit(entry.audit);
          setIsDemoPreview(entry.id === "demo-cafe-walkthrough");
          setDomain(entry.domain);
          setActiveHighlight(null);
          setActiveTab("triage");
        }}
      />

      {/* Main Right Area — Fixed Height with Internal Column Scrolling */}
      <div className="flex min-w-0 flex-1 flex-col gap-4 p-4 lg:h-full lg:min-h-0 lg:overflow-hidden">
        {/* Compact Top Action Header (h-12 shrink-0) */}
        <header className="flex min-h-[48px] shrink-0 flex-wrap items-center justify-between gap-3 px-1 lg:h-12 lg:flex-nowrap">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              aria-label="Open menu"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-line bg-surface text-ink lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>

            <h1 className="text-xl font-bold tracking-tight text-ink">Scope Audit</h1>
            <span className="rounded-full border border-line bg-surface px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wide text-muted">
              {activeAudit ? activeAudit.domain : domain}
            </span>
            <Link
              to="/"
              className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold text-muted transition-colors hover:bg-surface hover:text-ink"
            >
              <Home className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Home</span>
            </Link>

            {geminiConfigured === false && (
              <span className="hidden rounded-full border border-missing-border bg-missing-bg px-2.5 py-0.5 text-xs font-semibold text-missing-text xl:inline-flex">
                Set GEMINI_API_KEY
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              role="switch"
              aria-checked={maskPii}
              onClick={() => setMaskPii((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                maskPii
                  ? "border-proof-border bg-proof-bg text-proof-text"
                  : "border-unclear-border bg-unclear-bg text-unclear-text"
              }`}
            >
              {maskPii ? <Shield className="h-3.5 w-3.5" /> : <ShieldOff className="h-3.5 w-3.5" />}
              <span>Mask PII: {maskPii ? "ON" : "OFF"}</span>
            </button>

            <button
              type="button"
              disabled={!activeAudit}
              onClick={handleExportMarkdown}
              className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 py-1.5 text-xs font-semibold text-ink transition-colors hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Export .md</span>
            </button>

            <button
              type="button"
              disabled={!activeAudit}
              onClick={handleCopyQuestions}
              className="inline-flex items-center gap-1.5 rounded-full bg-accent px-4 py-1.5 text-xs font-semibold text-accent-ink shadow-sm transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Copy className="h-3.5 w-3.5" />
              <span>Copy Questions</span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-line bg-surface text-muted transition-colors hover:text-ink"
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>

        {/* No Active Audit -> Centered Intake Card */}
        {!activeAudit ? (
          <NewAuditModal
            isModal={false}
            rawText={rawText}
            domain={domain}
            maskPii={maskPii}
            isLoading={isLoading}
            isSlow={isSlowRequest}
            activeStepIndex={pipelineStep}
            errorMessage={errorMessage}
            samples={samples}
            onRawTextChange={setRawText}
            onDomainChange={setDomain}
            onToggleMaskPii={() => setMaskPii((prev) => !prev)}
            onClear={() => {
              setRawText("");
              setErrorMessage(null);
            }}
            onRunAudit={() => handleRunAudit()}
            onSelectSample={handleSelectSample}
          />
        ) : (
          /* Active Audit -> Compact 3-Card Bento Strip + Fixed Split Columns */
          <>
            {isDemoPreview && (
              <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-2xl border border-proof-border bg-proof-bg px-4 py-2 text-xs text-proof-text">
                <span className="inline-flex items-center gap-2 font-medium">
                  <Info className="h-4 w-4 shrink-0" />
                  Demo walkthrough loaded — click quotes, check auto-demotions, or run live Gemini extraction.
                </span>
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() => handleRunAudit(activeAudit.source_text, activeAudit.domain)}
                  className="rounded-full bg-anchor px-3.5 py-1 text-xs font-semibold text-anchor-ink hover:opacity-90 disabled:opacity-50"
                >
                  {isLoading
                    ? isSlowRequest
                      ? "Waking up backend server..."
                      : "Running live..."
                    : "Run Live Audit →"}
                </button>
              </div>
            )}

            {/* 3-Card Tactile Bento Top Strip */}
            <BentoMetricStrip
              audit={activeAudit}
              visibleTriageItems={visibleTriageItems}
              onFilterSelect={(f) => {
                setActiveTab("triage");
                setFilter(f);
              }}
            />

            {/* Two Evenly Aligned Independently Scrolling Columns */}
            <div className="grid flex-1 grid-cols-1 gap-4 lg:min-h-0 lg:grid-cols-12">
              <BentoSourcePanel
                audit={activeAudit}
                activeHighlight={activeHighlight}
                followUpText={followUpText}
                mergeRound={mergeRound}
                isMerging={isMerging}
                isSlowMerge={isSlowMerge}
                mergeError={mergeError}
                isDemoPreview={isDemoPreview}
                mergePulse={mergePulse}
                followUpInputRef={followUpInputRef}
                onClearHighlight={() => setActiveHighlight(null)}
                onFollowUpTextChange={setFollowUpText}
                onLoadSampleReply={handleLoadSampleReply}
                onRunMerge={handleRunMerge}
              />

              <BentoRightPanel
                audit={activeAudit}
                activeTab={activeTab}
                filter={filter}
                searchQuery={searchQuery}
                mergeRound={mergeRound}
                replyTone={replyTone}
                replyVariant={replyVariant}
                onTabChange={setActiveTab}
                onFilterChange={setFilter}
                onSearchChange={setSearchQuery}
                onHighlightQuote={setActiveHighlight}
                onUpdateTriageItem={(id, patch: Partial<TriageItem>) =>
                  updateActiveAudit((prev) => ({
                    ...prev,
                    triage_items: prev.triage_items.map((item) =>
                      item.id === id ? { ...item, ...patch } : item,
                    ),
                  }))
                }
                onUpdateBriefField={(pillarId, value) =>
                  updateActiveAudit((prev) => ({
                    ...prev,
                    brief_fields: prev.brief_fields.map((f) =>
                      f.pillar_id === pillarId
                        ? {
                            ...f,
                            value,
                            status: value === "To be confirmed" ? "missing" : "confirmed",
                            edited_by_builder: true,
                          }
                        : f,
                    ),
                  }))
                }
                onToggleDeliverable={(id) =>
                  updateActiveAudit((prev) => ({
                    ...prev,
                    confirmed_deliverables: prev.confirmed_deliverables.map((d) =>
                      d.id === id ? { ...d, checked: !d.checked } : d,
                    ),
                  }))
                }
                onUpdateDeliverable={(id, text) =>
                  updateActiveAudit((prev) => ({
                    ...prev,
                    confirmed_deliverables: prev.confirmed_deliverables.map((d) =>
                      d.id === id ? { ...d, text, edited_by_builder: true } : d,
                    ),
                  }))
                }
                onDeleteDeliverable={(id) =>
                  updateActiveAudit((prev) => ({
                    ...prev,
                    confirmed_deliverables: prev.confirmed_deliverables.filter(
                      (d) => d.id !== id,
                    ),
                  }))
                }
                onAddDeliverable={(text) => {
                  const newItem: DeliverableItem = {
                    id: `manual-${Date.now()}`,
                    pillar_id: "manual",
                    pillar_label: "Builder Scope",
                    text,
                    source_claim_id: "manual",
                    quote: "",
                    original_quote: "",
                    sanitized_span: null,
                    original_span: null,
                    verified: false,
                    checked: false,
                    manual: true,
                    edited_by_builder: true,
                  };
                  updateActiveAudit((prev) => ({
                    ...prev,
                    confirmed_deliverables: [...prev.confirmed_deliverables, newItem],
                  }));
                  showToast("Deliverable added");
                }}
                onUpdateQuestion={(id, question) =>
                  updateActiveAudit((prev) => ({
                    ...prev,
                    questions: prev.questions.map((item) =>
                      item.id === id ? { ...item, question, edited_by_builder: true } : item,
                    ),
                  }))
                }
                onToggleQuestionIncluded={(id) =>
                  updateActiveAudit((prev) => ({
                    ...prev,
                    questions: prev.questions.map((item) =>
                      item.id === id
                        ? { ...item, included: !(item.included ?? item.is_primary) }
                        : item,
                    ),
                  }))
                }
                onReplyToneChange={(tone) => {
                  setReplyTone(tone);
                  setReplyVariant(0);
                }}
                onRephraseReply={() => setReplyVariant((v) => v + 1)}
                onCopyQuestions={handleCopyQuestions}
                onExportMarkdown={handleExportMarkdown}
                onFocusMergeDock={handleFocusMergeDock}
              />
            </div>
          </>
        )}
      </div>

      {/* + New Audit Modal */}
      {showNewModal && (
        <NewAuditModal
          isModal
          rawText={rawText}
          domain={domain}
          maskPii={maskPii}
          isLoading={isLoading}
          isSlow={isSlowRequest}
          activeStepIndex={pipelineStep}
          errorMessage={errorMessage}
          samples={samples}
          onClose={() => setShowNewModal(false)}
          onRawTextChange={setRawText}
          onDomainChange={setDomain}
          onToggleMaskPii={() => setMaskPii((prev) => !prev)}
          onClear={() => {
            setRawText("");
            setErrorMessage(null);
          }}
          onRunAudit={() => handleRunAudit()}
          onSelectSample={(sample) => {
            setRawText(sample.raw_text);
            setDomain(sample.domain);
            setErrorMessage(null);
          }}
        />
      )}

      {/* Toast */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-full border border-line bg-anchor px-4 py-2.5 text-xs font-semibold text-anchor-ink shadow-editorial"
        >
          {toast.toLowerCase().includes("copied") ? (
            <ClipboardCheck className="h-4 w-4 text-accent" />
          ) : (
            <CheckCircle2 className="h-4 w-4 text-accent" />
          )}
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
