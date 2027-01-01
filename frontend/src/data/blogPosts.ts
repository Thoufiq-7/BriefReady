export type DeepDiveCategory =
  | "The Problem"
  | "Anti-Hallucination Engine"
  | "Privacy by Design"
  | "Closed-Loop Triage";

export interface DeepDiveSection {
  heading: string;
  paragraphs: string[];
  callout?: string;
}

export interface DeepDivePost {
  number: string;
  slug: string;
  title: string;
  excerpt: string;
  category: DeepDiveCategory;
  readTime: string;
  tagTone: "berry" | "amber";
  coverVariant: "modern-simple" | "substring-guard" | "nine-pillars" | "hinglish-chat";
  keyTakeaways: string[];
  sections: DeepDiveSection[];
}

export const INSIDE_POSTS: DeepDivePost[] = [
  {
    number: "01",
    slug: "why-freelance-scope-creep-starts-in-whatsapp",
    title: "Why Freelance Scope Creep Starts in WhatsApp",
    excerpt:
      "How vague words like 'modern', 'ASAP', and 'affordable' quietly turn short referral chats into unpaid rework before a single line of code is written.",
    category: "The Problem",
    readTime: "3 min read",
    tagTone: "amber",
    coverVariant: "modern-simple",
    keyTakeaways: [
      "Subjective adjectives ('modern', 'clean', 'simple') hide unpriced layout, motion, and revision expectations.",
      "Open-ended placeholders ('etc.', 'and more') leave sitemaps and integrations unbounded.",
      "BriefReady flags 34 curated English & Hinglish triggers deterministically before you send an estimate.",
    ],
    sections: [
      {
        heading: "Where unpriced rework actually begins",
        paragraphs: [
          "Most solo freelancers and small studios don't lose margin halfway through coding—they lose it during the five-minute WhatsApp reply where an ambiguous brief gets answered with a ballpark quote.",
          "When a message asks for a 'modern, simple site ASAP with menu & booking, etc.', both sides imagine different deliverables. By week three, 'simple' has quietly expanded into custom photography, copywriting, and mobile polish.",
        ],
        callout:
          "If a requirement cannot be verified verbatim or tested as done on launch day, BriefReady keeps it out of Confirmed Scope.",
      },
      {
        heading: "Built for the builder's side of the desk",
        paragraphs: [
          "BriefReady never asks your client to log in or fill out a 20-field procurement form. Paste the raw message once, spot every risk in seconds, and reply with concise, human follow-up questions.",
        ],
      },
    ],
  },
  {
    number: "02",
    slug: "deterministic-quote-verification",
    title: "Deterministic Quote Verification",
    excerpt:
      "How our 7-stage FastAPI backend verifies every confirmed requirement character-for-character against the original text and auto-demotes unverified LLM claims.",
    category: "Anti-Hallucination Engine",
    readTime: "4 min read",
    tagTone: "berry",
    coverVariant: "substring-guard",
    keyTakeaways: [
      "Every confirmed LLM claim must carry an exact verbatim substring verified by Python offset matching.",
      "Unverified or fabricated claims are automatically demoted from Confirmed to Unclear and blocked from Deliverables.",
      "Stitched quotes joined across rounds only pass when every individual segment (>= 12 chars) matches verbatim.",
    ],
    sections: [
      {
        heading: "Never trust raw LLM confidence",
        paragraphs: [
          "Standard chatbots are rewarded for sounding complete—so when a client forgets to mention pages, hosting, or budget, models routinely invent plausible filler.",
          "BriefReady separates extraction from truth enforcement: Gemini extracts candidate JSON inside XML-delimited `<client_message>` tags, while deterministic Python code verifies every quote, normalizes smart quotes and whitespace, maps exact `[start, end]` character spans, and locks unmentioned pillars strictly to 'To be confirmed'.",
        ],
        callout:
          "Zero quote in source text = instant auto-demotion + blocked from Confirmed-Only Deliverables.",
      },
      {
        heading: "Transparent, code-computed readiness scoring",
        paragraphs: [
          "Scores are never self-reported by the model. Python calculates weighted pillar coverage (Confirmed = 1.0, Unclear = 0.30, Missing = 0.0) minus capped penalties for verified contradictions and blocked hallucinations.",
        ],
      },
    ],
  },
  {
    number: "03",
    slug: "stateless-zero-storage-pii-masking",
    title: "Stateless & Zero-Storage PII Masking",
    excerpt:
      "Automatic regex redaction of phone numbers, emails, URLs, and handles before inference—paired with zero database persistence and zero text logging.",
    category: "Privacy by Design",
    readTime: "3 min read",
    tagTone: "berry",
    coverVariant: "hinglish-chat",
    keyTakeaways: [
      "Phone numbers (including +91 and 10-digit Indian formats), emails, URLs, and @handles become tokens before leaving the server.",
      "Bidirectional offset mapping keeps click-to-highlight exact in both Raw Input and Masked Sent to AI views.",
      "No database, no disk retention, Cache-Control: no-store, and Gemini store=False on every request.",
    ],
    sections: [
      {
        heading: "Protect client contact details by default",
        paragraphs: [
          "First-contact messages routinely include personal mobile numbers, client emails, and private staging links. With Mask PII enabled by default, BriefReady scrubs sensitive entities into deterministic tokens ([PHONE_1], [EMAIL_1], [URL_1], [HANDLE_1]) before calling Gemini.",
          "Switch the pinned source viewer between Raw Input and Masked Sent to AI to verify exactly what left your workspace.",
        ],
      },
      {
        heading: "Truly stateless end-to-end",
        paragraphs: [
          "Audits live strictly in browser RAM for the active tab. Closing or refreshing wipes the session cleanly—and the backend logs metadata counts only, never client messages or quotes.",
        ],
      },
    ],
  },
  {
    number: "04",
    slug: "from-raw-message-to-ready-to-quote",
    title: "From Raw Message to 100% Ready-to-Quote",
    excerpt:
      "How multi-round follow-up merging resolves vague triggers, unlocks 'To be confirmed' pillars, and exports a builder-ready Markdown brief automatically.",
    category: "Closed-Loop Triage",
    readTime: "4 min read",
    tagTone: "amber",
    coverVariant: "nine-pillars",
    keyTakeaways: [
      "All unresolved pillars are covered—up to 6 balanced primary questions plus expandable optional gaps so nothing is dropped.",
      "The pinned Merge Client Follow-Up dock stays visible above the fold across every tab for rapid multi-round updates.",
      "When Round 2 resolves the final vague word, stale unclear entries clear automatically and the brief reaches 100% Ready to Quote.",
    ],
    sections: [
      {
        heading: "Closing every gap without losing proof",
        paragraphs: [
          "Client answers rarely arrive in one neat email. BriefReady combines `[INITIAL REQUEST]` with every `[CLIENT FOLLOW-UP]` round, re-runs deterministic verification from the very first follow-up marker, and suppresses resolved vague triggers like 'modern' once concrete reference sites are confirmed.",
        ],
        callout:
          "Dynamic reply templates adapt tone across WhatsApp, Email, and Quick Ping—and switch cleanly into a confirmation reply at 0 open gaps.",
      },
      {
        heading: "Ready for proposals in one click",
        paragraphs: [
          "Export the finished brief as crisp Markdown with verified quotes attached to every confirmed deliverable and a complete record of resolved pillars.",
        ],
      },
    ],
  },
];

export function getInsidePost(slug: string): DeepDivePost | undefined {
  return INSIDE_POSTS.find((p) => p.slug === slug);
}
