import { ArrowLeft, ArrowRight, CheckCircle2, Clock } from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { BlogCover } from "../components/BlogCover";
import { Footer } from "../components/Footer";
import { Navbar } from "../components/Navbar";
import { BLOG_POSTS, getBlogPost, type BlogCategory } from "../data/blogPosts";

const CATEGORIES: Array<"All" | BlogCategory> = [
  "All",
  "Scope Creep",
  "Anti-Hallucination",
  "Freelance Ops",
];

export function BlogIndexPage() {
  const [category, setCategory] = useState<"All" | BlogCategory>("All");
  const posts =
    category === "All" ? BLOG_POSTS : BLOG_POSTS.filter((p) => p.category === category);

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <Navbar />
      <main className="mx-auto max-w-6xl px-5 py-14 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-6 border-b border-line pb-8">
          <div>
            <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.09em] text-highlight">
              Field Notes &amp; Playbooks
            </span>
            <h1 className="mt-2 font-serif text-4xl font-medium tracking-tight text-ink sm:text-5xl">
              Scoping notes for honest builders.
            </h1>
          </div>

          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => setCategory(opt)}
                className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  category === opt
                    ? "border-accent bg-accent text-accent-ink"
                    : "border-line bg-surface text-muted hover:text-ink"
                }`}
              >
                {opt}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
          {posts.map((post) => (
            <Link
              key={post.slug}
              to={`/blog/${post.slug}`}
              className="group flex flex-col rounded-3xl border border-line bg-surface p-6 shadow-card transition-all hover:border-ink/25"
            >
              <BlogCover variant={post.coverVariant} className="h-48 w-full" />
              <div className="mt-4 flex items-center gap-2 text-xs">
                <span className="rounded-full border border-line bg-subtle px-2.5 py-0.5 font-semibold text-ink">
                  {post.category}
                </span>
                <span className="inline-flex items-center gap-1 text-muted">
                  <Clock className="h-3.5 w-3.5" />
                  {post.readTime}
                </span>
                <span className="text-muted">· {post.date}</span>
              </div>
              <h2 className="mt-3 font-serif text-2xl font-medium leading-snug text-ink group-hover:underline">
                {post.title}
              </h2>
              <p className="mt-2 flex-1 text-[14px] leading-relaxed text-muted">{post.excerpt}</p>
              <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-bold text-ink">
                Read Playbook
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
              </span>
            </Link>
          ))}
        </div>
      </main>
      <Footer />
    </div>
  );
}

export function BlogArticlePage() {
  const { slug } = useParams<{ slug: string }>();
  const post = slug ? getBlogPost(slug) : undefined;

  if (!post) {
    return (
      <div className="min-h-screen bg-canvas text-ink">
        <Navbar />
        <main className="mx-auto max-w-3xl px-5 py-24 text-center">
          <h1 className="font-serif text-4xl font-medium text-ink">Article not found.</h1>
          <Link
            to="/blog"
            className="mt-6 inline-flex items-center gap-2 rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-accent-ink"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Field Notes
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
          to="/blog"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-ink"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          All Field Notes
        </Link>

        <div className="mt-6 flex flex-wrap items-center gap-2.5 text-xs">
          <span className="rounded-full border border-line bg-subtle px-3 py-0.5 font-semibold text-ink">
            {post.category}
          </span>
          <span className="inline-flex items-center gap-1 text-muted">
            <Clock className="h-3.5 w-3.5" />
            {post.readTime}
          </span>
          <span className="text-muted">· {post.date}</span>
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
          <div className="font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-confirmed-text">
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
                <blockquote className="rounded-r-2xl border-l-4 border-highlight bg-surface px-5 py-4 font-serif text-lg italic text-ink">
                  {section.callout}
                </blockquote>
              )}
            </section>
          ))}
        </article>

        {/* Bottom CTA */}
        <div className="mt-14 flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-line bg-surface p-7">
          <div>
            <div className="font-serif text-2xl font-medium text-ink">
              Try this playbook on a real client message.
            </div>
            <p className="mt-1 text-sm text-muted">
              Open BriefReady with the pre-loaded cafe walkthrough or paste your own lead.
            </p>
          </div>
          <Link
            to="/workbench?demo=true"
            className="inline-flex items-center gap-2 rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-accent-ink hover:bg-accent-hover"
          >
            Test in BriefReady
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </main>
      <Footer />
    </div>
  );
}
