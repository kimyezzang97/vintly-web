import { describe, expect, it, vi } from "vitest";
import { createApiClient } from "@/lib/api/client";
import {
  buildKakaoAuthorizeUrl,
  checkEmailAvailable,
  checkNicknameAvailable,
  fetchKakaoConfig,
  joinMember,
  loginWithEmail,
  loginWithKakaoCode,
  logoutSession,
  sanitizeNextPath,
} from "@/lib/auth/authService";

function jsonResponse(
  body: unknown,
  init: { status?: number; headers?: Record<string, string> } = {},
) {
  return new Response(JSON.stringify(body), {
    status: init.status ?? 200,
    headers: {
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
  });
}

describe("sanitizeNextPath", () => {
  it("allows internal relative paths with query strings", () => {
    expect(sanitizeNextPath("/boards/12?tab=comments")).toBe(
      "/boards/12?tab=comments",
    );
    expect(sanitizeNextPath("/mypage")).toBe("/mypage");
  });

  it("rejects external URLs, protocol-relative URLs, and auth loops", () => {
    expect(sanitizeNextPath(null)).toBe("/");
    expect(sanitizeNextPath("")).toBe("/");
    expect(sanitizeNextPath("https://evil.example.com")).toBe("/");
    expect(sanitizeNextPath("//evil.example.com")).toBe("/");
    expect(sanitizeNextPath("/\\evil.example.com")).toBe("/");
    expect(sanitizeNextPath("/auth/login")).toBe("/");
    expect(sanitizeNextPath("/auth/signup?next=/mypage")).toBe("/");
  });
});

describe("loginWithEmail", () => {
  it("stores access header and loads /api/v1/members/me on success", async () => {
    let token: string | null = null;
    const fetchImpl = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url === "/login") {
        expect(init?.method).toBe("POST");
        expect(init?.body).toBe(
          JSON.stringify({ username: "user@vintly.co.kr", password: "pw" }),
        );
        return jsonResponse(
          { memberId: 1, nickname: "빈티지러버", role: "ROLE_USER" },
          { headers: { access: "jwt-access-123" } },
        );
      }
      if (url === "/api/v1/members/me") {
        const headers = new Headers(init?.headers);
        expect(headers.get("access")).toBe("jwt-access-123");
        return jsonResponse({
          success: true,
          code: 200,
          msg: "",
          data: {
            memberId: 1,
            nickname: "빈티지러버",
            email: "user@vintly.co.kr",
            role: "ROLE_USER",
          },
        });
      }
      throw new Error(`unexpected url: ${url}`);
    }) as unknown as typeof fetch;

    const client = createApiClient({
      fetchImpl,
      getAccessToken: () => token,
      setAccessToken: (next) => {
        token = next;
      },
    });

    const result = await loginWithEmail(
      client,
      (next) => {
        token = next;
      },
      "  user@vintly.co.kr  ",
      "pw",
    );

    expect(result).toEqual({
      ok: true,
      accessToken: "jwt-access-123",
      user: {
        memberId: 1,
        nickname: "빈티지러버",
        email: "user@vintly.co.kr",
        role: "ROLE_USER",
      },
    });
    expect(token).toBe("jwt-access-123");
  });

  it("clears token when /api/v1/members/me verification fails after login", async () => {
    let token: string | null = null;
    const fetchImpl = vi.fn(async (input: RequestInfo | URL) => {
      if (String(input) === "/login") {
        return jsonResponse(
          { memberId: 1, nickname: "test", role: "ROLE_USER" },
          { headers: { access: "jwt-temp" } },
        );
      }
      return jsonResponse({ success: false, code: 401, msg: "invalid" }, { status: 401 });
    }) as unknown as typeof fetch;

    const client = createApiClient({
      fetchImpl,
      getAccessToken: () => token,
      setAccessToken: (next) => {
        token = next;
      },
    });

    const result = await loginWithEmail(
      client,
      (next) => {
        token = next;
      },
      "user@vintly.co.kr",
      "pw",
    );

    expect(result.ok).toBe(false);
    expect(token).toBeNull();
  });

  it("returns friendly message on 401 invalid credentials", async () => {
    const fetchImpl = vi.fn(async () => new Response("", { status: 401 })) as unknown as typeof fetch;
    const client = createApiClient({
      fetchImpl,
      getAccessToken: () => null,
      setAccessToken: () => {},
    });

    const result = await loginWithEmail(client, () => {}, "user@vintly.co.kr", "wrong");
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.message).toContain("이메일 또는 비밀번호");
    }
  });
});

