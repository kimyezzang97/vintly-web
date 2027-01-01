import { describe, expect, it, vi } from "vitest";
import { createApiClient } from "@/lib/api/client";
import {
  buildCreateShopRegisterRequestFormData,
  createShopRegisterRequest,
  validateShopRegisterRequest,
} from "@/lib/vintage/vintageRequestService";

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function makeFile(name: string, type = "image/jpeg", bytes = 1024): File {
  return new File([new Uint8Array(bytes)], name, { type });
}

describe("validateShopRegisterRequest", () => {
  it("passes with valid fields, 1~10 shop photos, and optional ownership proof photo", () => {
    const errors = validateShopRegisterRequest({
      shopName: "라이저버브",
      address: "서울 마포구 월드컵로11길 44 1층",
      instagram: "",
      ownerName: "홍길동",
      contact: "010-1234-5678",
      privacyAgreed: true,
      images: [makeFile("shop1.jpg")],
      ownershipProofImage: null,
    });
    expect(errors).toEqual({});

    const withProofErrors = validateShopRegisterRequest({
      shopName: "라이저버브",
      address: "서울 마포구 월드컵로11길 44 1층",
      instagram: "@riseabove_kr",
      ownerName: "홍길동",
      contact: "010-1234-5678",
      privacyAgreed: true,
      images: [makeFile("shop1.jpg"), makeFile("shop2.png", "image/png")],
      ownershipProofImage: makeFile("proof.webp", "image/webp"),
    });
    expect(withProofErrors).toEqual({});
  });

  it("returns validation errors for missing fields, missing/over-limit photos, bad proof photo, and missing consent", () => {
    const errors = validateShopRegisterRequest({
      shopName: "  ",
      address: "",
      instagram: "@valid",
      ownerName: "",
      contact: "abc",
      privacyAgreed: false,
      images: [],
      ownershipProofImage: makeFile("doc.pdf", "application/pdf"),
    });

    expect(errors.shopName).toBeDefined();
    expect(errors.address).toBeDefined();
    expect(errors.ownerName).toBeDefined();
    expect(errors.contact).toBeDefined();
    expect(errors.images).toBeDefined();
    expect(errors.ownershipProofImage).toBeDefined();
    expect(errors.privacyAgreed).toBeDefined();
    expect(errors.instagram).toBeUndefined();

    const eleven = Array.from({ length: 11 }, (_, i) => makeFile(`s${i}.jpg`));
    const overLimit = validateShopRegisterRequest({
      shopName: "라이저버브",
      address: "서울 마포구",
      ownerName: "홍길동",
      contact: "010-1234-5678",
      privacyAgreed: true,
      images: eleven,
    });
    expect(overLimit.images).toContain("최대 10장");

    const overGenres = validateShopRegisterRequest({
      shopName: "라이저버브",
      address: "서울 마포구",
      ownerName: "홍길동",
      contact: "010-1234-5678",
      privacyAgreed: true,
      images: [makeFile("shop1.jpg")],
      genreIds: [1, 2, 3, 4],
    });
    expect(overGenres.genreIds).toContain("최대 3개");

    const validThreeGenres = validateShopRegisterRequest({
      shopName: "라이저버브",
      address: "서울 마포구",
      ownerName: "홍길동",
      contact: "010-1234-5678",
      privacyAgreed: true,
      images: [makeFile("shop1.jpg")],
      genreIds: [1, 2, 3, 1],
    });
    expect(validThreeGenres).toEqual({});
  });
});

describe("createShopRegisterRequest", () => {
  it("builds FormData with trimmed fields, shop images, and optional ownershipProofImage", async () => {
    let capturedFormData: FormData | null = null;
    const fetchImpl = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      expect(String(input)).toBe("/api/v1/vintage-requests");
      expect(init?.method).toBe("POST");
      expect(init?.body).toBeInstanceOf(FormData);
      capturedFormData = init?.body as FormData;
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

    const shopImg1 = makeFile("shop1.jpg");
    const shopImg2 = makeFile("shop2.jpg");
    const proofImg = makeFile("proof.jpg");

    const result = await createShopRegisterRequest(client, {
      shopName: "  라이저버브  ",
      address: "  서울 마포구 월드컵로11길 44 1층  ",
      instagram: "   ",
      ownerName: "  홍길동  ",
      contact: " 010-1234-5678 ",
      privacyAgreed: true,
      images: [shopImg1, shopImg2],
      ownershipProofImage: proofImg,
      genreIds: [1, 5, 1, -3],
    });

    expect(result).toEqual({
      ok: true,
      data: { requestId: 42 },
      message: "매장 등록 요청이 접수되었습니다.",
    });

    expect(capturedFormData).not.toBeNull();
    expect(capturedFormData!.get("shopName")).toBe("라이저버브");
    expect(capturedFormData!.get("address")).toBe("서울 마포구 월드컵로11길 44 1층");
    expect(capturedFormData!.get("instagram")).toBeNull();
    expect(capturedFormData!.get("ownerName")).toBe("홍길동");
    expect(capturedFormData!.get("contact")).toBe("010-1234-5678");
    expect(capturedFormData!.get("privacyAgreed")).toBe("true");
    expect(capturedFormData!.getAll("images")).toHaveLength(2);
    expect(capturedFormData!.get("ownershipProofImage")).toBeInstanceOf(File);
    expect(capturedFormData!.getAll("genreIds")).toEqual(["1", "5"]);

    const withoutProofFd = buildCreateShopRegisterRequestFormData({
      shopName: "라이저버브",
      address: "서울 마포구",
      instagram: "@riseabove_kr",
      ownerName: "홍길동",
      contact: "010-1234-5678",
      privacyAgreed: true,
      images: [shopImg1],
      ownershipProofImage: null,
    });
    expect(withoutProofFd.get("instagram")).toBe("@riseabove_kr");
    expect(withoutProofFd.get("ownershipProofImage")).toBeNull();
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
      shopName: "라이저버브",
      address: "서울 마포구",
      ownerName: "홍길동",
      contact: "010-1234-5678",
      privacyAgreed: true,
      images: [makeFile("shop1.jpg")],
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.authExpired).toBe(true);
    }
  });
});
