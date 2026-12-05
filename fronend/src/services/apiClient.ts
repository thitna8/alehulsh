/**
 * Centralized API Client & SSE Helper for Alehulish Backend (server.js).
 * - Supports VITE_API_MODE ("live" | "demo") with graceful demo fallback.
 * - Attaches Authorization: Bearer <token> on fetch requests.
 * - Normalizes errors into structured { code, message }.
 * - Provides EventSource helper appending ?token=<token> (matching extractToken in server.js).
 */
import { storage } from "./storage";

export type ApiMode = "live" | "demo";

export interface ApiErrorPayload {
  code: string;
  message: string;
  status?: number;
}

export class ApiClientError extends Error implements ApiErrorPayload {
  readonly code: string;
  readonly status: number;

  constructor(code: string, message: string, status = 500) {
    super(message);
    this.name = "ApiClientError";
    this.code = code;
    this.status = status;
  }

  toJSON(): ApiErrorPayload {
    return { code: this.code, message: this.message, status: this.status };
  }
}

const AUTH_TOKEN_KEY = "alehulish:authToken";

export function getApiMode(): ApiMode {
  const raw = import.meta.env.VITE_API_MODE;
  return raw === "live" ? "live" : "demo";
}

export function isLiveApiEnabled(): boolean {
  return getApiMode() === "live";
}

export function getApiBaseUrl(): string {
  const raw = import.meta.env.VITE_API_BASE_URL || "";
  return raw.replace(/\/+$/, "");
}

export function buildApiUrl(path: string): string {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const base = getApiBaseUrl();
  return base ? `${base}${normalizedPath}` : normalizedPath;
}

export function getAuthToken(): string | null {
  return storage.getItem(AUTH_TOKEN_KEY);
}

export function setAuthToken(token: string | null): void {
  if (!token) {
    storage.removeItem(AUTH_TOKEN_KEY);
  } else {
    storage.setItem(AUTH_TOKEN_KEY, token.trim());
  }
}

export function clearAuthToken(): void {
  storage.removeItem(AUTH_TOKEN_KEY);
}

export interface ApiRequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  headers?: Record<string, string>;
  token?: string | null;
  timeoutMs?: number;
  signal?: AbortSignal;
}

function parseErrorPayload(raw: unknown, fallbackStatus: number): ApiErrorPayload {
  if (raw && typeof raw === "object") {
    const rec = raw as Record<string, unknown>;
    const code = typeof rec.code === "string" && rec.code ? rec.code : `http-${fallbackStatus}`;
    const message =
      (typeof rec.message === "string" && rec.message) ||
      (typeof rec.error === "string" && rec.error) ||
      `Request failed with status ${fallbackStatus}`;
    return { code, message, status: fallbackStatus };
  }
  return {
    code: `http-${fallbackStatus}`,
    message: `Request failed with status ${fallbackStatus}`,
    status: fallbackStatus,
  };
}

export async function apiRequest<T = unknown>(
  path: string,
  options: ApiRequestOptions = {}
): Promise<T> {
  const { method = "GET", body, headers = {}, token, timeoutMs = 15_000, signal } = options;
  const authToken = token !== undefined ? token : getAuthToken();

  const reqHeaders: Record<string, string> = {
    Accept: "application/json",
    ...headers,
  };

  if (authToken) {
    reqHeaders.Authorization = `Bearer ${authToken}`;
  }

  let encodedBody: BodyInit | undefined;
  if (body !== undefined) {
    if (typeof body === "string" || body instanceof FormData || body instanceof Blob) {
      encodedBody = body;
    } else {
      reqHeaders["Content-Type"] = "application/json";
      encodedBody = JSON.stringify(body);
    }
  }

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), timeoutMs);
  if (signal) {
    if (signal.aborted) controller.abort();
    else signal.addEventListener("abort", () => controller.abort(), { once: true });
  }

  try {
    const response = await fetch(buildApiUrl(path), {
      method,
      headers: reqHeaders,
      body: encodedBody,
      signal: controller.signal,
    });

    const contentType = response.headers.get("content-type") || "";
    const isJson = contentType.includes("application/json");
    const payload = isJson ? await response.json().catch(() => null) : await response.text().catch(() => "");

    if (!response.ok) {
      const err = parseErrorPayload(payload, response.status);
      throw new ApiClientError(err.code, err.message, response.status);
    }

    return payload as T;
  } catch (err) {
    if (err instanceof ApiClientError) {
      throw err;
    }
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new ApiClientError("request-timeout", "Request timed out or was cancelled.", 408);
    }
    throw new ApiClientError(
      "network-error",
      err instanceof Error ? err.message : "Unable to reach Alehulish API.",
      0
    );
  } finally {
    clearTimeout(timeoutId);
  }
}

