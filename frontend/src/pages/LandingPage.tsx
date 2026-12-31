import { useState } from "react";
import { ArrowRight, Clock, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";
import { BlogCover } from "../components/BlogCover";
import { Footer } from "../components/Footer";
import { HeroInfographic } from "../components/HeroInfographic";
import { Navbar } from "../components/Navbar";
import { BLOG_POSTS, type BlogCategory } from "../data/blogPosts";

const FILTER_OPTIONS: Array<"All" | BlogCategory> = [
  "All",
  "Scope Creep",
  "Anti-Hallucination",
  "Freelance Ops",
];

export function LandingPage() {
  const [category, setCategory] = useState<"All" | BlogCategory>("All");

  const filtered =
    category === "All"
      ? BLOG_POSTS
      : BLOG_POSTS.filter((post) => post.category === category);

  const leadPost = filtered[0];
  const restPosts = filtered.slice(1);

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <Navbar />

      <main className="editorial-paper-rule">
        {/* A. Asymmetric Editorial Hero Section */}
        <section className="mx-auto max-w-7xl px-5 pb-16 pt-12 sm:px-8 sm:pt-16 lg:pb-20 lg:pt-20">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-[48fr_52fr] lg:gap-12">
            {/* Left Column (48%) */}
            <div className="space-y-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3.5 py-1 text-[11.5px] font-semibold text-muted">
                <span className="h-1.5 w-1.5 rounded-full bg-highlight" />
                Builder-Side Scope Triage · Zero Client Logins
              </div>

              <h1 className="font-serif text-[42px] font-medium leading-[1.06] tracking-[-0.02em] text-ink sm:text-[54px] lg:text-[60px]">
                Turn messy client chats into <em className="italic text-highlight">verified</em> project briefs.
              </h1>

              <p className="max-w-xl text-[16px] leading-relaxed text-muted sm:text-[17px]">
                Paste one raw WhatsApp, Slack, or email request. BriefReady catches vague wording
                and missing decisions—and verifies every single claim against verbatim text before
                you quote or build.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  to="/workbench"
                  className="inline-flex items-center gap-2 rounded-full bg-accent px-6 py-3 text-sm font-semibold text-accent-ink transition-colors hover:bg-accent-hover"
                >
                  Launch Workbench
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <a
                  href="#how-it-works"
                  className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-5 py-3 text-sm font-semibold text-ink transition-colors hover:bg-subtle"
                >
                  Read How It Works
                </a>
              </div>
            </div>

            {/* Right Column (52%): Interactive Animated BriefReady Infographic */}
            <div>
              <HeroInfographic />
            </div>
          </div>

          {/* Clean Proof Stat Strip (Reference 2 inspired) */}
          <div className="mt-12 rounded-3xl border border-line bg-surface px-6 py-6 shadow-card sm:px-8">
            <div className="grid grid-cols-2 gap-6 sm:grid-cols-4">
              <div>
                <div className="font-mono text-2xl font-bold text-ink tabular-nums sm:text-[28px]">
                  0
                </div>
                <div className="mt-1 text-xs font-medium text-muted">Guesses or filler prose</div>
              </div>
              <div>
                <div className="font-mono text-2xl font-bold text-ink tabular-nums sm:text-[28px]">
                  100%
                </div>
                <div className="mt-1 text-xs font-medium text-muted">Substring-verified quotes</div>
              </div>
              <div>
                <div className="font-mono text-2xl font-bold text-ink tabular-nums sm:text-[28px]">
                  &lt; 60s
                </div>
                <div className="mt-1 text-xs font-medium text-muted">Raw message to clear triage</div>
              </div>
              <div>
                <div className="inline-flex items-center gap-1.5 font-mono text-2xl font-bold text-confirmed-text sm:text-[28px]">
                  <ShieldCheck className="h-6 w-6" />
                  Zero
                </div>
                <div className="mt-1 text-xs font-medium text-muted">Client message storage</div>
              </div>
            </div>
          </div>
        </section>

        {/* B. Field Notes & Scoping Playbooks (Blog Section) */}
        <section className="border-t border-line bg-surface/55 py-16 lg:py-20">
          <div className="mx-auto max-w-7xl px-5 sm:px-8">
            <div className="flex flex-wrap items-end justify-between gap-6">
              <div>
                <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.09em] text-highlight">
                  Field Notes &amp; Scoping Playbooks
                </span>
                <h2 className="mt-2 font-serif text-3xl font-medium tracking-tight text-ink sm:text-4xl">
                  Practical guides for tighter scope.
                </h2>
              </div>

              <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter articles">
                {FILTER_OPTIONS.map((opt) => {
                  const active = category === opt;
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setCategory(opt)}
                      className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                        active
                          ? "border-accent bg-accent text-accent-ink"
                          : "border-line bg-surface text-muted hover:text-ink"
                      }`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Asymmetric Lead Card + 3 Featured Cards */}
            {leadPost && (
              <div className="mt-10 space-y-6">
                <Link
                  to={`/blog/${leadPost.slug}`}
                  className="group grid grid-cols-1 items-center gap-6 rounded-3xl border border-line bg-surface p-5 shadow-card transition-all hover:border-ink/25 sm:p-7 lg:grid-cols-[1.1fr_1fr]"
                >
                  <BlogCover variant={leadPost.coverVariant} className="h-56 w-full sm:h-64" />
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="rounded-full border border-line bg-subtle px-2.5 py-0.5 font-semibold text-ink">
                        {leadPost.category}
                      </span>
                      <span className="inline-flex items-center gap-1 text-muted">
                        <Clock className="h-3.5 w-3.5" />
                        {leadPost.readTime}
                      </span>
                    </div>
                    <h3 className="font-serif text-2xl font-medium leading-snug text-ink group-hover:underline sm:text-[30px]">
                      {leadPost.title}
                    </h3>
                    <p className="text-[14.5px] leading-relaxed text-muted">{leadPost.excerpt}</p>
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-ink">
                      Read Field Note
                      <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                    </span>
                  </div>
                </Link>

                {restPosts.length > 0 && (
                  <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
                    {restPosts.map((post) => (
                      <Link
                        key={post.slug}
                        to={`/blog/${post.slug}`}
                        className="group flex flex-col rounded-3xl border border-line bg-surface p-5 shadow-card transition-all hover:border-ink/25"
                      >
                        <BlogCover variant={post.coverVariant} className="h-40 w-full" />
                        <div className="mt-4 flex items-center gap-2 text-[11.5px]">
                          <span className="rounded-full border border-line bg-subtle px-2.5 py-0.5 font-semibold text-ink">
                            {post.category}
                          </span>
                          <span className="text-muted">{post.readTime}</span>
                        </div>
                        <h3 className="mt-3 font-serif text-xl font-medium leading-snug text-ink group-hover:underline">
                          {post.title}
                        </h3>
                        <p className="mt-2 flex-1 text-[13.5px] leading-relaxed text-muted">
                          {post.excerpt}
                        </p>
                        <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-ink">
                          Read article
                          <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                        </span>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </section>

        {/* C. How BriefReady Protects Your Scope Strip (Reference 1 framed trio) */}
        <section id="how-it-works" className="mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:py-24">
          <div className="max-w-2xl">
            <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.09em] text-highlight">
              How BriefReady Protects Your Scope
            </span>
            <h2 className="mt-2 font-serif text-3xl font-medium tracking-tight text-ink sm:text-4xl">
              Three steps between a vague DM and a defensible quote.
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
            {[
              {
                num: "01",
                title: "Paste Raw Text",
                body: "Drop one messy WhatsApp, Slack, or email request—English or Hinglish. Toggle Mask PII to scrub phones, emails, and URLs before extraction.",
              },
              {
                num: "02",
                title: "Verify Every Tag",
                body: "Python checks every quote verbatim against the source message. Anything unverified is auto-demoted and blocked from Confirmed Deliverables.",
              },
              {
                num: "03",
                title: "Copy Honest Brief & Questions",
                body: "Export a clean Markdown brief with unresolved pillars locked to 'To be confirmed' and copy 4–6 polite blocker questions ready for WhatsApp or email.",
              },
            ].map((card) => (
              <div
                key={card.num}
                className="flex flex-col rounded-3xl border border-line bg-surface p-7 shadow-card"
              >
                <span className="font-mono text-xs font-bold text-highlight">{card.num}</span>
                <h3 className="mt-3 font-serif text-2xl font-medium text-ink">{card.title}</h3>
                <p className="mt-3 text-[14px] leading-relaxed text-muted">{card.body}</p>
              </div>
            ))}
          </div>

          {/* Closing Editorial CTA */}
          <div className="mt-12 flex flex-wrap items-center justify-between gap-6 rounded-3xl border border-line bg-surface p-8 sm:p-10">
            <div className="max-w-xl">
              <h3 className="font-serif text-3xl font-medium text-ink">
                Test it on your next messy lead in under a minute.
              </h3>
              <p className="mt-2 text-sm text-muted">
                No client portals, no chat threads, no saved database copies.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                to="/workbench?demo=true"
                className="rounded-full border border-line bg-subtle px-5 py-3 text-sm font-semibold text-ink hover:bg-canvas"
              >
                Explore Sample Audit
              </Link>
              <Link
                to="/workbench"
                className="inline-flex items-center gap-2 rounded-full bg-accent px-6 py-3 text-sm font-semibold text-accent-ink hover:bg-accent-hover"
              >
                Open Workbench
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
