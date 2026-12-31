import type { AuditResponse, ClientQuestion } from "../types/audit";

export type ReplyTone = "whatsapp" | "email" | "quick";

export interface ReplyFormatOptions {
  tone?: ReplyTone;
  mergeRound?: number;
  variantIndex?: number;
  clientName?: string;
}

export function isQuestionIncluded(q: ClientQuestion): boolean {
  return q.included ?? q.is_primary;
}

export function computeLiveQuestionCoverage(audit: AuditResponse): {
  totalUnresolved: number;
  includedCount: number;
  allCoveredCount: number;
  isFullCoverage: boolean;
} {
  const unresolvedSet = new Set(
    audit.brief_fields
      .filter((f) => f.status === "missing" || f.status === "unclear")
      .map((f) => f.pillar_id),
  );
  const totalUnresolved = unresolvedSet.size || audit.question_coverage.total_unresolved_pillars;

  const includedCovered = new Set<string>();
  const allCovered = new Set<string>();

  for (const q of audit.questions) {
    const pids = q.covers_pillars.length > 0 ? q.covers_pillars : [q.pillar_id];
    for (const pid of pids) {
      if (unresolvedSet.size === 0 || unresolvedSet.has(pid)) {
        allCovered.add(pid);
        if (isQuestionIncluded(q)) includedCovered.add(pid);
      }
    }
  }

  return {
    totalUnresolved,
    includedCount: includedCovered.size,
    allCoveredCount: allCovered.size,
    isFullCoverage: totalUnresolved === 0 || includedCovered.size >= totalUnresolved,
  };
}

function interpolate(
  template: string,
  vars: { domainLabel: string; count: number; greeting: string; question: string },
): string {
  return template
    .replace(/\{greeting\}/g, vars.greeting)
    .replace(/\{domain_label\}/g, vars.domainLabel)
    .replace(/\{count\}/g, String(vars.count))
    .replace(/\{question\}/g, vars.question);
}

const INITIAL_INTROS: Record<ReplyTone, string[]> = {
  whatsapp: [
    "{greeting} Loved hearing about your {domain_label} idea. Quick couple of details before I put numbers together:",
    "{greeting} Thanks for reaching out! To give you a realistic timeline and quote, could you confirm these quick points?",
    "{greeting} Sounds like a great {domain_label}. Just {count} quick questions so I don't miss anything when quoting:",
  ],
  email: [
    "{greeting} Thanks for sharing the overview for your {domain_label}. Before I draft the scope and estimate, could you clarify a few details below?",
    "{greeting} I reviewed your initial brief for the {domain_label}. To prepare an accurate scope and timeline, could you please confirm these {count} points?",
    "{greeting} Appreciate you sending the details over. Before locking in the proposal, here are the {count} items I'd love to clarify:",
  ],
  quick: [
    "Thanks for the brief! Just need clarity on these {count} items before quoting:",
    "Quick check before I send numbers — can you confirm these {count} points?",
    "Got your message! Just {count} quick things to lock in first:",
  ],
};

const FOLLOWUP_INTROS: Record<ReplyTone, string[]> = {
  whatsapp: [
    "Super helpful, thanks! That clears up most of it — just {count} quick things left to lock in:",
    "Got those details, thank you! Almost ready to send the estimate — could you confirm these last {count} points?",
    "Awesome, thanks for the quick reply! Down to just {count} remaining questions before I put the quote together:",
  ],
  email: [
    "Thanks for the quick update! That answers most of my questions. Just {count} remaining details to confirm before I finalize the scope:",
    "Appreciate the follow-up — that filled in the key gaps. Could you confirm these final {count} points so I can send the estimate?",
    "Thanks for getting back so fast. Only {count} open details remain before I wrap up your final brief and quote:",
  ],
  quick: [
    "Thanks — that covers most of it! Last {count} quick items:",
    "Got it! Just {count} things left before quoting:",
    "Almost done — can you confirm these final {count}?",
  ],
};