describe("duplicate check & join & logout", () => {
  it("encodes path variables and distinguishes available vs 409 taken", async () => {
    const fetchImpl = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url === `/api/v1/members/nickname/${encodeURIComponent("김예짱")}`) {
        return jsonResponse({
          success: true,
          code: 200,
          msg: "사용 가능한 닉네임입니다.",
          data: null,
        });
      }
      if (url === `/api/v1/members/email/${encodeURIComponent("dup@vintly.co.kr")}`) {
        return jsonResponse({
          success: false,
          code: 409,
          msg: "이미 사용중인 이메일입니다.",
          data: null,
        });
      }
      throw new Error(`unexpected url: ${url}`);
    }) as unknown as typeof fetch;

    const client = createApiClient({
      fetchImpl,
      getAccessToken: () => null,
      setAccessToken: () => {},
    });

    const nickRes = await checkNicknameAvailable(client, "김예짱");
    expect(nickRes).toEqual({
      status: "available",
      message: "사용 가능한 닉네임입니다.",
    });

    const emailRes = await checkEmailAvailable(client, "dup@vintly.co.kr");
    expect(emailRes).toEqual({
      status: "taken",
      message: "이미 사용중인 이메일입니다.",
    });
  });

  it("returns success message on joinMember and clears local session on logout even on error", async () => {
    const fetchImpl = vi.fn(async (input: RequestInfo | URL) => {
      if (String(input) === "/api/v1/members/join") {
        return jsonResponse({
          success: true,
          code: 200,
          msg: "회원가입에 성공하였습니다. 이메일 인증을 완료 해주세요.",
          data: null,
        });
      }
      throw new Error("network down");
    }) as unknown as typeof fetch;

    const client = createApiClient({
      fetchImpl,
      getAccessToken: () => "tok",
      setAccessToken: () => {},
    });

    const joinRes = await joinMember(client, {
      nickname: "vintly",
      email: "new@vintly.co.kr",
      password: "Password!1",
    });
    expect(joinRes.ok).toBe(true);

    const clearLocal = vi.fn();
    await logoutSession(client, clearLocal);
    expect(clearLocal).toHaveBeenCalledTimes(1);
  });
});

describe("kakao OAuth helpers", () => {
  it("builds Kakao authorize URL with encoded redirectUri and state", () => {
    const url = buildKakaoAuthorizeUrl({
      clientId: "kakao-rest-key",
      redirectUri: "https://vintly.co.kr/auth/kakao/callback",
      state: "csrf-token-1",
    });

    expect(url).toContain("https://kauth.kakao.com/oauth/authorize?");
    expect(url).toContain("response_type=code");
    expect(url).toContain("client_id=kakao-rest-key");
    expect(url).toContain(
      `redirect_uri=${encodeURIComponent("https://vintly.co.kr/auth/kakao/callback")}`,
    );
    expect(url).toContain("state=csrf-token-1");
  });

  it("loads Kakao config and completes loginWithKakaoCode", async () => {
    let token: string | null = null;
    const fetchImpl = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url === "/api/v1/auth/kakao/config") {
        return jsonResponse({
          success: true,
          code: 200,
          msg: "",
          data: { enabled: true, clientId: "kakao-rest-key" },
        });
      }
      if (url === "/api/v1/auth/kakao/login") {
        expect(init?.method).toBe("POST");
        expect(init?.body).toBe(
          JSON.stringify({
            code: "auth-code-99",
            redirectUri: "http://localhost:3000/auth/kakao/callback",
          }),
        );
        return jsonResponse(
          {
            success: true,
            code: 200,
            msg: "",
            data: {
              memberId: 77,
              nickname: "카카오유저",
              email: "kakao_123@vintly.social",
              role: "ROLE_USER",
              authProvider: "KAKAO",
              newMember: true,
            },
          },
          { headers: { access: "jwt-kakao-access" } },
        );
      }
      if (url === "/api/v1/members/me") {
        const headers = new Headers(init?.headers);
        expect(headers.get("access")).toBe("jwt-kakao-access");
        return jsonResponse({
          success: true,
          code: 200,
          msg: "",
          data: {
            memberId: 77,
            nickname: "카카오유저",
            email: "kakao_123@vintly.social",
            role: "ROLE_USER",
            authProvider: "KAKAO",
          },
        });
      }
      throw new Error(`unexpected url: ${url}`);
    }) as unknown as typeof fetch;

    const client = createApiClient({
      fetchImpl,
      getAccessToken: () => token,
      setAccessToken: (next) => {
        token = next;
      },
    });

    const cfg = await fetchKakaoConfig(client);
    expect(cfg).toEqual({ enabled: true, clientId: "kakao-rest-key" });

    const loginRes = await loginWithKakaoCode(
      client,
      (next) => {
        token = next;
      },
      {
        code: "auth-code-99",
        redirectUri: "http://localhost:3000/auth/kakao/callback",
      },
    );

    expect(loginRes).toEqual({
      ok: true,
      accessToken: "jwt-kakao-access",
      user: {
        memberId: 77,
        nickname: "카카오유저",
        email: "kakao_123@vintly.social",
        role: "ROLE_USER",
        authProvider: "KAKAO",
      },
    });
    expect(token).toBe("jwt-kakao-access");
  });
});
