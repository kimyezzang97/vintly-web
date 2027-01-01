import { describe, expect, it, vi } from "vitest";
import { createApiClient } from "@/lib/api/client";
import {
  buildCreateInquiryFormData,
  createInquiry,
  fetchMyInquiries,
  validateInquiryPayload,
} from "@/lib/inquiry/inquiryService";

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function makeFile(name: string, type = "image/jpeg", bytes = 1024): File {
  return new File([new Uint8Array(bytes)], name, { type });
}

describe("validateInquiryPayload", () => {
  it("passes with valid fields and 0~3 optional images", () => {
    expect(
      validateInquiryPayload({
        category: "FEATURE_REQUEST",
        title: "장르 필터 추가 요청",
        content: "원하는 장르만 필터링해서 보고 싶습니다.",
        images: [],
      }),
    ).toEqual({});

    expect(
      validateInquiryPayload({
        category: "BUG_REPORT",
        title: "지도 오류",
        content: "캡처 첨부합니다.",
        images: [
          makeFile("1.jpg"),
          makeFile("2.png", "image/png"),
          makeFile("3.webp", "image/webp"),
        ],
      }),
    ).toEqual({});
  });

  it("rejects empty title/content, over-limit images, and invalid file types", () => {
    const emptyErrors = validateInquiryPayload({
      category: "GENERAL",
      title: "   ",
      content: "",
      images: [makeFile("doc.pdf", "application/pdf")],
    });
    expect(emptyErrors.title).toBeDefined();
    expect(emptyErrors.content).toBeDefined();
    expect(emptyErrors.images).toBeDefined();

    const overLimit = validateInquiryPayload({
      category: "GENERAL",
      title: "제목",
      content: "내용",
      images: [
        makeFile("1.jpg"),
        makeFile("2.jpg"),
        makeFile("3.jpg"),
        makeFile("4.jpg"),
      ],
    });
    expect(overLimit.images).toContain("최대 3장");
  });
});

describe("inquiry API calls", () => {
  it("builds FormData and posts inquiry with optional images", async () => {
    let captured: FormData | null = null;
    const fetchImpl = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      expect(String(input)).toBe("/api/v1/inquiries");
      expect(init?.method).toBe("POST");
      captured = init?.body as FormData;
      return jsonResponse({
        success: true,
        code: 200,
        msg: "문의가 정상적으로 접수되었습니다.",
        data: { inquiryId: 77 },
      });
    }) as unknown as typeof fetch;

    const client = createApiClient({
      fetchImpl,
      getAccessToken: () => "tok",
      setAccessToken: () => {},
    });

    const result = await createInquiry(client, {
      category: "SHOP_INFO",
      title: "  주소 수정 제보  ",
      content: "  매장이 이전했습니다.  ",
      images: [makeFile("a.jpg"), makeFile("b.png", "image/png")],
    });

    expect(result).toEqual({
      ok: true,
      data: { inquiryId: 77 },
      message: "문의가 정상적으로 접수되었습니다.",
    });
    expect(captured!.get("category")).toBe("SHOP_INFO");
    expect(captured!.get("title")).toBe("주소 수정 제보");
    expect(captured!.get("content")).toBe("매장이 이전했습니다.");
    expect(captured!.getAll("images")).toHaveLength(2);

    const textOnlyFd = buildCreateInquiryFormData({
      category: "OTHER",
      title: "기타",
      content: "문의합니다",
      images: [],
    });
    expect(textOnlyFd.getAll("images")).toHaveLength(0);
  });

  it("fetches my inquiries with normalized adminReply and images", async () => {
    const fetchImpl = vi.fn(async (input: RequestInfo | URL) => {
      expect(String(input)).toBe("/api/v1/inquiries/me");
      return jsonResponse({
        success: true,
        code: 200,
        msg: "",
        data: [
          {
            inquiryId: 77,
            category: "FEATURE_REQUEST",
            title: "다크모드 요청",
            content: "지원 부탁드려요",
            status: "ANSWERED",
            adminReply: "검토 후 반영하겠습니다.",
            answeredAt: "2027-01-01T16:00:00",
            createdAt: "2027-01-01T15:00:00",
            images: [
              {
                inquiryImgId: 1,
                imgPath: "https://vintly.co.kr/images/inquiry/1.jpg",
                sortOrder: 0,
              },
            ],
          },
          {
            inquiryId: 76,
            category: "GENERAL",
            title: "일반 문의",
            content: "질문 있습니다",
            status: "PENDING",
            adminReply: "   ",
            answeredAt: null,
            createdAt: "2027-01-01T14:00:00",
            images: [],
          },
        ],
      });
    }) as unknown as typeof fetch;

    const client = createApiClient({
      fetchImpl,
      getAccessToken: () => "tok",
      setAccessToken: () => {},
    });

    const res = await fetchMyInquiries(client);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data).toHaveLength(2);
      expect(res.data[0].adminReply).toBe("검토 후 반영하겠습니다.");
      expect(res.data[0].images).toHaveLength(1);
      expect(res.data[1].adminReply).toBeNull();
    }
  });
});