export const apiClient = {
  request: apiRequest,
  get: <T = unknown>(path: string, opts?: Omit<ApiRequestOptions, "method" | "body">) =>
    apiRequest<T>(path, { ...opts, method: "GET" }),
  post: <T = unknown>(path: string, body?: unknown, opts?: Omit<ApiRequestOptions, "method" | "body">) =>
    apiRequest<T>(path, { ...opts, method: "POST", body }),
  patch: <T = unknown>(path: string, body?: unknown, opts?: Omit<ApiRequestOptions, "method" | "body">) =>
    apiRequest<T>(path, { ...opts, method: "PATCH", body }),
  delete: <T = unknown>(path: string, opts?: Omit<ApiRequestOptions, "method" | "body">) =>
    apiRequest<T>(path, { ...opts, method: "DELETE" }),
};

export interface EventStreamHandlers {
  onOpen?: () => void;
  onMessage?: (data: unknown) => void;
  onError?: (err: ApiErrorPayload) => void;
  events?: Record<string, (data: unknown) => void>;
}

export interface EventStreamHandle {
  close: () => void;
  readonly url: string;
}

/**
 * Opens an SSE EventSource passing ?token=<token> in the query string
 * (matching extractToken(req, urlObj) in server.js, since EventSource cannot set custom headers).
 */
export function openEventStream(
  path: string,
  handlers: EventStreamHandlers = {},
  options: { token?: string | null; withCredentials?: boolean } = {}
): EventStreamHandle {
  const baseUrl = buildApiUrl(path);
  const authToken = options.token !== undefined ? options.token : getAuthToken();

  let finalUrl = baseUrl;
  if (authToken) {
    const sep = baseUrl.includes("?") ? "&" : "?";
    finalUrl = `${baseUrl}${sep}token=${encodeURIComponent(authToken)}`;
  }

  if (typeof EventSource === "undefined") {
    handlers.onError?.({
      code: "sse-unsupported",
      message: "EventSource is not available in this environment.",
    });
    return { url: finalUrl, close: () => {} };
  }

  const source = new EventSource(finalUrl, {
    withCredentials: Boolean(options.withCredentials),
  });

  const safeParse = (raw: string): unknown => {
    try {
      return JSON.parse(raw);
    } catch {
      return raw;
    }
  };

  source.onopen = () => {
    handlers.onOpen?.();
  };

  source.onmessage = (event) => {
    handlers.onMessage?.(safeParse(event.data));
  };

  source.onerror = () => {
    handlers.onError?.({
      code: "sse-connection-error",
      message: "Live stream disconnected or unauthorized.",
    });
  };

  if (handlers.events) {
    for (const [eventName, listener] of Object.entries(handlers.events)) {
      source.addEventListener(eventName, (ev) => {
        const msg = ev as MessageEvent<string>;
        listener(safeParse(msg.data));
      });
    }
  }

  return {
    url: finalUrl,
    close: () => {
      source.close();
    },
  };
}

/**
 * Checks backend availability; callers can use this to gracefully fall back to demo mode
 * when VITE_API_MODE=live is enabled offline or without server.js running.
 */
export async function checkApiHealth(): Promise<{ ok: boolean; mode: ApiMode }> {
  const mode = getApiMode();
  if (mode === "demo") {
    return { ok: false, mode };
  }
  try {
    await apiClient.get("/api/health", { timeoutMs: 2500 });
    return { ok: true, mode };
  } catch {
    return { ok: false, mode };
  }
}
