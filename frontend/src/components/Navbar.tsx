import { LogOut, Menu, Moon, Sun, X } from "lucide-react";
import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { BrandMark } from "./BrandMark";

export function Navbar() {
  const { theme, toggleTheme } = useTheme();
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isHome = location.pathname === "/";

  const handleHowItWorks = () => {
    setMobileOpen(false);
    if (isHome) {
      document.getElementById("how-it-works")?.scrollIntoView({ behavior: "smooth" });
    } else {
      navigate("/#how-it-works");
    }
  };

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-canvas/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-5 sm:px-8">
        {/* Left: Monogram + Wordmark */}
        <Link
          to="/"
          className="flex items-center gap-2.5 text-ink transition-opacity hover:opacity-85"
        >
          <BrandMark className="h-7 w-7" />
          <span className="font-sans text-[16px] font-bold tracking-tight">BriefReady</span>
        </Link>

        {/* Center: Clean Minimal Links */}
        <nav className="hidden items-center gap-7 text-[13.5px] font-medium text-muted md:flex" aria-label="Primary">
          <button
            type="button"
            onClick={handleHowItWorks}
            className="transition-colors hover:text-berry"
          >
            How It Works
          </button>
          <Link
            to="/about"
            className={`transition-colors hover:text-berry ${
              location.pathname.startsWith("/about") ? "font-semibold text-berry" : ""
            }`}
          >
            Architecture
          </Link>
          <Link
            to="/workbench"
            className={`transition-colors hover:text-berry ${
              location.pathname.startsWith("/workbench") ? "font-semibold text-berry" : ""
            }`}
          >
            Workbench
          </Link>
        </nav>

        {/* Right: Theme Toggle + View Demo + Auth */}
        <div className="hidden items-center gap-2.5 md:flex">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-line bg-surface text-muted transition-colors hover:border-berry/40 hover:text-ink"
          >
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          <Link
            to="/workbench?demo=true"
            className="rounded-full border border-line bg-surface px-4 py-1.5 text-[13px] font-semibold text-ink transition-colors hover:bg-subtle"
          >
            View Demo
          </Link>

          {user ? (
            <div className="flex items-center gap-2 pl-1">
              <Link
                to="/workbench"
                className="inline-flex items-center gap-2 rounded-full border border-line bg-subtle px-3 py-1.5 text-[12.5px] font-semibold text-ink hover:border-berry/40"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-confirmed-text" />
                <span>{user.isGuest ? "Guest" : user.name.split(" ")[0]}</span>
              </Link>
              <button
                type="button"
                onClick={() => {
                  logout();
                  navigate("/");
                }}
                aria-label="Sign out"
                title="Sign out"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-line bg-surface text-muted hover:text-ink"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2 pl-1">
              <Link
                to="/login"
                className="px-3 py-1.5 text-[13px] font-semibold text-muted transition-colors hover:text-ink"
              >
                Log In
              </Link>
              <Link
                to="/signup"
                className="rounded-full bg-accent px-4 py-1.5 text-[13px] font-semibold text-accent-ink transition-colors hover:bg-accent-hover"
              >
                Sign Up
              </Link>
            </div>
          )}
        </div>

        {/* Mobile Controls */}
        <div className="flex items-center gap-2 md:hidden">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-line bg-surface text-muted"
          >
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label="Toggle navigation menu"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-line bg-surface text-ink"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown */}
      {mobileOpen && (
        <div className="border-t border-line bg-surface px-5 py-4 md:hidden">
          <div className="flex flex-col gap-3 text-sm font-semibold text-ink">
            <button type="button" onClick={handleHowItWorks} className="text-left text-muted">
              How It Works
            </button>
            <Link to="/about" onClick={() => setMobileOpen(false)}>
              Architecture
            </Link>
            <Link to="/workbench" onClick={() => setMobileOpen(false)}>
              Workbench
            </Link>
            <Link
              to="/workbench?demo=true"
              onClick={() => setMobileOpen(false)}
              className="mt-1 inline-flex justify-center rounded-full border border-line bg-subtle px-4 py-2 text-center"
            >
              View Demo
            </Link>
            {user ? (
              <button
                type="button"
                onClick={() => {
                  logout();
                  setMobileOpen(false);
                  navigate("/");
                }}
                className="rounded-full bg-accent px-4 py-2 text-accent-ink"
              >
                Sign Out ({user.isGuest ? "Guest" : user.name.split(" ")[0]})
              </button>
            ) : (
              <div className="grid grid-cols-2 gap-2 pt-1">
                <Link
                  to="/login"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-full border border-line py-2 text-center"
                >
                  Log In
                </Link>
                <Link
                  to="/signup"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-full bg-accent py-2 text-center text-accent-ink"
                >
                  Sign Up
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
