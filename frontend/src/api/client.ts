import type { AuditResponse, Domain, HealthResponse, SampleMessage } from "../types/audit";

const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? "").replace(/\/$/, "");
const REQUEST_TIMEOUT_MS = 90_000;

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

async function requestJson<T>(path: string, options: RequestInit = {}): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(`${API_BASE}${path}`, {
      ...options,
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        ...(options.headers ?? {}),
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
          detail =
            "Could not reach the BriefReady backend on http://127.0.0.1:8000. Make sure uvicorn is running.";
        }
      } catch {
        if (response.status >= 500) {
          detail =
            "Could not reach the BriefReady backend on http://127.0.0.1:8000. Make sure uvicorn is running.";
        }
      }
      throw new ApiError(detail, response.status);
    }

    return (await response.json()) as T;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new ApiError("Audit timed out. Please retry with a shorter message or check backend connectivity.", 504);
    }
    throw new ApiError(
      "Could not reach the BriefReady API. Make sure the FastAPI backend is running on port 8000.",
      0,
    );
  } finally {
    window.clearTimeout(timer);
  }
}

export function fetchHealth(): Promise<HealthResponse> {
  return requestJson<HealthResponse>("/api/health");
}

export function fetchSamples(): Promise<SampleMessage[]> {
  return requestJson<SampleMessage[]>("/api/samples");
}

export function runAudit(params: {
  raw_text: string;
  domain: Domain;
  mask_pii: boolean;
}): Promise<AuditResponse> {
  return requestJson<AuditResponse>("/api/audit", {
    method: "POST",
    body: JSON.stringify(params),
  });
}

export function runMergeAudit(params: {
  original_text: string;
  client_reply: string;
  domain: Domain;
  mask_pii: boolean;
}): Promise<AuditResponse> {
  return requestJson<AuditResponse>("/api/merge", {
    method: "POST",
    body: JSON.stringify(params),
  });
}
