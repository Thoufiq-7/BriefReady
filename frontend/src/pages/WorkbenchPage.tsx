import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  HelpCircle,
  Info,
  ListChecks,
} from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { fetchHealth, fetchSamples, runAudit, runMergeAudit } from "../api/client";
import { BriefTab } from "../components/BriefTab";
import { IntakeHero } from "../components/IntakeHero";
import { MetricsStrip } from "../components/MetricsStrip";
import { QuestionsTab } from "../components/QuestionsTab";
import { Sidebar } from "../components/Sidebar";
import { SourcePane } from "../components/SourcePane";
import { TopBar } from "../components/TopBar";
import { TriageTab, type TriageFilterKey } from "../components/TriageTab";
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
} from "../utils/export";

type WorkbenchTab = "triage" | "brief" | "questions";

function buildSessionTitle(text: string, fallback: string): string {
  const firstLine = text
    .split(/\n+/)
    .map((line) => line.replace(/^\[INITIAL REQUEST\]\s*/i, "").trim())
    .find(Boolean);
  if (!firstLine) return fallback;
  return firstLine.length > 32 ? `${firstLine.slice(0, 32).trim()}…` : firstLine;
}

export function WorkbenchPage() {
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

  const [activeTab, setActiveTab] = useState<WorkbenchTab>("triage");
  const [triageFilter, setTriageFilter] = useState<TriageFilterKey>("all");
  const [activeHighlight, setActiveHighlight] = useState<ActiveHighlight | null>(null);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [pipelineStep, setPipelineStep] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isMerging, setIsMerging] = useState(false);
  const [mergeError, setMergeError] = useState<string | null>(null);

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
        // Silent — sidebar shows backend hint if unreachable
      });

    return () => {
      cancelled = true;
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const commitAudit = useCallback(
    (result: AuditResponse, labelHint?: string, replaceId?: string | null, demo = false) => {
      const id = replaceId ?? `audit-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const title =
        labelHint ?? buildSessionTitle(result.source_text, `${result.domain_display_name} Audit`);
      const entry: SessionAuditEntry = {
        id,
        title,
        domain: result.domain,
        score: result.readiness_score,
        band: result.readiness_band,
        createdAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        audit: result,
      };
      setActiveAuditId(id);
      setActiveAudit(result);
      setIsDemoPreview(demo);
      setActiveHighlight(null);
      setTriageFilter("all");
      setSessionAudits((prev) => [entry, ...prev.filter((item) => item.id !== id)].slice(0, 12));
    },
    [],
  );

  // Instant 1-click demo walkthrough when navigating to `/workbench?demo=true`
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
    try {
      const result = await runAudit({
        raw_text: textToAudit,
        domain: domainToAudit,
        mask_pii: maskPii,
      });
      if (isDemoParam) setSearchParams({}, { replace: true });
      commitAudit(result, undefined, null, false);
      setActiveTab("triage");
      showToast(`Live audit complete — ${result.readiness_score}% readiness`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Failed to audit client request.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleRunMerge = async (clientReply: string) => {
    if (!activeAudit) return;
    setMergeError(null);
    setIsMerging(true);
    try {
      const result = await runMergeAudit({
        original_text: activeAudit.source_text,
        client_reply: clientReply,
        domain: activeAudit.domain,
        mask_pii: maskPii,
      });
      const existingTitle = sessionAudits.find((e) => e.id === activeAuditId)?.title;
      commitAudit(result, existingTitle, activeAuditId, false);
      setActiveTab("brief");
      showToast(
        result.resolved_pillars.length > 0
          ? `Merged — ${result.resolved_pillars.length} pillar(s) resolved`
          : "Merged follow-up reply and re-verified quotes",
      );
    } catch (err) {
      setMergeError(err instanceof Error ? err.message : "Failed to merge follow-up reply.");
    } finally {
      setIsMerging(false);
    }
  };

  const handleNewAudit = () => {
    if (isDemoParam) setSearchParams({}, { replace: true });
    setActiveAudit(null);
    setActiveAuditId(null);
    setIsDemoPreview(false);
    setActiveHighlight(null);
    setErrorMessage(null);
    setMergeError(null);
    setRawText("");
  };

  const handleReset = () => {
    if (isDemoParam) setSearchParams({}, { replace: true });
    setActiveAudit(null);
    setActiveAuditId(null);
    setIsDemoPreview(false);
    setActiveHighlight(null);
    setSessionAudits([]);
    setRawText("");
    setErrorMessage(null);
    setMergeError(null);
    setDomain("web");
    setMaskPii(true);
    showToast("Session cleared");
  };

  const handleSelectSample = (sample: SampleMessage) => {
    if (isDemoParam) setSearchParams({}, { replace: true });
    setRawText(sample.raw_text);
    setDomain(sample.domain);
    setErrorMessage(null);
    setMergeError(null);
    setActiveAudit(null);
    setActiveAuditId(null);
    setIsDemoPreview(false);
    setActiveHighlight(null);
    showToast(`Loaded "${sample.title}"`);
  };

  const handleCopyQuestions = async () => {
    if (!activeAudit) return;
    const message = formatClientQuestionsMessage(
      activeAudit.questions,
      activeAudit.domain_display_name,
    );
    try {
      await navigator.clipboard.writeText(message);
      showToast("Ready-to-send questions copied");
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

  const resolvedPillarLabels = useMemo(() => {
    if (!activeAudit) return [];
    const lookup = new Map(activeAudit.brief_fields.map((bf) => [bf.pillar_id, bf.label]));
    return activeAudit.resolved_pillars.map((pid) => lookup.get(pid) ?? pid);
  }, [activeAudit]);

  return (
    <div className="flex min-h-screen bg-canvas text-ink">
      <Sidebar
        domain={activeAudit ? activeAudit.domain : domain}
        samples={samples}
        sessionAudits={sessionAudits}
        activeAuditId={activeAuditId}
        maskPii={maskPii}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        onDomainChange={(next) => {
          setDomain(next);
          if (activeAudit) showToast(`Next audit domain: ${next.toUpperCase()}`);
        }}
        onNewAudit={handleNewAudit}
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

      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar
          maskPii={maskPii}
          hasActiveAudit={activeAudit !== null}
          geminiConfigured={geminiConfigured}
          onToggleMaskPii={() => setMaskPii((prev) => !prev)}
          onCopyQuestions={handleCopyQuestions}
          onExportMarkdown={handleExportMarkdown}
          onReset={handleReset}
          onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
        />

        <main className="flex-1 overflow-y-auto">
          {!activeAudit ? (
            <IntakeHero
              rawText={rawText}
              domain={domain}
              maskPii={maskPii}
              isLoading={isLoading}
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
            <div className="mx-auto max-w-[1440px] space-y-5 p-4 sm:p-6">
              {/* Honest Sample Walkthrough Banner */}
              {isDemoPreview && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-proof-border bg-proof-bg px-4 py-2.5 text-xs text-proof-text">
                  <span className="inline-flex items-center gap-2">
                    <Info className="h-4 w-4 shrink-0" />
                    <span>
                      <strong>Interactive Sample Walkthrough:</strong> Explore click-to-highlight
                      quotes, auto-demoted hallucinations, and To be confirmed locks.
                    </span>
                  </span>
                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={() => handleRunAudit(activeAudit.source_text, activeAudit.domain)}
                    className="rounded-full bg-accent px-3.5 py-1 text-[11px] font-semibold text-accent-ink hover:bg-accent-hover disabled:opacity-50"
                  >
                    {isLoading ? "Running live audit..." : "Run Live Gemini Audit →"}
                  </button>
                </div>
              )}

              {errorMessage && (
                <div className="flex items-center gap-2 rounded-2xl border border-missing-border bg-missing-bg px-4 py-3 text-xs text-missing-text">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{errorMessage}</span>
                </div>
              )}

              <MetricsStrip
                audit={activeAudit}
                visibleTriageItems={visibleTriageItems}
                onFilterContradictions={() => {
                  setActiveTab("triage");
                  setTriageFilter("contradictions");
                }}
              />

              {/* 38% Sticky Left Source / 62% Right Tabbed Audit */}
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,38fr)_minmax(0,62fr)] lg:items-start">
                <SourcePane
                  audit={activeAudit}
                  activeHighlight={activeHighlight}
                  onClearHighlight={() => setActiveHighlight(null)}
                />

                <section className="rounded-2xl border border-line bg-surface shadow-card">
                  {/* Minimal 3-Tab Switcher */}
                  <div
                    role="tablist"
                    aria-label="Workbench views"
                    className="flex flex-wrap items-center gap-1.5 border-b border-line p-3"
                  >
                    {(
                      [
                        {
                          id: "triage" as const,
                          label: "Triage",
                          icon: <ListChecks className="h-3.5 w-3.5" />,
                          count: visibleTriageItems.length,
                        },
                        {
                          id: "brief" as const,
                          label: "Brief & Checklist",
                          icon: <FileText className="h-3.5 w-3.5" />,
                          count: activeAudit.confirmed_deliverables.length,
                        },
                        {
                          id: "questions" as const,
                          label: "Questions & Merge",
                          icon: <HelpCircle className="h-3.5 w-3.5" />,
                          count: activeAudit.questions.length,
                        },
                      ] as const
                    ).map((tab) => {
                      const active = activeTab === tab.id;
                      return (
                        <button
                          key={tab.id}
                          role="tab"
                          type="button"
                          aria-selected={active}
                          onClick={() => setActiveTab(tab.id)}
                          className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                            active
                              ? "bg-accent text-accent-ink"
                              : "text-muted hover:bg-subtle hover:text-ink"
                          }`}
                        >
                          {tab.icon}
                          <span>{tab.label}</span>
                          <span className="font-mono text-[10.5px] opacity-80 tabular-nums">
                            {tab.count}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="p-5 sm:p-6">
                    {activeTab === "triage" && (
                      <TriageTab
                        items={activeAudit.triage_items}
                        contradictions={activeAudit.contradictions}
                        filter={triageFilter}
                        onFilterChange={setTriageFilter}
                        onHighlightQuote={setActiveHighlight}
                        onUpdateItem={(id, patch: Partial<TriageItem>) =>
                          updateActiveAudit((prev) => ({
                            ...prev,
                            triage_items: prev.triage_items.map((item) =>
                              item.id === id ? { ...item, ...patch } : item,
                            ),
                          }))
                        }
                      />
                    )}

                    {activeTab === "brief" && (
                      <BriefTab
                        briefFields={activeAudit.brief_fields}
                        deliverables={activeAudit.confirmed_deliverables}
                        onUpdateField={(pillarId, value) =>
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
                        }}
                        onHighlightQuote={setActiveHighlight}
                      />
                    )}

                    {activeTab === "questions" && (
                      <QuestionsTab
                        questions={activeAudit.questions}
                        domainLabel={activeAudit.domain_display_name}
                        isMerging={isMerging}
                        mergeError={mergeError}
                        resolvedPillarLabels={resolvedPillarLabels}
                        isMerged={activeAudit.is_merged}
                        onUpdateQuestion={(id, question) =>
                          updateActiveAudit((prev) => ({
                            ...prev,
                            questions: prev.questions.map((q) =>
                              q.id === id ? { ...q, question, edited_by_builder: true } : q,
                            ),
                          }))
                        }
                        onCopyClientMessage={handleCopyQuestions}
                        onExportMarkdown={handleExportMarkdown}
                        onRunMerge={handleRunMerge}
                      />
                    )}
                  </div>
                </section>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Transient Toast */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-full border border-line bg-ink px-4 py-2 text-xs font-semibold text-canvas shadow-editorial"
        >
          {toast.toLowerCase().includes("copied") ? (
            <ClipboardCheck className="h-3.5 w-3.5" />
          ) : (
            <CheckCircle2 className="h-3.5 w-3.5" />
          )}
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
