import { describe, expect, it } from "vitest";
import {
  createApiClient,
  extractErrorMessage,
  isAuthExpired,
} from "./client";

function jsonResponse(
  body: unknown,
  status = 200,
  headers?: Record<string, string>,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

describe("createApiClient", () => {
  it("동시 401 응답 시 /api/v1/auth/reissue를 단 1회만 호출하고 모든 요청을 재시도한다", async () => {
    let token: string | null = "expired-token";
    let reissueCalls = 0;

    const fakeFetch: typeof fetch = async (input, init) => {
      const url = String(input);
      const sentAccess = new Headers(init?.headers).get("access");

      if (url.endsWith("/api/v1/auth/reissue")) {
        reissueCalls++;
        await new Promise((r) => setTimeout(r, 20));
        return new Response("", {
          status: 200,
          headers: { access: "fresh-token" },
        });
      }

      if (sentAccess === "fresh-token") {
        return jsonResponse({ success: true, code: 200, msg: "", data: url });
      }
      return jsonResponse(
        { success: false, code: 401, msg: "expired", data: null },
        401,
      );
    };

    const client = createApiClient({
      fetchImpl: fakeFetch,
      getAccessToken: () => token,
      setAccessToken: (next) => {
        token = next;
      },
    });

    const [r1, r2, r3] = await Promise.all([
      client.get("/api/v1/vintages"),
      client.get("/api/v1/boards"),
      client.get("/api/v1/youtube-links"),
    ]);

    expect(reissueCalls).toBe(1);
    expect(token).toBe("fresh-token");
    expect(r1.ok).toBe(true);
    expect(r2.ok).toBe(true);
    expect(r3.ok).toBe(true);
  });

  it("업무 오류(HTTP 200 + code 403 또는 HTTP 403)는 재발급·만료 처리하지 않는다", async () => {
    let token: string | null = "valid-token";
    let reissueCalls = 0;
    let expiredCalls = 0;

    const fakeFetch: typeof fetch = async (input) => {
      const url = String(input);
      if (url.endsWith("/api/v1/auth/reissue")) {
        reissueCalls++;
        return new Response("", { status: 200 });
      }
      return jsonResponse({
        success: false,
        code: 403,
        msg: "본인의 댓글만 수정할 수 있습니다.",
        data: null,
      });
    };

    const client = createApiClient({
      fetchImpl: fakeFetch,
      getAccessToken: () => token,
      setAccessToken: (next) => {
        token = next;
      },
      onSessionExpired: () => {
        expiredCalls++;
      },
    });

    const res = await client.put("/api/v1/boards/1/comments/2", {
      comment: "hi",
    });

    expect(res.ok).toBe(false);
    expect(isAuthExpired(res)).toBe(false);
    expect(reissueCalls).toBe(0);
    expect(expiredCalls).toBe(0);
    expect(extractErrorMessage(res, "실패")).toBe(
      "본인의 댓글만 수정할 수 있습니다.",
    );
  });

  it("Nginx HTML 413 응답에서도 예외 없이 상태코드와 안내 메시지를 반환한다", async () => {
    const fakeFetch: typeof fetch = async () =>
      new Response("<html><body>413 Request Entity Too Large</body></html>", {
        status: 413,
        headers: { "Content-Type": "text/html" },
      });

    const client = createApiClient({
      fetchImpl: fakeFetch,
      getAccessToken: () => "valid",
      setAccessToken: () => {},
    });

    const res = await client.post("/api/v1/boards", { title: "a" });
    expect(res.status).toBe(413);
    expect(res.ok).toBe(false);
    expect(res.envelope).toBeNull();
    expect(extractErrorMessage(res, "기본 오류")).toContain("이미지 용량");
  });
});
