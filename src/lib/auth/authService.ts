import {
  extractErrorMessage,
  type ApiClientDeps,
  type createApiClient,
} from "@/lib/api/client";
import type { CurrentUser } from "@/lib/auth/authStore";

type ApiClient = ReturnType<typeof createApiClient>;

export const LAST_LOGIN_EMAIL_KEY = "vintly_last_login_email";
export const KAKAO_OAUTH_STATE_KEY = "vintly_kakao_oauth_state";

export interface KakaoAuthConfig {
  enabled: boolean;
  clientId: string;
}

export type DuplicateCheckResult =
  | { status: "available"; message: string }
  | { status: "taken"; message: string }
  | { status: "error"; message: string };

export type LoginActionResult =
  | { ok: true; accessToken: string; user: CurrentUser }
  | { ok: false; message: string };

export type JoinActionResult =
  | { ok: true; message: string }
  | { ok: false; message: string };

/**
 * 오픈 리다이렉트 및 /auth 루프를 방지하며 로그인 후 복귀 경로를 정제합니다.
 */
export function sanitizeNextPath(next: string | null | undefined): string {
  if (!next) return "/";
  const trimmed = next.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) {
    return "/";
  }
  // 제어문자 또는 백슬래시 포함 시 기본 홈으로 폴백
  if (trimmed.includes("\\") || /[\u0000-\u001F]/.test(trimmed)) {
    return "/";
  }
  if (trimmed === "/auth/login" || trimmed === "/auth/signup" || trimmed.startsWith("/auth/")) {
    return "/";
  }
  return trimmed;
}

export function loadLastLoginEmail(): string {
  if (typeof window === "undefined") return "";
  try {
    return window.localStorage.getItem(LAST_LOGIN_EMAIL_KEY) ?? "";
  } catch {
    return "";
  }
}

export function saveLastLoginEmail(email: string): void {
  if (typeof window === "undefined") return;
  try {
    const trimmed = email.trim();
    if (trimmed) {
      window.localStorage.setItem(LAST_LOGIN_EMAIL_KEY, trimmed);
    }
  } catch {
    // private browsing 등 스토리지 차단 환경은 무시
  }
}

export async function loginWithEmail(
  client: ApiClient,
  setAccessToken: ApiClientDeps["setAccessToken"],
  email: string,
  password: string,
): Promise<LoginActionResult> {
  const trimmedEmail = email.trim();
  try {
    const loginRes = await client.post(
      "/login",
      { username: trimmedEmail, password },
      { authRetry: false },
    );

    if (loginRes.status < 200 || loginRes.status >= 300) {
      const serverMsg = loginRes.envelope?.msg?.trim();
      return {
        ok: false,
        message:
          serverMsg ||
          "이메일 또는 비밀번호를 확인해 주세요. 이메일 미인증 계정은 인증 후 로그인할 수 있습니다.",
      };
    }

    const accessToken = loginRes.headers.get("access")?.trim() ?? "";
    if (!accessToken) {
      setAccessToken(null);
      return {
        ok: false,
        message: "서버에서 인증 토큰을 받지 못했습니다. 다시 시도해 주세요.",
      };
    }

    setAccessToken(accessToken);

    const meRes = await client.get<CurrentUser>("/api/v1/members/me", {
      authRetry: false,
    });
    if (!meRes.ok || !meRes.envelope?.data) {
      setAccessToken(null);
      return {
        ok: false,
        message: "사용자 정보를 확인하지 못했습니다. 다시 로그인해 주세요.",
      };
    }

    return {
      ok: true,
      accessToken,
      user: meRes.envelope.data,
    };
  } catch {
    setAccessToken(null);
    return {
      ok: false,
      message: "네트워크 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.",
    };
  }
}

export async function checkEmailAvailable(
  client: ApiClient,
  email: string,
): Promise<DuplicateCheckResult> {
  try {
    const encoded = encodeURIComponent(email.trim());
    const res = await client.get(`/api/v1/members/email/${encoded}`, {
      authRetry: false,
    });

    if (res.ok && res.envelope?.success !== false) {
      return {
        status: "available",
        message: res.envelope?.msg?.trim() || "사용 가능한 이메일입니다.",
      };
    }

    if (res.envelope?.code === 409 || res.status === 409) {
      return {
        status: "taken",
        message: res.envelope?.msg?.trim() || "이미 사용중인 이메일입니다.",
      };
    }

    return {
      status: "error",
      message: extractErrorMessage(res, "이메일 중복 확인에 실패했습니다."),
    };
  } catch {
    return {
      status: "error",
      message: "네트워크 오류로 이메일 중복 확인에 실패했습니다.",
    };
  }
}

export async function checkNicknameAvailable(
  client: ApiClient,
  nickname: string,
): Promise<DuplicateCheckResult> {
  try {
    const encoded = encodeURIComponent(nickname.trim());
    const res = await client.get(`/api/v1/members/nickname/${encoded}`, {
      authRetry: false,
    });

    if (res.ok && res.envelope?.success !== false) {
      return {
        status: "available",
        message: res.envelope?.msg?.trim() || "사용 가능한 닉네임입니다.",
      };
    }

    if (res.envelope?.code === 409 || res.status === 409) {
      return {
        status: "taken",
        message: res.envelope?.msg?.trim() || "이미 사용중인 닉네임입니다.",
      };
    }

    return {
      status: "error",
      message: extractErrorMessage(res, "닉네임 중복 확인에 실패했습니다."),
    };
  } catch {
    return {
      status: "error",
      message: "네트워크 오류로 닉네임 중복 확인에 실패했습니다.",
    };
  }
}

