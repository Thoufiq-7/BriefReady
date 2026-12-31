import { createContext, useContext, useState, type ReactNode } from "react";

export type WorkspaceRole = "Solo Freelancer" | "Studio / Agency" | "Indie Dev";

export interface BuilderUser {
  id: string;
  name: string;
  email: string;
  role: WorkspaceRole;
  isGuest?: boolean;
}

interface StoredAccount {
  id: string;
  name: string;
  email: string;
  role: WorkspaceRole;
  password: string;
}

interface AuthResult {
  ok: boolean;
  error?: string;
}

interface AuthContextValue {
  user: BuilderUser | null;
  signUp: (params: {
    name: string;
    email: string;
    password: string;
    role: WorkspaceRole;
  }) => AuthResult;
  login: (params: { email: string; password: string }) => AuthResult;
  continueAsGuest: () => void;
  logout: () => void;
}

const ACCOUNTS_KEY = "briefready-demo-accounts";
const SESSION_KEY = "briefready-builder-session";

const AuthContext = createContext<AuthContextValue | null>(null);

function readAccounts(): StoredAccount[] {
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY);
    return raw ? (JSON.parse(raw) as StoredAccount[]) : [];
  } catch {
    return [];
  }
}

function writeAccounts(accounts: StoredAccount[]): void {
  try {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
  } catch {
    // Ignore storage errors
  }
}

function readSession(): BuilderUser | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as BuilderUser) : null;
  } catch {
    return null;
  }
}

function writeSession(user: BuilderUser | null): void {
  try {
    if (user) {
      localStorage.setItem(SESSION_KEY, JSON.stringify(user));
    } else {
      localStorage.removeItem(SESSION_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<BuilderUser | null>(readSession);

  const signUp: AuthContextValue["signUp"] = ({ name, email, password, role }) => {
    const normEmail = email.trim().toLowerCase();
    const cleanName = name.trim();
    if (cleanName.length < 2) {
      return { ok: false, error: "Please enter your name (at least 2 characters)." };
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normEmail)) {
      return { ok: false, error: "Please enter a valid work email address." };
    }
    if (password.length < 6) {
      return { ok: false, error: "Password must be at least 6 characters long." };
    }

    const accounts = readAccounts();
    if (accounts.some((acc) => acc.email === normEmail)) {
      return { ok: false, error: "An account with this email already exists. Try logging in instead." };
    }

    const account: StoredAccount = {
      id: `usr-${Date.now()}`,
      name: cleanName,
      email: normEmail,
      role,
      password,
    };
    writeAccounts([...accounts, account]);
    const sessionUser: BuilderUser = {
      id: account.id,
      name: account.name,
      email: account.email,
      role: account.role,
    };
    setUser(sessionUser);
    writeSession(sessionUser);
    return { ok: true };
  };

  const login: AuthContextValue["login"] = ({ email, password }) => {
    const normEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normEmail)) {
      return { ok: false, error: "Please enter a valid email address." };
    }
    if (!password) {
      return { ok: false, error: "Please enter your password." };
    }

    const accounts = readAccounts();
    const found = accounts.find((acc) => acc.email === normEmail && acc.password === password);
    if (!found) {
      return {
        ok: false,
        error: "Email or password didn't match a local workspace account. Sign up or continue as Guest.",
      };
    }

    const sessionUser: BuilderUser = {
      id: found.id,
      name: found.name,
      email: found.email,
      role: found.role,
    };
    setUser(sessionUser);
    writeSession(sessionUser);
    return { ok: true };
  };

  const continueAsGuest = () => {
    const guest: BuilderUser = {
      id: "guest-builder",
      name: "Guest Builder",
      email: "local-session@briefready.app",
      role: "Solo Freelancer",
      isGuest: true,
    };
    setUser(guest);
    writeSession(guest);
  };

  const logout = () => {
    setUser(null);
    writeSession(null);
  };

  return (
    <AuthContext.Provider value={{ user, signUp, login, continueAsGuest, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
