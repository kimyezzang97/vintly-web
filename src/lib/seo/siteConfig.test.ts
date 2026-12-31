import { describe, expect, it, vi } from "vitest";
import {
  buildBoardMetadata,
  buildShopJsonLd,
  buildShopMetadata,
  buildSiteJsonLd,
  fetchPublicSitemapData,
  normalizeOrigin,
  truncateDescription,
} from "@/lib/seo/siteConfig";

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("SEO siteConfig helpers", () => {
  it("normalizes origins safely with fallback", () => {
    expect(normalizeOrigin("https://vintly.co.kr/")).toBe("https://vintly.co.kr");
    expect(normalizeOrigin("https://kimyezzang.synology.me/path")).toBe(
      "https://kimyezzang.synology.me",
    );
    expect(normalizeOrigin("javascript:alert(1)")).toBe("https://vintly.co.kr");
    expect(normalizeOrigin("")).toBe("https://vintly.co.kr");
  });

  it("truncates and collapses whitespace for meta descriptions", () => {
    expect(truncateDescription("  hello   world  ", 20)).toBe("hello world");
    expect(truncateDescription("가나다라마바사아자차카", 6)).toBe("가나다라마…");
  });

  it("builds dynamic shop and board Open Graph metadata", () => {
    const shopMeta = buildShopMetadata(7, {
      vintageId: 7,
      name: "연남 빈티지",
      state: "서울특별시",
      district: "마포구",
      detailAddr: "연남동 12-3",
      lat: 37.56,
      lon: 126.92,
      imgList: [{ vintageImgId: 1, imgPath: "https://vintly.co.kr/images/vintage/1.jpg" }],
      likeCount: 5,
      liked: false,
      comments: [],
    });
    expect(shopMeta.title).toBe("연남 빈티지 (서울특별시 마포구)");
    expect(shopMeta.alternates?.canonical).toBe("/shops/7");
    expect(shopMeta.openGraph?.images).toEqual([
      { url: "https://vintly.co.kr/images/vintage/1.jpg", alt: "연남 빈티지" },
    ]);

    const boardMeta = buildBoardMetadata(12, {
      boardId: 12,
      memberId: 1,
      authorNickname: "빈티지러버",
      title: "성수동 빈티지 투어 후기",
      content: "주말에 다녀온 매장들 정리했습니다.",
      viewCount: 10,
      likeCount: 2,
      liked: false,
      imgList: [{ boardImgId: 2, imgPath: "https://vintly.co.kr/images/board/2.jpg", sortOrder: 1 }],
      comments: [],
      createdAt: "2026-12-27T10:00:00",
      updatedAt: "2026-12-27T10:00:00",
    });
    expect(boardMeta.title).toBe("성수동 빈티지 투어 후기");
    expect(boardMeta.alternates?.canonical).toBe("/boards/12");
    expect(boardMeta.description).toContain("주말에 다녀온 매장들");
  });

  it("builds ClothingStore JSON-LD with address, geo coordinates, and optional Instagram sameAs", () => {
    const jsonLd = buildShopJsonLd(7, {
      vintageId: 7,
      name: "연남 빈티지",
      state: "서울특별시",
      district: "마포구",
      detailAddr: "연남동 12-3",
      lat: 37.56,
      lon: 126.92,
      instagram: "@yeonnam_vintage",
      imgList: [{ vintageImgId: 1, imgPath: "https://vintly.co.kr/images/vintage/1.jpg" }],
      likeCount: 5,
      liked: false,
      comments: [],
    });
    expect(jsonLd["@type"]).toBe("ClothingStore");
    expect(jsonLd.name).toBe("연남 빈티지");
    expect(jsonLd.sameAs).toEqual(["https://www.instagram.com/yeonnam_vintage/"]);
    expect(jsonLd.geo).toEqual({
      "@type": "GeoCoordinates",
      latitude: 37.56,
      longitude: 126.92,
    });

    const jsonLdWithoutInsta = buildShopJsonLd(8, {
      vintageId: 8,
      name: "성수 아카이브",
      state: "서울특별시",
      district: "성동구",
      detailAddr: "성수동2가 55",
      lat: 37.54,
      lon: 127.05,
      instagram: null,
      imgList: [],
      likeCount: 0,
      liked: false,
      comments: [],
    });
    expect(jsonLdWithoutInsta.sameAs).toBeUndefined();
  });

  it("builds WebSite and Organization JSON-LD prioritizing Korean brand name", () => {
    const jsonLd = buildSiteJsonLd("https://vintly.co.kr");
    const graph = jsonLd["@graph"] as Array<Record<string, unknown>>;
    expect(graph).toHaveLength(2);
    expect(graph[0]["@type"]).toBe("WebSite");
    expect(graph[0].name).toBe("빈틀리");
    expect(graph[0].alternateName).toContain("Vintly");
    expect(graph[1]["@type"]).toBe("Organization");
    expect(graph[1].name).toBe("빈틀리");
    expect(graph[1].logo).toBe("https://vintly.co.kr/icon.png");
  });

  it("returns empty arrays gracefully when sitemap backend fails", async () => {
    const fetchImpl = vi.fn(async () => jsonResponse({}, 500)) as unknown as typeof fetch;
    const data = await fetchPublicSitemapData(fetchImpl);
    expect(data).toEqual({ shops: [], boards: [] });
  });
});
