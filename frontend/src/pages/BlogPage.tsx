import { ArrowLeft, ArrowRight, CheckCircle2, Clock } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { BlogCover } from "../components/BlogCover";
import { Footer } from "../components/Footer";
import { Navbar } from "../components/Navbar";
import { getInsidePost, INSIDE_POSTS } from "../data/blogPosts";

export function BlogIndexPage() {
  return (
    <div className="min-h-screen bg-canvas text-ink">
      <Navbar />
      <main className="hero-whisper mx-auto max-w-6xl px-5 py-14 sm:px-8">
        <div className="max-w-3xl border-b border-line pb-8">
          <span className="font-mono text-xs font-semibold uppercase tracking-[0.09em] text-berry">
            Inside BriefReady
          </span>
          <h1 className="mt-2 font-serif text-4xl font-medium tracking-tight text-ink sm:text-5xl">
            How BriefReady turns messy requests into verified scope.
          </h1>
          <p className="mt-3 text-[16px] leading-relaxed text-muted">
            Four focused architecture notes covering the problem, our 7-stage anti-hallucination
            verifier, zero-storage PII masking, and closed-loop follow-up merging.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
          {INSIDE_POSTS.map((post) => (
            <Link
              key={post.slug}
              to={`/about/${post.slug}`}
              className="group flex flex-col justify-between rounded-3xl border border-line bg-surface p-7 shadow-card transition-all hover:border-berry/50 sm:p-8"
            >
              <div>
                <div className="mb-4 flex flex-wrap items-center gap-2.5 text-xs">
                  <span className="font-mono font-bold text-label">{post.number}</span>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 font-semibold ${
                      post.tagTone === "amber"
                        ? "border-unclear-border bg-unclear-bg text-unclear-text"
                        : "border-missing-border bg-missing-bg text-missing-text"
                    }`}
                  >
                    {post.category}
                  </span>
                  <span className="inline-flex items-center gap-1 text-muted">
                    <Clock className="h-3.5 w-3.5" />
                    {post.readTime}
                  </span>
                </div>
                <h2 className="mb-3 font-serif text-2xl font-medium leading-snug text-ink group-hover:text-berry">
                  {post.title}
                </h2>
                <p className="text-[14.5px] leading-relaxed text-muted">{post.excerpt}</p>
              </div>
              <div className="mt-6 flex items-center gap-1.5 border-t border-line pt-4 text-xs font-bold text-ink">
                <span>Explore module</span>
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
              </div>
            </Link>
          ))}
        </div>

        {/* Bottom Direct Demo CTA */}
        <div className="mt-14 flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-line bg-surface p-8 shadow-card">
          <div>
            <h3 className="font-serif text-2xl font-medium text-ink">
              See the full verifier and merge dock in action.
            </h3>
            <p className="mt-1 text-sm text-muted">
              No login required — opens immediately with a realistic cafe client request.
            </p>
          </div>
          <Link
            to="/workbench?demo=true"
            className="inline-flex items-center gap-2 rounded-full bg-accent px-6 py-3 text-sm font-semibold text-accent-ink hover:bg-accent-hover"
          >
            Try Live Demo Workbench →
          </Link>
        </div>
      </main>
      <Footer />
    </div>
  );
}

export function BlogArticlePage() {
  const { slug } = useParams<{ slug: string }>();
  const post = slug ? getInsidePost(slug) : undefined;

  if (!post) {
    return (
      <div className="min-h-screen bg-canvas text-ink">
        <Navbar />
        <main className="mx-auto max-w-3xl px-5 py-24 text-center">
          <h1 className="font-serif text-4xl font-medium text-ink">Section not found.</h1>
          <Link
            to="/about"
            className="mt-6 inline-flex items-center gap-2 rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-accent-ink"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Inside BriefReady
          </Link>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <Navbar />
      <main className="mx-auto max-w-3xl px-5 py-12 sm:px-8 sm:py-16">
        <Link
          to="/about"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-berry"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Inside BriefReady
        </Link>

        <div className="mt-6 flex flex-wrap items-center gap-2.5 text-xs">
          <span className="font-mono font-bold text-label">{post.number}</span>
          <span
            className={`rounded-full border px-3 py-0.5 font-semibold ${
              post.tagTone === "amber"
                ? "border-unclear-border bg-unclear-bg text-unclear-text"
                : "border-missing-border bg-missing-bg text-missing-text"
            }`}
          >
            {post.category}
          </span>
          <span className="inline-flex items-center gap-1 text-muted">
            <Clock className="h-3.5 w-3.5" />
            {post.readTime}
          </span>
        </div>

        <h1 className="mt-4 font-serif text-4xl font-medium leading-[1.12] tracking-tight text-ink sm:text-[46px]">
          {post.title}
        </h1>
        <p className="mt-4 text-[17px] leading-relaxed text-muted">{post.excerpt}</p>

        <div className="mt-8">
          <BlogCover variant={post.coverVariant} className="h-56 w-full sm:h-64" />
        </div>

        {/* Key Takeaways Box */}
        <div className="mt-8 rounded-2xl border border-confirmed-border bg-confirmed-bg p-6">
          <div className="font-mono text-xs font-bold uppercase tracking-[0.08em] text-confirmed-text">
            Key Takeaways
          </div>
          <ul className="mt-3 space-y-2.5">
            {post.keyTakeaways.map((item) => (
              <li key={item} className="flex items-start gap-2.5 text-[14px] leading-snug text-ink">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-confirmed-text" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Article Body */}
        <article className="mt-10 space-y-10">
          {post.sections.map((section) => (
            <section key={section.heading} className="space-y-4">
              <h2 className="font-serif text-2xl font-medium text-ink sm:text-3xl">
                {section.heading}
              </h2>
              {section.paragraphs.map((p, idx) => (
                <p key={idx} className="text-[16px] leading-[1.8] text-muted">
                  {p}
                </p>
              ))}
              {section.callout && (
                <blockquote className="rounded-r-2xl border-l-4 border-[#E99856] bg-surface px-5 py-4 font-serif text-lg italic text-ink">
                  {section.callout}
                </blockquote>
              )}
            </section>
          ))}
        </article>

        {/* Bottom CTA */}
        <div className="mt-14 flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-line bg-surface p-7 shadow-card">
          <div>
            <div className="font-serif text-2xl font-medium text-ink">
              Try Live Demo Workbench
            </div>
            <p className="mt-1 text-sm text-muted">
              Open BriefReady with the pre-loaded cafe walkthrough or paste your own lead.
            </p>
          </div>
          <Link
            to="/workbench?demo=true"
            className="inline-flex items-center gap-2 rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-accent-ink hover:bg-accent-hover"
          >
            Try Live Demo Workbench →
          </Link>
        </div>
      </main>
      <Footer />
    </div>
  );
}