export async function joinMember(
  client: ApiClient,
  payload: { nickname: string; email: string; password: string },
): Promise<JoinActionResult> {
  try {
    const res = await client.post(
      "/api/v1/members/join",
      {
        nickname: payload.nickname.trim(),
        email: payload.email.trim(),
        password: payload.password,
      },
      { authRetry: false },
    );

    if (res.ok && res.envelope?.success !== false) {
      return {
        ok: true,
        message:
          res.envelope?.msg?.trim() ||
          "회원가입에 성공하였습니다. 이메일 인증을 완료해 주세요.",
      };
    }

    return {
      ok: false,
      message: extractErrorMessage(res, "회원가입에 실패했습니다."),
    };
  } catch {
    return {
      ok: false,
      message: "네트워크/서버 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.",
    };
  }
}

export async function logoutSession(
  client: ApiClient,
  clearLocalSession: () => void,
): Promise<void> {
  try {
    await client.post("/logout", {}, { authRetry: false, timeoutMs: 5000 });
  } catch {
    // 오프라인/서버 오류여도 로컬 세션은 항상 정리
  } finally {
    clearLocalSession();
  }
}

export async function fetchKakaoConfig(
  client: ApiClient,
): Promise<KakaoAuthConfig> {
  try {
    const res = await client.get<KakaoAuthConfig>("/api/v1/auth/kakao/config", {
      authRetry: false,
      timeoutMs: 5000,
    });
    if (res.ok && res.envelope?.data?.enabled && res.envelope.data.clientId) {
      return {
        enabled: true,
        clientId: res.envelope.data.clientId.trim(),
      };
    }
  } catch {
    // 설정 조회 실패 시 카카오 버튼만 비노출
  }
  return { enabled: false, clientId: "" };
}

export function buildKakaoAuthorizeUrl(params: {
  clientId: string;
  redirectUri: string;
  state: string;
}): string {
  const search = new URLSearchParams({
    response_type: "code",
    client_id: params.clientId.trim(),
    redirect_uri: params.redirectUri.trim(),
    state: params.state,
  });
  return `https://kauth.kakao.com/oauth/authorize?${search.toString()}`;
}

export function createKakaoOAuthState(nextPath: string): string {
  const state =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

  if (typeof window !== "undefined") {
    try {
      window.sessionStorage.setItem(
        KAKAO_OAUTH_STATE_KEY,
        JSON.stringify({ state, next: sanitizeNextPath(nextPath) }),
      );
    } catch {
      // sessionStorage 차단 환경 무시
    }
  }
  return state;
}

export function consumeKakaoOAuthState(
  returnedState: string | null | undefined,
): { valid: true; nextPath: string } | { valid: false } {
  if (typeof window === "undefined") {
    return { valid: false };
  }
  try {
    const raw = window.sessionStorage.getItem(KAKAO_OAUTH_STATE_KEY);
    window.sessionStorage.removeItem(KAKAO_OAUTH_STATE_KEY);
    if (!raw || !returnedState) {
      return { valid: false };
    }
    const parsed = JSON.parse(raw) as { state?: string; next?: string };
    if (!parsed.state || parsed.state !== returnedState) {
      return { valid: false };
    }
    return {
      valid: true,
      nextPath: sanitizeNextPath(parsed.next),
    };
  } catch {
    return { valid: false };
  }
}

export async function loginWithKakaoCode(
  client: ApiClient,
  setAccessToken: ApiClientDeps["setAccessToken"],
  payload: { code: string; redirectUri: string },
): Promise<LoginActionResult> {
  try {
    const loginRes = await client.post<CurrentUser & { newMember?: boolean }>(
      "/api/v1/auth/kakao/login",
      {
        code: payload.code.trim(),
        redirectUri: payload.redirectUri.trim(),
      },
      { authRetry: false },
    );

    if (!loginRes.ok) {
      setAccessToken(null);
      return {
        ok: false,
        message: extractErrorMessage(
          loginRes,
          "카카오 로그인에 실패했습니다. 다시 시도해 주세요.",
        ),
      };
    }

    const accessToken = loginRes.headers.get("access")?.trim() ?? "";
    if (!accessToken) {
      setAccessToken(null);
      return {
        ok: false,
        message: "서버에서 인증 토큰을 받지 못했습니다. 다시 시도해 주세요.",
      };
    }

    setAccessToken(accessToken);

    const meRes = await client.get<CurrentUser>("/api/v1/members/me", {
      authRetry: false,
    });
    if (meRes.ok && meRes.envelope?.data) {
      return {
        ok: true,
        accessToken,
        user: meRes.envelope.data,
      };
    }

    if (loginRes.envelope?.data) {
      const d = loginRes.envelope.data;
      return {
        ok: true,
        accessToken,
        user: {
          memberId: d.memberId,
          nickname: d.nickname,
          email: d.email,
          role: d.role,
          authProvider: d.authProvider,
        },
      };
    }

    setAccessToken(null);
    return {
      ok: false,
      message: "사용자 정보를 확인하지 못했습니다. 다시 로그인해 주세요.",
    };
  } catch {
    setAccessToken(null);
    return {
      ok: false,
      message: "네트워크 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.",
    };
  }
}
