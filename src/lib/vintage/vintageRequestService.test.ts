import { describe, expect, it, vi } from "vitest";
import { createApiClient } from "@/lib/api/client";
import {
  createShopRegisterRequest,
  validateShopRegisterRequest,
} from "@/lib/vintage/vintageRequestService";

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("validateShopRegisterRequest", () => {
  it("passes with valid fields even when instagram is empty", () => {
    const errors = validateShopRegisterRequest({
      shopName: "밀리언아카이브",
      address: "서울 성동구 성수이로 152 2층",
      instagram: "",
      ownerName: "홍길동",
      contact: "010-1234-5678",
      privacyAgreed: true,
    });
    expect(errors).toEqual({});
  });

  it("returns validation errors for missing required fields, bad contact, and missing privacy consent", () => {
    const errors = validateShopRegisterRequest({
      shopName: "  ",
      address: "",
      instagram: "@valid",
      ownerName: "",
      contact: "abc",
      privacyAgreed: false,
    });

    expect(errors.shopName).toBeDefined();
    expect(errors.address).toBeDefined();
    expect(errors.ownerName).toBeDefined();
    expect(errors.contact).toBeDefined();
    expect(errors.privacyAgreed).toBeDefined();
    expect(errors.instagram).toBeUndefined();
  });
});

describe("createShopRegisterRequest", () => {
  it("posts trimmed payload with null instagram when omitted and returns requestId", async () => {
    let capturedBody = "";
    const fetchImpl = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      expect(String(input)).toBe("/api/v1/vintage-requests");
      expect(init?.method).toBe("POST");
      capturedBody = String(init?.body ?? "");
      return jsonResponse({
        success: true,
        code: 200,
        msg: "매장 등록 요청이 접수되었습니다.",
        data: { requestId: 42 },
      });
    }) as unknown as typeof fetch;

    const client = createApiClient({
      fetchImpl,
      getAccessToken: () => "tok",
      setAccessToken: () => {},
    });

    const result = await createShopRegisterRequest(client, {
      shopName: "  밀리언아카이브  ",
      address: "  서울 성동구 성수이로 152  ",
      instagram: "   ",
      ownerName: "  홍길동  ",
      contact: " 010-1234-5678 ",
      privacyAgreed: true,
    });

    expect(result).toEqual({
      ok: true,
      data: { requestId: 42 },
      message: "매장 등록 요청이 접수되었습니다.",
    });
    expect(JSON.parse(capturedBody)).toEqual({
      shopName: "밀리언아카이브",
      address: "서울 성동구 성수이로 152",
      instagram: null,
      ownerName: "홍길동",
      contact: "010-1234-5678",
      privacyAgreed: true,
    });
  });

  it("flags authExpired when backend responds with 401", async () => {
    const fetchImpl = vi.fn(async () =>
      jsonResponse({ success: false, code: 401, msg: "로그인이 필요합니다.", data: null }, 401),
    ) as unknown as typeof fetch;

    const client = createApiClient({
      fetchImpl,
      getAccessToken: () => null,
      setAccessToken: () => {},
    });

    const result = await createShopRegisterRequest(client, {
      shopName: "밀리언아카이브",
      address: "서울 성동구",
      ownerName: "홍길동",
      contact: "010-1234-5678",
      privacyAgreed: true,
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.authExpired).toBe(true);
    }
  });
});
