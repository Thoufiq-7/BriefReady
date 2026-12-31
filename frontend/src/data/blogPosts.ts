export type BlogCategory = "Scope Creep" | "Anti-Hallucination" | "Freelance Ops";

export interface BlogSection {
  heading: string;
  paragraphs: string[];
  callout?: string;
}

export interface BlogPost {
  slug: string;
  title: string;
  excerpt: string;
  category: BlogCategory;
  readTime: string;
  date: string;
  coverVariant: "modern-simple" | "substring-guard" | "nine-pillars" | "hinglish-chat";
  featured?: boolean;
  keyTakeaways: string[];
  sections: BlogSection[];
}

export const BLOG_POSTS: BlogPost[] = [
  {
    slug: "why-modern-simple-costs-12-unpaid-hours",
    title: "Why 'Make It Modern & Simple' Costs Freelancers 12+ Unpaid Hours",
    excerpt:
      "Every vague adjective inside a WhatsApp kickoff message hides an unpriced decision. Here is how solo builders catch subjective scope triggers before sending a quote.",
    category: "Scope Creep",
    readTime: "4 min read",
    date: "Dec 2026",
    coverVariant: "modern-simple",
    featured: true,
    keyTakeaways: [
      "Adjectives like 'modern', 'clean', and 'simple' feel aligned during sales calls but diverge sharply during design review.",
      "Open-ended placeholders ('etc.', 'and more') act as blank checks for unquoted pages and flows.",
      "Flagging subjective wording early lets you anchor estimates to 2–3 concrete reference URLs and an exact page count.",
    ],
    sections: [
      {
        heading: "The illusion of agreement",
        paragraphs: [
          "When a cafe owner messages you saying they want a 'modern, simple, clean website ASAP', it feels effortless to reply with a ballpark number. Both sides picture a tidy three-page site. Nobody realizes the client is picturing custom booking reminders, animated menu filters, and copywriting included.",
          "The cost does not show up on day one. It arrives during revision round three, when 'modern' suddenly means custom photography, motion transitions, and a redesigned hero after the first layout is already built in code.",
        ],
        callout:
          "Rule of thumb: if an adjective cannot be tested as true or false on launch day, it belongs in Unclear—never Confirmed.",
      },
      {
        heading: "Translating vibes into boundaries",
        paragraphs: [
          "You do not need to interrogate clients with a heavy procurement form. Pick the two or three highest-risk words in their message and turn them into concrete choices: reference URLs for aesthetic cues, exact page names instead of 'etc.', and a calendar date instead of 'ASAP'.",
          "Small builders who spend five minutes triaging phrasing before quoting eliminate most late-stage friction without slowing down deal momentum.",
        ],
      },
    ],
  },
  {
    slug: "why-ai-chatbots-hallucinate-project-scope",
    title: "Why Standard AI Chatbots Hallucinate Project Scope (And How Substring Verification Stops It)",
    excerpt:
      "Helpful chat models are trained to sound complete. In scoping work, sounding complete when the client stayed silent is the most expensive mistake you can make.",
    category: "Anti-Hallucination",
    readTime: "5 min read",
    date: "Dec 2026",
    coverVariant: "substring-guard",
    keyTakeaways: [
      "General-purpose chat assistants silently fill missing fields like '5 responsive pages' or 'Stripe checkout' to make drafts read smoothly.",
      "Deterministic substring verification checks every claimed quote character-for-character against the raw client text.",
      "Unverified claims should be automatically demoted to Unclear and blocked from entering automatic deliverables.",
    ],
    sections: [
      {
        heading: "Fluency is the enemy of honest scoping",
        paragraphs: [
          "Paste a messy two-sentence client message into a standard chatbot and ask for a project brief. Almost every time, it invents a polished target audience, assumes a contact form, guesses a multi-page sitemap, and adds SEO setup—all without flagging that the client never asked for any of it.",
          "For a freelancer, a hallucinated deliverable becomes a promise you accidentally paste into your proposal. Once sent, saying 'actually the AI guessed that' is not an option.",
        ],
        callout:
          "Every Confirmed claim in BriefReady must carry a verbatim quote verified in code via exact offset matching. Zero quote means automatic demotion.",
      },
      {
        heading: "Pairing LLM reading with deterministic Python guardrails",
        paragraphs: [
          "LLMs excel at reading messy human wording, informal grammar, and mixed-language messages. Code excels at enforcing truth constraints. BriefReady separates those two jobs cleanly: Gemini extracts candidate claims inside an XML-delimited boundary, and pure Python verifies every quote, scans 34 vague terms independently, and locks unmentioned pillars to 'To be confirmed'.",
        ],
      },
    ],
  },
  {
    slug: "the-9-pillars-before-sending-a-quote",
    title: "The 9 Pillars Every Web & App Brief Must Confirm Before You Send a Quote",
    excerpt:
      "A practical weighted checklist covering goals, deliverables, content ownership, timelines, and definition of done—without drowning your client in paperwork.",
    category: "Freelance Ops",
    readTime: "6 min read",
    date: "Dec 2026",
    coverVariant: "nine-pillars",
    keyTakeaways: [
      "Missing content ownership (who writes copy and supplies images) stalls more freelance builds than technical bugs.",
      "Weighting pillars prevents a confirmed logo from inflating readiness when pages, deadline, and budget are unknown.",
      "Capping follow-up questions at 4–6 blockers increases client response rates dramatically.",
    ],
    sections: [
      {
        heading: "Not every missing answer carries equal risk",
        paragraphs: [
          "Knowing a client's preferred font matters far less than knowing whether they expect online payments or who is supplying the product copy. A weighted rubric reflects real delivery risk: pages/screens, core features, content ownership, timeline, and budget anchor the estimate.",
          "When those core pillars remain empty, marking the brief 'Needs Clarification' protects both sides from mispriced fixed-fee commitments.",
        ],
      },
      {
        heading: "The quiet killer: Definition of Done",
        paragraphs: [
          "Most solo developers quote the build phase and leave handover unspoken. Agreeing on one sentence upfront—for example, live deployment on the client's domain, two revision rounds, and mobile QA on current Chrome and Safari—prevents endless 'one more tiny tweak' loops after launch.",
        ],
        callout:
          "Never hide unknowns behind smooth prose. Leave every unresolved pillar visibly stamped 'To be confirmed' until the client answers.",
      },
    ],
  },
  {
    slug: "handling-messy-whatsapp-and-hinglish-requests",
    title: "Handling Messy WhatsApp & Hinglish Client Requests Without Sending a 20-Field Form",
    excerpt:
      "Real client leads arrive as voice-typed fragments, mixed Hindi-English chats, and hurried emails. Here is how to reply calmly and professionally in five short questions.",
    category: "Freelance Ops",
    readTime: "4 min read",
    date: "Dec 2026",
    coverVariant: "hinglish-chat",
    keyTakeaways: [
      "Informal cues like 'simple sa', 'jaldi', and 'sasta' carry the same scope risk as 'minimal', 'ASAP', and 'affordable'.",
      "Masking phone numbers, emails, and URLs before AI triage protects client privacy without breaking quote verification.",
      "Merging follow-up WhatsApp replies back into the original thread turns scattered messages into one auditable brief.",
    ],
    sections: [
      {
        heading: "Meet clients where they message you",
        paragraphs: [
          "Sending a sterile 20-field intake questionnaire to a founder who just texted you from a referral kills warmth immediately. Great builders keep the conversation human while running rigorous triage privately behind the scenes.",
          "When a message reads 'bhai ek simple sa website chahiye, jaldi complete kar dena, budget affordable rakhna', keeping the original phrasing verbatim preserves nuance while letting your follow-up ask cleanly in plain English for page count, target date, and budget range.",
        ],
      },
      {
        heading: "Keep private client data off third-party logs",
        paragraphs: [
          "WhatsApp leads routinely include personal mobile numbers, emails, and staging URLs inside the very first chat. Scrubbing those into reversible tokens ([PHONE_1], [EMAIL_1]) before calling an extraction model—and keeping zero database storage—lets you work quickly without creating compliance baggage.",
        ],
      },
    ],
  },
];

export function getBlogPost(slug: string): BlogPost | undefined {
  return BLOG_POSTS.find((p) => p.slug === slug);
}
