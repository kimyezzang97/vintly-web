import { describe, expect, it, vi } from "vitest";
import { createApiClient } from "@/lib/api/client";
import {
  buildCurrentLocationMarkerHtml,
  buildShopMarkerHtml,
  escapeHtml,
  getGeolocationErrorMessage,
} from "@/lib/map/naverMaps";
import { blockMember, createReport } from "@/lib/moderation/moderationService";
import {
  buildNaverMapSearchUrl,
  createVintageComment,
  deleteVintageComment,
  extractRegionOptions,
  fetchGenreList,
  fetchMyLikedVintageIds,
  fetchVintageDetail,
  filterShopsByGenres,
  filterShopsByLiked,
  filterShopsByQuery,
  formatFullAddress,
  groupComments,
  resolveInstagramLink,
  searchVintagesByLocation,
  toggleVintageLike,
  updateVintageComment,
} from "@/lib/vintage/vintageService";
import type { VintageShopComment, VintageShopSummary } from "@/lib/vintage/types";

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const SAMPLE_SHOPS: VintageShopSummary[] = [
  {
    vintageId: 1,
    name: "연남 빈티지",
    state: "서울특별시",
    district: "마포구",
    detailAddr: "연남동 12-3",
    lat: 37.56,
    lon: 126.92,
    thumbnailPath: "https://vintly.co.kr/images/vintage/1.jpg",
    genres: [
      { genreId: 1, name: "아메카지", sortOrder: 1 },
      { genreId: 2, name: "워크웨어", sortOrder: 2 },
    ],
  },
  {
    vintageId: 2,
    name: "성수 아카이브",
    state: "서울특별시",
    district: "성동구",
    detailAddr: "성수동2가 55",
    lat: 37.54,
    lon: 127.05,
    thumbnailPath: null,
    genres: [{ genreId: 6, name: "디자이너", sortOrder: 6 }],
  },
  {
    vintageId: 3,
    name: "광안 레트로",
    state: "부산광역시",
    district: "수영구",
    detailAddr: "",
    lat: 35.15,
    lon: 129.11,
    thumbnailPath: null,
    genres: [],
  },
];

