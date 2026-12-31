import {
  Copy,
  Download,
  Home,
  Menu,
  Moon,
  RotateCcw,
  Shield,
  ShieldOff,
  Sun,
} from "lucide-react";
import { Link } from "react-router-dom";
import { useTheme } from "../context/ThemeContext";

interface TopBarProps {
  maskPii: boolean;
  hasActiveAudit: boolean;
  geminiConfigured: boolean | null;
  onToggleMaskPii: () => void;
  onCopyQuestions: () => void;
  onExportMarkdown: () => void;
  onReset: () => void;
  onOpenMobileSidebar: () => void;
}

export function TopBar({
  maskPii,
  hasActiveAudit,
  geminiConfigured,
  onToggleMaskPii,
  onCopyQuestions,
  onExportMarkdown,
  onReset,
  onOpenMobileSidebar,
}: TopBarProps) {
  const { theme, toggleTheme } = useTheme();

  return (
    <header className="flex flex-wrap items-center justify-between gap-2.5 border-b border-line bg-surface/90 px-4 py-2.5 backdrop-blur-sm sm:px-6">
      {/* Left */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onOpenMobileSidebar}
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-canvas text-ink lg:hidden"
          aria-label="Open sidebar"
        >
          <Menu className="h-4 w-4" />
        </button>

        <button
          type="button"
          role="switch"
          aria-checked={maskPii}
          onClick={onToggleMaskPii}
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11.5px] font-semibold transition-colors ${
            maskPii
              ? "border-proof-border bg-proof-bg text-proof-text"
              : "border-unclear-border bg-unclear-bg text-unclear-text"
          }`}
        >
          {maskPii ? <Shield className="h-3.5 w-3.5" /> : <ShieldOff className="h-3.5 w-3.5" />}
          <span>Mask PII: {maskPii ? "ON" : "OFF"}</span>
        </button>

        {geminiConfigured === false && (
          <span className="hidden rounded-full border border-missing-border bg-missing-bg px-2.5 py-1 text-[11px] font-semibold text-missing-text md:inline-flex">
            GEMINI_API_KEY missing in backend/.env
          </span>
        )}
      </div>

      {/* Right */}
      <div className="flex items-center gap-1.5 sm:gap-2">
        <button
          type="button"
          disabled={!hasActiveAudit}
          onClick={onCopyQuestions}
          className="inline-flex items-center gap-1.5 rounded-full border border-line bg-canvas px-3 py-1.5 text-[11.5px] font-semibold text-ink transition-colors hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Copy className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Copy Questions</span>
        </button>

        <button
          type="button"
          disabled={!hasActiveAudit}
          onClick={onExportMarkdown}
          className="inline-flex items-center gap-1.5 rounded-full border border-line bg-canvas px-3 py-1.5 text-[11.5px] font-semibold text-ink transition-colors hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Download className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Export .md</span>
        </button>

        <button
          type="button"
          onClick={onReset}
          className="inline-flex items-center gap-1 rounded-full border border-line bg-canvas px-2.5 py-1.5 text-[11.5px] font-semibold text-muted transition-colors hover:text-ink"
          title="Reset session"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span className="hidden md:inline">Reset</span>
        </button>

        <button
          type="button"
          onClick={toggleTheme}
          aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
          className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-line bg-canvas text-muted transition-colors hover:text-ink"
        >
          {theme === "dark" ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
        </button>

        <Link
          to="/"
          className="inline-flex items-center gap-1 rounded-full border border-line bg-canvas px-2.5 py-1.5 text-[11.5px] font-semibold text-muted transition-colors hover:text-ink"
          title="Back to Home"
        >
          <Home className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Home</span>
        </Link>
      </div>
    </header>
  );
}
