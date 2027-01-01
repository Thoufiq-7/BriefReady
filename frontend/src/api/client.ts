import type { AuditResponse, Domain, HealthResponse, SampleMessage } from "../types/audit";

const rawApiBase = import.meta.env.VITE_API_BASE_URL;
export const API_BASE = (rawApiBase ?? "http://localhost:8000").trim().replace(/\/+$/, "");
const REQUEST_TIMEOUT_MS = 90_000;
const SLOW_REQUEST_THRESHOLD_MS = 6_000;

function unreachableBackendMessage(): string {
  if (!API_BASE) {
    return "Could not reach the BriefReady API at /api. Make sure the backend service is running behind the proxy.";
  }
  if (import.meta.env.DEV || API_BASE.includes("localhost") || API_BASE.includes("127.0.0.1")) {
    return `Could not reach the BriefReady backend at ${API_BASE}. Make sure uvicorn is running.`;
  }
  return "Could not reach the BriefReady backend server. If it is waking up from a free-tier sleep, wait a few seconds and retry.";
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

interface RequestJsonOptions extends RequestInit {
  onSlow?: () => void;
}

async function requestJson<T>(path: string, options: RequestJsonOptions = {}): Promise<T> {
  const { onSlow, ...fetchOptions } = options;
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  const slowTimer = onSlow
    ? window.setTimeout(() => onSlow(), SLOW_REQUEST_THRESHOLD_MS)
    : null;

  try {
    const response = await fetch(`${API_BASE}${path}`, {
      ...fetchOptions,
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        ...(fetchOptions.headers ?? {}),
      },
    });

    if (!response.ok) {
      let detail = `Request failed (${response.status}).`;
      const contentType = response.headers.get("content-type") ?? "";
      try {
        if (contentType.includes("application/json")) {
          const body = (await response.json()) as { detail?: string };
          if (typeof body?.detail === "string" && body.detail.trim()) {
            detail = body.detail;
          }
        } else if (response.status >= 500) {
          detail = unreachableBackendMessage();
        }
      } catch {
        if (response.status >= 500) {
          detail = unreachableBackendMessage();
        }
      }
      throw new ApiError(detail, response.status);
    }

    return (await response.json()) as T;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new ApiError(
        "Audit timed out while waiting for the backend server. Please retry in a moment.",
        504,
      );
    }
    throw new ApiError(unreachableBackendMessage(), 0);
  } finally {
    window.clearTimeout(timer);
    if (slowTimer !== null) window.clearTimeout(slowTimer);
  }
}

export function pingHealth(): void {
  void fetch(`${API_BASE}/health`, {
    method: "GET",
    cache: "no-store",
  }).catch(() => {
    // Silent wake-up ping for free-tier cold starts.
  });
}

export function fetchHealth(): Promise<HealthResponse> {
  return requestJson<HealthResponse>("/api/health");
}

export function fetchSamples(): Promise<SampleMessage[]> {
  return requestJson<SampleMessage[]>("/api/samples");
}

export function runAudit(
  params: {
    raw_text: string;
    domain: Domain;
    mask_pii: boolean;
  },
  callbacks?: { onSlow?: () => void },
): Promise<AuditResponse> {
  return requestJson<AuditResponse>("/api/audit", {
    method: "POST",
    body: JSON.stringify(params),
    onSlow: callbacks?.onSlow,
  });
}

export function runMergeAudit(
  params: {
    original_text: string;
    client_reply: string;
    domain: Domain;
    mask_pii: boolean;
  },
  callbacks?: { onSlow?: () => void },
): Promise<AuditResponse> {
  return requestJson<AuditResponse>("/api/merge", {
    method: "POST",
    body: JSON.stringify(params),
    onSlow: callbacks?.onSlow,
  });
}