describe("vintage pure helpers", () => {
  it("formats full address skipping blank parts", () => {
    expect(formatFullAddress(SAMPLE_SHOPS[0])).toBe(
      "서울특별시 마포구 연남동 12-3",
    );
    expect(formatFullAddress(SAMPLE_SHOPS[2])).toBe("부산광역시 수영구");
  });

  it("builds Naver Map search URL using region and shop name without detailAddr", () => {
    expect(buildNaverMapSearchUrl(SAMPLE_SHOPS[0])).toBe(
      `https://map.naver.com/p/search/${encodeURIComponent("서울특별시 마포구 연남 빈티지")}`,
    );
    expect(
      buildNaverMapSearchUrl({
        name: "세종 빈티지",
        state: "세종특별자치시",
        district: "세종특별자치시",
        detailAddr: "한누리대로 100 2층",
      }),
    ).toBe(
      `https://map.naver.com/p/search/${encodeURIComponent("세종특별자치시 세종 빈티지")}`,
    );
    expect(
      buildNaverMapSearchUrl({
        name: "  ",
        state: "서울특별시",
        district: "마포구",
        detailAddr: "연남동 12-3",
      }),
    ).toBe(
      `https://map.naver.com/p/search/${encodeURIComponent("서울특별시 마포구 연남동 12-3")}`,
    );
  });

  it("resolves Instagram handles and URLs safely and returns null when empty or invalid", () => {
    expect(resolveInstagramLink("@yeonnam_vintage")).toEqual({
      url: "https://www.instagram.com/yeonnam_vintage/",
      handle: "yeonnam_vintage",
      label: "@yeonnam_vintage",
    });
    expect(resolveInstagramLink("seongsu.archive_26")).toEqual({
      url: "https://www.instagram.com/seongsu.archive_26/",
      handle: "seongsu.archive_26",
      label: "@seongsu.archive_26",
    });
    expect(
      resolveInstagramLink("http://instagram.com/yeonnam_vintage?igsh=abc123"),
    ).toEqual({
      url: "https://www.instagram.com/yeonnam_vintage/",
      handle: "yeonnam_vintage",
      label: "@yeonnam_vintage",
    });
    expect(resolveInstagramLink("www.instagram.com/@yeonnam_vintage/")).toEqual({
      url: "https://www.instagram.com/yeonnam_vintage/",
      handle: "yeonnam_vintage",
      label: "@yeonnam_vintage",
    });
    expect(resolveInstagramLink("m.instagram.com/yeonnam_vintage/reels/")).toEqual({
      url: "https://www.instagram.com/yeonnam_vintage/",
      handle: "yeonnam_vintage",
      label: "@yeonnam_vintage",
    });
    expect(resolveInstagramLink("https://www.instagram.com/p/C12345/")).toEqual({
      url: "https://www.instagram.com/p/C12345/",
      handle: null,
      label: "인스타그램",
    });

    for (const emptyOrInvalid of [
      null,
      undefined,
      "",
      "   ",
      "@",
      "-",
      "없음",
      "..",
      "instagram.com",
      "https://www.instagram.com/",
      "https://www.instagram.com/explore/",
      "https://evil.com/yeonnam_vintage",
      "javascript:alert(1)",
    ]) {
      expect(resolveInstagramLink(emptyOrInvalid)).toBeNull();
    }
  });

  it("extracts sorted unique region options", () => {
    const regions = extractRegionOptions(SAMPLE_SHOPS);
    expect(regions.states).toEqual(["부산광역시", "서울특별시"]);
    expect(regions.districtsByState["서울특별시"]).toEqual(["마포구", "성동구"]);
    expect(regions.districtsByState["부산광역시"]).toEqual(["수영구"]);
  });

  it("filters shops by name or address query", () => {
    expect(filterShopsByQuery(SAMPLE_SHOPS, "성수")).toHaveLength(1);
    expect(filterShopsByQuery(SAMPLE_SHOPS, "마포구")).toHaveLength(1);
    expect(filterShopsByQuery(SAMPLE_SHOPS, "")).toHaveLength(3);
  });

  it("filters shops by liked IDs when likedOnly is enabled", () => {
    const likedIds = new Set([1, 3]);
    expect(filterShopsByLiked(SAMPLE_SHOPS, likedIds, false)).toHaveLength(3);
    expect(
      filterShopsByLiked(SAMPLE_SHOPS, likedIds, true).map((s) => s.vintageId),
    ).toEqual([1, 3]);
    expect(filterShopsByLiked(SAMPLE_SHOPS, new Set(), true)).toEqual([]);
  });

  it("filters shops by selected genre IDs (OR matching across selected genres)", () => {
    expect(filterShopsByGenres(SAMPLE_SHOPS, new Set())).toHaveLength(3);
    expect(
      filterShopsByGenres(SAMPLE_SHOPS, new Set([1])).map((s) => s.vintageId),
    ).toEqual([1]);
    expect(
      filterShopsByGenres(SAMPLE_SHOPS, new Set([2, 6])).map((s) => s.vintageId),
    ).toEqual([1, 2]);
    expect(filterShopsByGenres(SAMPLE_SHOPS, new Set([99]))).toEqual([]);
  });

  it("groups flat comments into roots and replies, preserving orphan replies", () => {
    const flat: VintageShopComment[] = [
      {
        commentId: 10,
        parentCommentId: 0,
        memberId: 1,
        nickname: "A",
        content: "루트1",
        createdAt: "2026-12-27T10:00:00",
        edited: false,
      },
      {
        commentId: 11,
        parentCommentId: 10,
        memberId: 2,
        nickname: "B",
        content: "대댓글1",
        createdAt: "2026-12-27T10:05:00",
        edited: false,
      },
      {
        commentId: 20,
        parentCommentId: 999,
        memberId: 3,
        nickname: "C",
        content: "부모 없는 대댓글",
        createdAt: "2026-12-27T10:10:00",
        edited: true,
      },
    ];

    const groups = groupComments(flat);
    expect(groups).toHaveLength(2);
    expect(groups[0].root.commentId).toBe(10);
    expect(groups[0].replies.map((r) => r.commentId)).toEqual([11]);
    expect(groups[1].root.commentId).toBe(20);
  });
});