const SINGLE_QUESTION_TEMPLATES: Record<ReplyTone, string[]> = {
  whatsapp: [
    "Thanks for sending that over — one last quick check before I wrap up the quote:\n\n{question}",
    "Almost ready to send numbers! Just one quick thing left to confirm:\n\n{question}",
  ],
  email: [
    "Thanks for the update! Everything else is clear — just one final detail to confirm before I finalize the estimate:\n\n{question}",
    "Appreciate the details! Before I send over the written brief and quote, could you confirm this last point?\n\n{question}",
  ],
  quick: [
    "Last quick question before I quote:\n\n{question}",
    "One final check:\n\n{question}",
  ],
};

const OUTROS: Record<ReplyTone, string[]> = {
  whatsapp: [
    "Reply whenever you get a minute and I'll put the quote together!",
    "Once you share these, I'll send over a clear scope breakdown and estimate.",
    "No rush — shoot these over when handy and I'll follow up with numbers and dates.",
  ],
  email: [
    "Once confirmed, I'll share the final brief, milestone timeline, and estimate.",
    "Feel free to reply inline — as soon as these are confirmed, I'll send a clear proposal.",
    "Once we lock these in, I'll follow up with a concise scope document and pricing.",
  ],
  quick: [
    "Once confirmed, I'll send the estimate.",
    "Send these over and I'll share numbers.",
    "Reply when ready — quote follows right after!",
  ],
};

const READY_TO_QUOTE_MESSAGES: Record<ReplyTone, string[]> = {
  whatsapp: [
    "{greeting} Thanks — we've got everything confirmed now! Zero open questions left. I'll send over the written scope and estimate shortly.",
    "{greeting} All set on my end! Every key detail is clear, so I'm putting together your quote and timeline now.",
  ],
  email: [
    "{greeting} Thank you for confirming all the details. Everything required for the {domain_label} scope is now clear with no open gaps. I'll send over the finalized brief, timeline, and quote shortly.",
    "{greeting} Thanks for getting back with those answers — we're ready to quote. I'll follow up shortly with the complete scope breakdown and pricing.",
  ],
  quick: [
    "All details confirmed — zero open gaps! Putting your quote together now.",
    "Scope is complete and clear. Sending the estimate shortly!",
  ],
};

export function formatClientQuestionsMessage(
  questions: ClientQuestion[],
  domainLabel: string,
  options: ReplyFormatOptions = {},
): string {
  const tone: ReplyTone = options.tone ?? "whatsapp";
  const mergeRound = options.mergeRound ?? 0;
  const variant = Math.max(0, options.variantIndex ?? 0);
  const name = options.clientName?.trim();
  const greeting = name
    ? tone === "email"
      ? `Hi ${name},`
      : `Hey ${name}!`
    : tone === "email"
      ? "Hi there,"
      : "Hey!";

  const selected = questions.filter(isQuestionIncluded);
  const cleanDomain = domainLabel.toLowerCase();

  if (selected.length === 0) {
    const pool = READY_TO_QUOTE_MESSAGES[tone];
    return interpolate(pool[variant % pool.length], {
      domainLabel: cleanDomain,
      count: 0,
      greeting,
      question: "",
    });
  }

  // Natural non-numbered single-question message
  if (selected.length === 1) {
    const singlePool = SINGLE_QUESTION_TEMPLATES[tone];
    const body = interpolate(singlePool[variant % singlePool.length], {
      domainLabel: cleanDomain,
      count: 1,
      greeting,
      question: selected[0].question.trim(),
    });
    const outroPool = OUTROS[tone];
    return `${body}\n\n${outroPool[variant % outroPool.length]}`;
  }

  const introPool = mergeRound >= 1 ? FOLLOWUP_INTROS[tone] : INITIAL_INTROS[tone];
  const outroPool = OUTROS[tone];
  const intro = interpolate(introPool[variant % introPool.length], {
    domainLabel: cleanDomain,
    count: selected.length,
    greeting,
    question: "",
  });
  const outro = outroPool[variant % outroPool.length];
  const numbered = selected.map((q, idx) => `${idx + 1}. ${q.question.trim()}`);

  return [intro, "", ...numbered, "", outro].join("\n");
}

