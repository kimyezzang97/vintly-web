import { SingleFlight } from "@/lib/auth/singleFlight";

export interface ApiEnvelope<T = unknown> {
  success: boolean;
  code: number;
  msg: string;
  data: T;
}

export interface ApiResult<T = unknown> {
  status: number;
  ok: boolean;
  envelope: ApiEnvelope<T> | null;
  rawBody: string;
  headers: Headers;
}

export interface ApiRequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  headers?: Record<string, string>;
  timeoutMs?: number;
  /** true이면 401 시 자동 재발급 + 1회 재시도 수행 (기본 true) */
  authRetry?: boolean;
}

export const DEFAULT_TIMEOUT_MS = 15_000;
export const MULTIPART_TIMEOUT_MS = 60_000;

/**
 * 인증 만료 여부 (HTTP 401 또는 본문 code == 401).
 * 업무 권한 오류(code == 403)는 인증 만료로 취급하지 않는다.
 */
export function isAuthExpired(result: ApiResult<unknown>): boolean {
  return result.status === 401 || result.envelope?.code === 401;
}

export function extractErrorMessage(
  result: ApiResult<unknown>,
  fallback: string,
): string {
  const serverMsg = result.envelope?.msg?.trim();
  if (serverMsg) return serverMsg;
  if (result.status === 413) {
    return "이미지 용량이 너무 큽니다. 용량을 줄여 다시 시도해 주세요.";
  }
  return fallback;
}

export interface ApiClientDeps {
  baseUrl?: string;
  fetchImpl?: typeof fetch;
  getAccessToken: () => string | null;
  setAccessToken: (token: string | null) => void;
  onSessionExpired?: () => void;
}

export function createApiClient(deps: ApiClientDeps) {
  const baseUrl = (deps.baseUrl ?? "").replace(/\/$/, "");
  const fetchFn = deps.fetchImpl ?? fetch;
  const reissueFlight = new SingleFlight<boolean>();

  async function rawFetch<T>(
    path: string,
    options: ApiRequestOptions = {},
    accessToken?: string | null,
  ): Promise<ApiResult<T>> {
    const method = options.method ?? "GET";
    const isFormData =
      typeof FormData !== "undefined" && options.body instanceof FormData;
    const timeoutMs =
      options.timeoutMs ??
      (isFormData ? MULTIPART_TIMEOUT_MS : DEFAULT_TIMEOUT_MS);

    const headers = new Headers(options.headers);
    if (!headers.has("Accept")) {
      headers.set("Accept", "application/json");
    }
    if (accessToken) {
      headers.set("access", accessToken);
    }

    let requestBody: BodyInit | undefined;
    if (options.body !== undefined && options.body !== null) {
      if (isFormData) {
        requestBody = options.body as FormData;
      } else {
        if (!headers.has("Content-Type")) {
          headers.set("Content-Type", "application/json");
        }
        requestBody = JSON.stringify(options.body);
      }
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetchFn(`${baseUrl}${path}`, {
        method,
        headers,
        body: requestBody,
        credentials: "include",
        signal: controller.signal,
      });

      const rawBody = await response.text();
      let envelope: ApiEnvelope<T> | null = null;
      if (rawBody.trim().length > 0) {
        try {
          const parsed = JSON.parse(rawBody);
          if (parsed && typeof parsed === "object") {
            envelope = parsed as ApiEnvelope<T>;
          }
        } catch {
          // Nginx 413/502/504 등 HTML 비-JSON 응답에서도 예외 없이 상태코드 보존
        }
      }

      const businessOk = envelope ? envelope.success !== false : true;
      return {
        status: response.status,
        ok: response.ok && businessOk,
        envelope,
        rawBody,
        headers: response.headers,
      };
    } finally {
      clearTimeout(timer);
    }
  }

  /**
   * refresh HttpOnly 쿠키로 POST /api/v1/auth/reissue 호출 (Single-Flight 보호).
   */
  function reissue(): Promise<boolean> {
    return reissueFlight.run(async () => {
      try {
        const res = await rawFetch("/api/v1/auth/reissue", {
          method: "POST",
          body: {},
          authRetry: false,
        });
        if (res.status < 200 || res.status >= 300) {
          deps.setAccessToken(null);
          return false;
        }
        const nextToken = res.headers.get("access")?.trim() ?? "";
        if (!nextToken) {
          deps.setAccessToken(null);
          return false;
        }
        deps.setAccessToken(nextToken);
        return true;
      } catch {
        return false;
      }
    });
  }

  async function request<T = unknown>(
    path: string,
    options: ApiRequestOptions = {},
  ): Promise<ApiResult<T>> {
    const initialToken = deps.getAccessToken();
    const first = await rawFetch<T>(path, options, initialToken);

    if (first.status !== 401 || options.authRetry === false) {
      return first;
    }

    // 다른 동시 요청이 이미 새 토큰으로 갱신했다면 중복 reissue 없이 바로 재시도
    const latestToken = deps.getAccessToken();
    if (latestToken && latestToken !== initialToken) {
      return rawFetch<T>(path, options, latestToken);
    }

    const reissued = await reissue();
    if (!reissued) {
      deps.onSessionExpired?.();
      return first;
    }

    const nextToken = deps.getAccessToken();
    if (!nextToken) {
      deps.onSessionExpired?.();
      return first;
    }

    const retried = await rawFetch<T>(path, options, nextToken);
    if (retried.status === 401) {
      deps.setAccessToken(null);
      deps.onSessionExpired?.();
    }
    return retried;
  }

  return {
    request,
    reissue,
    get: <T = unknown>(path: string, options?: Omit<ApiRequestOptions, "method">) =>
      request<T>(path, { ...options, method: "GET" }),
    post: <T = unknown>(
      path: string,
      body?: unknown,
      options?: Omit<ApiRequestOptions, "method" | "body">,
    ) => request<T>(path, { ...options, method: "POST", body }),
    put: <T = unknown>(
      path: string,
      body?: unknown,
      options?: Omit<ApiRequestOptions, "method" | "body">,
    ) => request<T>(path, { ...options, method: "PUT", body }),
    patch: <T = unknown>(
      path: string,
      body?: unknown,
      options?: Omit<ApiRequestOptions, "method" | "body">,
    ) => request<T>(path, { ...options, method: "PATCH", body }),
    delete: <T = unknown>(
      path: string,
      body?: unknown,
      options?: Omit<ApiRequestOptions, "method" | "body">,
    ) => request<T>(path, { ...options, method: "DELETE", body }),
  };
}
