import { Moon, ShieldCheck, Sun } from "lucide-react";
import { Link } from "react-router-dom";
import { useTheme } from "../context/ThemeContext";
import { BrandMark } from "./BrandMark";

export function Footer() {
  const { theme, toggleTheme } = useTheme();

  return (
    <footer className="border-t border-line bg-surface">
      <div className="mx-auto max-w-7xl px-5 py-14 sm:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-[1.6fr_1fr_1fr_1fr]">
          {/* Brand */}
          <div className="space-y-4">
            <Link to="/" className="inline-flex items-center gap-2.5 text-ink">
              <BrandMark className="h-7 w-7" />
              <span className="text-[16px] font-bold tracking-tight">BriefReady</span>
            </Link>
            <p className="max-w-xs text-[13.5px] leading-relaxed text-muted">
              An internal builder-side scoping workbench that catches vague wording, verifies every
              quote in code, and leaves unknown scope honestly marked To be confirmed.
            </p>
            <div className="inline-flex items-center gap-2 rounded-full border border-confirmed-border bg-confirmed-bg px-3 py-1 text-[11.5px] font-semibold text-confirmed-text">
              <ShieldCheck className="h-3.5 w-3.5" />
              Stateless · Zero Client Message Storage
            </div>
          </div>

          {/* Product */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-[0.09em] text-ink">Workbench</h3>
            <ul className="space-y-2 text-[13.5px] text-muted">
              <li>
                <Link to="/workbench" className="hover:text-ink">
                  Launch Audit
                </Link>
              </li>
              <li>
                <Link to="/workbench?demo=true" className="hover:text-ink">
                  Interactive Demo
                </Link>
              </li>
              <li>
                <a href="/#how-it-works" className="hover:text-ink">
                  How It Works
                </a>
              </li>
            </ul>
          </div>

          {/* Field Notes */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-[0.09em] text-ink">Field Notes</h3>
            <ul className="space-y-2 text-[13.5px] text-muted">
              <li>
                <Link to="/blog" className="hover:text-ink">
                  All Playbooks
                </Link>
              </li>
              <li>
                <Link to="/blog/why-ai-chatbots-hallucinate-project-scope" className="hover:text-ink">
                  Substring Verification
                </Link>
              </li>
              <li>
                <Link to="/blog/the-9-pillars-before-sending-a-quote" className="hover:text-ink">
                  The 9-Pillar Checklist
                </Link>
              </li>
            </ul>
          </div>

          {/* Workspace */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-[0.09em] text-ink">Account</h3>
            <ul className="space-y-2 text-[13.5px] text-muted">
              <li>
                <Link to="/login" className="hover:text-ink">
                  Log In
                </Link>
              </li>
              <li>
                <Link to="/signup" className="hover:text-ink">
                  Sign Up
                </Link>
              </li>
              <li>
                <button
                  type="button"
                  onClick={toggleTheme}
                  className="inline-flex items-center gap-1.5 hover:text-ink"
                >
                  {theme === "dark" ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
                  {theme === "dark" ? "Light Vellum Mode" : "Dark Basalt Mode"}
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-6 text-xs text-muted">
          <p>© {new Date().getFullYear()} BriefReady. Built for solo freelancers, small studios, and indie teams.</p>
          <p className="font-mono text-[11px]">No client logins · No DB · Zero prompt logging</p>
        </div>
      </div>
    </footer>
  );
}