export function buildBriefMarkdown(audit: AuditResponse): string {
  const { verification_summary: vs, score_breakdown: sb } = audit;
  const coverage = computeLiveQuestionCoverage(audit);

  const briefLines = audit.brief_fields.map((field) => {
    const tag =
      field.status === "confirmed"
        ? "Confirmed"
        : field.value === "To be confirmed"
          ? "To be confirmed"
          : field.status;
    const edited = field.edited_by_builder ? " *(edited by builder)*" : "";
    const resolved = field.resolved_in_followup ? " *(resolved in follow-up)*" : "";
    return `| ${field.label} | ${field.value.replace(/\|/g, "\\|")} | ${tag}${edited}${resolved} |`;
  });

  const deliverableLines =
    audit.confirmed_deliverables.length > 0
      ? audit.confirmed_deliverables.map((d) => {
          const mark = d.checked ? "x" : " ";
          const note = d.manual
            ? " *(manual)*"
            : ` *(proof: "${d.original_quote.replace(/"/g, "'")}")*`;
          return `- [${mark}] **${d.pillar_label}:** ${d.text}${note}`;
        })
      : ["- _No verified confirmed deliverables yet._"];

  const contradictionLines =
    audit.contradictions.length > 0
      ? audit.contradictions.map(
          (c) =>
            `- **${c.title}** (${c.verified ? "Verified conflict" : "Unverified flag"}): ${c.explanation}` +
            (c.original_quote_a ? `\n  - Statement A: "${c.original_quote_a}"` : "") +
            (c.original_quote_b ? `\n  - Statement B: "${c.original_quote_b}"` : ""),
        )
      : ["- None detected."];

  const includedQuestions = audit.questions.filter(isQuestionIncluded);
  const optionalQuestions = audit.questions.filter((q) => !isQuestionIncluded(q));

  const formatQLine = (q: ClientQuestion, idx: number) => {
    const labels =
      q.covers_pillar_labels.length > 0 ? q.covers_pillar_labels.join(" + ") : q.pillar_label;
    return `${idx + 1}. **[${q.priority.toUpperCase()} · ${labels} (${q.gap_type})]** ${q.question}`;
  };

  const questionLines =
    includedQuestions.length > 0
      ? includedQuestions.map(formatQLine)
      : ["- No open questions — ready to quote."];

  const optionalLines =
    optionalQuestions.length > 0
      ? [
          "",
          "### Additional Unasked Gaps (Optional)",
          "",
          ...optionalQuestions.map((q, i) => formatQLine(q, i)),
        ]
      : [];

  return [
    `# BriefReady Scoping Brief — ${audit.domain_display_name}`,
    "",
    `- **Scope Readiness Score:** ${audit.readiness_score}% (${audit.readiness_band})`,
    `- **Scoring Breakdown:** ${sb.formula_summary}`,
    `- **Quote Integrity:** ${vs.quote_integrity_pct}% verified (${vs.verified_quotes_count}/${vs.total_claims_checked} claims verified, ${vs.hallucinations_blocked_count} hallucinations blocked)`,
    `- **Question Coverage:** ${coverage.includedCount}/${coverage.totalUnresolved} unresolved gaps included in reply (${coverage.allCoveredCount}/${coverage.totalUnresolved} total mapped)`,
    `- **PII Masking:** ${audit.mask_pii_applied ? `Enabled (${audit.pii_redactions_count} redactions)` : "Disabled"}`,
    `- **Unresolved Vague Terms:** ${vs.vague_terms_count}`,
    `- **Model:** ${audit.model_used}`,
    "",
    "## Draft Brief (Zero-Assumption Standard)",
    "",
    "| Pillar | Scope Detail | Status |",
    "| :--- | :--- | :--- |",
    ...briefLines,
    "",
    "## Confirmed-Only Deliverables",
    "",
    "> Only code-verified confirmed items enter automatically. Unclear & missing items remain excluded until confirmed.",
    "",
    ...deliverableLines,
    "",
    "## Contradictions & Conflicts",
    "",
    ...contradictionLines,
    "",
    "## Selected Client Follow-Up Questions",
    "",
    ...questionLines,
    ...optionalLines,
    "",
    "---",
    "_Generated by BriefReady — stateless, zero-storage scoping workbench._",
    "",
  ].join("\n");
}

export function triggerMarkdownDownload(markdown: string, domain: string): void {
  const blob = new Blob([markdown], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  const stamp = new Date().toISOString().slice(0, 10);
  anchor.href = url;
  anchor.download = `briefready-${domain}-brief-${stamp}.md`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