describe("buildShopMarkerHtml", () => {
  it("escapes HTML in shop names and reflects selected style", () => {
    expect(escapeHtml('<script>"&\'</script>')).toBe(
      "&lt;script&gt;&quot;&amp;&#39;&lt;/script&gt;",
    );

    const html = buildShopMarkerHtml(
      { name: "<b>테스트샵</b>", thumbnailPath: "https://example.com/a.jpg" },
      true,
    );
    expect(html).toContain("&lt;b&gt;테스트샵&lt;/b&gt;");
    expect(html).not.toContain("<b>테스트샵</b>");
    expect(html).toContain("#6D462B");
  });

  it("renders current location marker HTML and maps geolocation error codes", () => {
    const markerHtml = buildCurrentLocationMarkerHtml();
    expect(markerHtml).toContain("#2563EB");
    expect(markerHtml).toContain("pointer-events:none");

    expect(getGeolocationErrorMessage(1)).toContain("권한");
    expect(getGeolocationErrorMessage(2)).toContain("가져올 수 없습니다");
    expect(getGeolocationErrorMessage(3)).toContain("초과");
    expect(getGeolocationErrorMessage(undefined)).toContain("확인하지 못했습니다");
  });
});

describe("vintage & moderation API calls", () => {
  it("uses /search when state/district provided and /vintages when empty", async () => {
    const fetchImpl = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url === "/api/v1/vintages") {
        return jsonResponse({ success: true, code: 200, msg: "", data: SAMPLE_SHOPS });
      }
      if (
        url ===
        `/api/v1/vintages/search?state=${encodeURIComponent("서울특별시")}&district=${encodeURIComponent("마포구")}`
      ) {
        return jsonResponse({
          success: true,
          code: 200,
          msg: "",
          data: [SAMPLE_SHOPS[0]],
        });
      }
      throw new Error(`unexpected url: ${url}`);
    }) as unknown as typeof fetch;

    const client = createApiClient({
      fetchImpl,
      getAccessToken: () => null,
      setAccessToken: () => {},
    });

    const all = await searchVintagesByLocation(client, {});
    expect(all.ok && all.data).toHaveLength(3);

    const filtered = await searchVintagesByLocation(client, {
      state: "서울특별시",
      district: "마포구",
    });
    expect(filtered.ok && filtered.data).toHaveLength(1);
  });

  it("toggles likes, manages comments, and submits reports/blocks", async () => {
    const fetchImpl = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? "GET";

      if (url === "/api/v1/vintages/1/likes" && method === "POST") {
        return jsonResponse({
          success: true,
          code: 200,
          msg: "",
          data: { liked: true, likeCount: 4 },
        });
      }
      if (url === "/api/v1/vintages/likes/me" && method === "GET") {
        return jsonResponse({
          success: true,
          code: 200,
          msg: "",
          data: [3, 1],
        });
      }
      if (url === "/api/v1/vintages/1/likes" && method === "DELETE") {
        return jsonResponse({
          success: true,
          code: 200,
          msg: "",
          data: { liked: false, likeCount: 3 },
        });
      }
      if (url === "/api/v1/vintages/1/comments" && method === "POST") {
        return jsonResponse({
          success: true,
          code: 200,
          msg: "",
          data: { commentId: 55, parentCommentId: 0 },
        });
      }
      if (url === "/api/v1/vintages/1/comments/55" && method === "PUT") {
        return jsonResponse({ success: true, code: 200, msg: "댓글이 수정되었습니다.", data: null });
      }
      if (url === "/api/v1/vintages/1/comments/55" && method === "DELETE") {
        return jsonResponse({ success: true, code: 200, msg: "댓글이 삭제되었습니다.", data: null });
      }
      if (url === "/api/v1/reports" && method === "POST") {
        return jsonResponse({ success: true, code: 200, msg: "신고가 접수되었습니다.", data: { reportId: 9 } });
      }
      if (url === "/api/v1/blocks" && method === "POST") {
        return jsonResponse({ success: true, code: 200, msg: "차단했습니다.", data: null });
      }
      throw new Error(`unexpected ${method} ${url}`);
    }) as unknown as typeof fetch;

    const client = createApiClient({
      fetchImpl,
      getAccessToken: () => "tok",
      setAccessToken: () => {},
    });

    const liked = await toggleVintageLike(client, 1, false);
    expect(liked).toEqual({ ok: true, data: { liked: true, likeCount: 4 } });

    const myLikedIds = await fetchMyLikedVintageIds(client);
    expect(myLikedIds).toEqual({ ok: true, data: [3, 1] });

    const unliked = await toggleVintageLike(client, 1, true);
    expect(unliked).toEqual({ ok: true, data: { liked: false, likeCount: 3 } });

    const created = await createVintageComment(client, 1, { comment: "좋아요!" });
    expect(created.ok && created.data.commentId).toBe(55);

    const updated = await updateVintageComment(client, 1, 55, "수정 내용");
    expect(updated.ok).toBe(true);

    const deleted = await deleteVintageComment(client, 1, 55);
    expect(deleted.ok).toBe(true);

    const reported = await createReport(client, {
      targetType: "VINTAGE_COMMENT",
      targetId: 55,
      reason: "SPAM",
      detail: "스팸",
    });
    expect(reported).toEqual({ ok: true, message: "신고가 접수되었습니다." });

    const blocked = await blockMember(client, 7);
    expect(blocked).toEqual({ ok: true, message: "차단했습니다." });
  });

  it("normalizes optional instagram field in vintage detail responses", async () => {
    const fetchImpl = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url === "/api/v1/vintages/1") {
        return jsonResponse({
          success: true,
          code: 200,
          msg: "",
          data: {
            vintageId: 1,
            name: "연남 빈티지",
            state: "서울특별시",
            district: "마포구",
            detailAddr: "연남동 12-3",
            lat: 37.56,
            lon: 126.92,
            instagram: "  @yeonnam_vintage  ",
            imgList: [],
            likeCount: 2,
            liked: false,
            comments: [],
          },
        });
      }
      if (url === "/api/v1/vintages/2") {
        return jsonResponse({
          success: true,
          code: 200,
          msg: "",
          data: {
            vintageId: 2,
            name: "성수 아카이브",
            state: "서울특별시",
            district: "성동구",
            detailAddr: "성수동2가 55",
            lat: 37.54,
            lon: 127.05,
            instagram: "   ",
            imgList: [],
            likeCount: 0,
            liked: false,
            comments: [],
          },
        });
      }
      throw new Error(`unexpected url: ${url}`);
    }) as unknown as typeof fetch;

    const client = createApiClient({
      fetchImpl,
      getAccessToken: () => null,
      setAccessToken: () => {},
    });

    const withInsta = await fetchVintageDetail(client, 1);
    expect(withInsta.ok && withInsta.data.instagram).toBe("@yeonnam_vintage");

    const withoutInsta = await fetchVintageDetail(client, 2);
    expect(withoutInsta.ok && withoutInsta.data.instagram).toBeNull();
    expect(withoutInsta.ok && withoutInsta.data.genres).toEqual([]);
  });

  it("fetches and normalizes genre list from /api/v1/genres", async () => {
    const fetchImpl = vi.fn(async (input: RequestInfo | URL) => {
      expect(String(input)).toBe("/api/v1/genres");
      return jsonResponse({
        success: true,
        code: 200,
        msg: "",
        data: [
          { genreId: 1, name: " 아메카지 ", sortOrder: 1 },
          { genreId: 5, name: "스트리트", sortOrder: 5 },
          { genreId: 0, name: "무효", sortOrder: 99 },
        ],
      });
    }) as unknown as typeof fetch;

    const client = createApiClient({
      fetchImpl,
      getAccessToken: () => null,
      setAccessToken: () => {},
    });

    const result = await fetchGenreList(client);
    expect(result).toEqual({
      ok: true,
      data: [
        { genreId: 1, name: "아메카지", sortOrder: 1 },
        { genreId: 5, name: "스트리트", sortOrder: 5 },
      ],
    });
  });
});
