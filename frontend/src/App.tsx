import { useEffect, useRef } from "react";
import { BrowserRouter, Navigate, Route, Routes, useLocation, useParams } from "react-router-dom";
import { pingHealth } from "./api/client";
import { AuthProvider } from "./context/AuthContext";
import { ThemeProvider } from "./context/ThemeContext";
import { AuthPage } from "./pages/AuthPage";
import { BlogArticlePage, BlogIndexPage } from "./pages/BlogPage";
import { LandingPage } from "./pages/LandingPage";
import { WorkbenchPage } from "./pages/WorkbenchPage";

function ScrollHandler() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) {
      const target = document.getElementById(hash.replace("#", ""));
      if (target) {
        target.scrollIntoView({ behavior: "smooth" });
        return;
      }
    }
    window.scrollTo({ top: 0 });
  }, [pathname, hash]);
  return null;
}

function LegacyBlogRedirect() {
  const { slug } = useParams<{ slug: string }>();
  return <Navigate to={slug ? `/about/${slug}` : "/about"} replace />;
}

export function App() {
  const healthPingedRef = useRef(false);

  useEffect(() => {
    if (!import.meta.env.PROD || healthPingedRef.current) return;
    healthPingedRef.current = true;
    pingHealth();
  }, []);

  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <ScrollHandler />
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/about" element={<BlogIndexPage />} />
            <Route path="/about/:slug" element={<BlogArticlePage />} />
            {/* Legacy /blog redirects so zero existing URLs 404 */}
            <Route path="/blog" element={<Navigate to="/about" replace />} />
            <Route path="/blog/:slug" element={<LegacyBlogRedirect />} />
            <Route path="/login" element={<AuthPage mode="login" />} />
            <Route path="/signup" element={<AuthPage mode="signup" />} />
            <Route path="/workbench" element={<WorkbenchPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
