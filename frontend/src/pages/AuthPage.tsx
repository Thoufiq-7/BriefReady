import { useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Moon,
  ShieldCheck,
  Sun,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { BrandMark } from "../components/BrandMark";
import { useAuth, type WorkspaceRole } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";

const ROLES: WorkspaceRole[] = ["Solo Freelancer", "Studio / Agency", "Indie Dev"];

export function AuthPage({ mode }: { mode: "login" | "signup" }) {
  const isSignup = mode === "signup";
  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme();
  const { login, signUp, continueAsGuest } = useAuth();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<WorkspaceRole>("Solo Freelancer");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    window.setTimeout(() => {
      const result = isSignup
        ? signUp({ name, email, password, role })
        : login({ email, password });

      setSubmitting(false);
      if (!result.ok) {
        setError(result.error ?? "Authentication failed.");
        return;
      }
      navigate("/workbench");
    }, 320);
  };

  const handleGuest = () => {
    continueAsGuest();
    navigate("/workbench?demo=true");
  };

  return (
    <div className="grid min-h-screen grid-cols-1 bg-canvas text-ink lg:grid-cols-[1.05fr_1fr]">
      {/* Left Editorial Panel */}
      <aside className="flex flex-col justify-between border-b border-line bg-surface p-8 sm:p-12 lg:border-b-0 lg:border-r">
        <div className="flex items-center justify-between">
          <Link to="/" className="inline-flex items-center gap-2.5 text-ink">
            <BrandMark className="h-7 w-7" />
            <span className="text-[16px] font-bold tracking-tight">BriefReady</span>
          </Link>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-line bg-canvas text-muted hover:text-ink"
          >
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>

        <div className="my-12 max-w-md space-y-6">
          <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.09em] text-highlight">
            Internal Builder Workspace
          </span>
          <h1 className="font-serif text-4xl font-medium leading-[1.1] tracking-tight text-ink sm:text-[44px]">
            Your private scoping desk. Clients never see this workspace.
          </h1>

          {/* Compact Zero-Retention Guarantee Card */}
          <div className="rounded-2xl border border-confirmed-border bg-confirmed-bg p-5">
            <div className="flex items-center gap-2 text-xs font-bold text-confirmed-text">
              <ShieldCheck className="h-4 w-4" />
              Zero-Retention Guarantee
            </div>
            <p className="mt-1.5 text-[13px] leading-relaxed text-ink">
              Client messages stay in browser memory only. Backend calls run statelessly with{" "}
              <code className="font-mono text-[11.5px]">store=False</code> and zero text logs.
            </p>
          </div>

          <ul className="space-y-2.5 text-[13.5px] text-muted">
            {[
              "Deterministic substring verification on every confirmed claim",
              "34 vague trigger words caught even when the model misses them",
              "Unresolved pillars stay locked as 'To be confirmed'",
            ].map((line) => (
              <li key={line} className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-confirmed-text" />
                <span>{line}</span>
              </li>
            ))}
          </ul>
        </div>

        <p className="font-mono text-[11px] text-muted">
          Local demo auth stored in browser localStorage · No external auth DB required.
        </p>
      </aside>

      {/* Right Auth Form Panel */}
      <main className="flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md space-y-6">
          {/* Tab Switcher */}
          <div className="grid grid-cols-2 rounded-full border border-line bg-surface p-1">
            <Link
              to="/login"
              className={`rounded-full py-2 text-center text-xs font-bold transition-colors ${
                !isSignup ? "bg-accent text-accent-ink" : "text-muted hover:text-ink"
              }`}
            >
              Log In
            </Link>
            <Link
              to="/signup"
              className={`rounded-full py-2 text-center text-xs font-bold transition-colors ${
                isSignup ? "bg-accent text-accent-ink" : "text-muted hover:text-ink"
              }`}
            >
              Sign Up
            </Link>
          </div>

          <div className="rounded-3xl border border-line bg-surface p-7 shadow-card sm:p-8">
            <h2 className="font-serif text-3xl font-medium text-ink">
              {isSignup ? "Create builder workspace" : "Welcome back"}
            </h2>
            <p className="mt-1.5 text-sm text-muted">
              {isSignup
                ? "Set up your local builder profile in seconds."
                : "Sign in to open your private scoping workbench."}
            </p>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              {isSignup && (
                <div>
                  <label htmlFor="auth-name" className="block text-xs font-semibold text-ink">
                    Full name
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Maya Rao"
                    required
                    className="mt-1.5 w-full rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-sm text-ink placeholder:text-muted/70 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
                  />
                </div>
              )}

              <div>
                <label htmlFor="auth-email" className="block text-xs font-semibold text-ink">
                  Work email
                </label>
                <input
                  id="auth-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@studio.com"
                  required
                  className="mt-1.5 w-full rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-sm text-ink placeholder:text-muted/70 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
                />
              </div>

              <div>
                <label htmlFor="auth-password" className="block text-xs font-semibold text-ink">
                  Password
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="auth-password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={isSignup ? "At least 6 characters" : "Enter your password"}
                    required
                    className="w-full rounded-xl border border-line bg-canvas px-3.5 py-2.5 pr-10 text-sm text-ink placeholder:text-muted/70 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-ink"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {isSignup && (
                <div>
                  <label htmlFor="auth-role" className="block text-xs font-semibold text-ink">
                    Workspace role
                  </label>
                  <select
                    id="auth-role"
                    value={role}
                    onChange={(e) => setRole(e.target.value as WorkspaceRole)}
                    className="mt-1.5 w-full rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-sm text-ink focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
                  >
                    {ROLES.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-missing-border bg-missing-bg px-3.5 py-2.5 text-xs text-missing-text"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-full bg-accent px-5 py-3 text-sm font-semibold text-accent-ink transition-colors hover:bg-accent-hover disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {isSignup ? "Creating workspace..." : "Signing in..."}
                  </>
                ) : (
                  <>
                    {isSignup ? "Create Workspace" : "Log In to Workbench"}
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>
          </div>

          {/* Instant Guest Demo CTA */}
          <div className="text-center">
            <button
              type="button"
              onClick={handleGuest}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink underline-offset-4 hover:underline"
            >
              Continue as Guest (Instant Demo)
              <ArrowRight className="h-4 w-4" />
            </button>
            <p className="mt-1 text-xs text-muted">
              Opens `/workbench?demo=true` immediately with a sample cafe audit loaded.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
