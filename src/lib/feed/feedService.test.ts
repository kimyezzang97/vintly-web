import { describe, expect, it, vi } from "vitest";
import { createApiClient } from "@/lib/api/client";
import {
  buildCreateFeedFormData,
  createFeed,
  fetchExploreFeeds,
  fetchFollowingFeeds,
  groupFeedComments,
  toggleFeedLike,
  validateCreateFeedPayload,
  type FeedComment,
} from "@/lib/feed/feedService";

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function makeFile(name: string, type = "image/jpeg", bytes = 1024): File {
  return new File([new Uint8Array(bytes)], name, { type });
}

describe("validateCreateFeedPayload", () => {
  it("validates required content/photos and optional max-3 genres", () => {
    expect(
      validateCreateFeedPayload({
        content: "오늘의 아메카지 코디",
        images: [makeFile("fit.jpg")],
        vintageId: 10,
        genreIds: [1, 2, 3],
      }),
    ).toEqual({});

    const bad = validateCreateFeedPayload({
      content: "   ",
      images: [],
      genreIds: [1, 2, 3, 4],
    });
    expect(bad.content).toBeDefined();
    expect(bad.images).toBeDefined();
    expect(bad.genreIds).toContain("최대 3개");

    const sixImages = Array.from({ length: 6 }, (_, i) => makeFile(`f${i}.jpg`));
    expect(
      validateCreateFeedPayload({ content: "사진 초과", images: sixImages }).images,
    ).toContain("최대 5장");
  });
});

describe("feed API and comment grouping", () => {
  it("builds FormData with optional vintageId and deduplicated genreIds", async () => {
    let captured: FormData | null = null;
    const fetchImpl = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      expect(String(input)).toBe("/api/v1/feeds");
      expect(init?.method).toBe("POST");
      captured = init?.body as FormData;
      return jsonResponse({
        success: true,
        code: 200,
        msg: "피드가 등록되었습니다.",
        data: { feedId: 91 },
      });
    }) as unknown as typeof fetch;

    const client = createApiClient({
      fetchImpl,
      getAccessToken: () => "tok",
      setAccessToken: () => {},
    });

    const res = await createFeed(client, {
      content: "  성수동 득템  ",
      images: [makeFile("a.jpg"), makeFile("b.png", "image/png")],
      vintageId: 12,
      genreIds: [1, 5, 1],
    });
    expect(res).toEqual({
      ok: true,
      data: { feedId: 91 },
      message: "피드가 등록되었습니다.",
    });
    expect(captured!.get("content")).toBe("성수동 득템");
    expect(captured!.get("vintageId")).toBe("12");
    expect(captured!.getAll("genreIds")).toEqual(["1", "5"]);
    expect(captured!.getAll("images")).toHaveLength(2);

    const noShopFd = buildCreateFeedFormData({
      content: "매장 미선택",
      images: [makeFile("a.jpg")],
    });
    expect(noShopFd.get("vintageId")).toBeNull();
  });

  it("fetches explore/following feeds and toggles likes", async () => {
    const fetchImpl = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      if (url === "/api/v1/feeds?size=12&genreId=2") {
        return jsonResponse({
          success: true,
          code: 200,
          msg: "",
          data: { items: [], hasNext: false, nextLastId: null },
        });
      }
      if (url === "/api/v1/feeds/following?lastId=50&size=12") {
        return jsonResponse({
          success: true,
          code: 200,
          msg: "",
          data: { items: [], hasNext: false, nextLastId: null },
        });
      }
      if (url === "/api/v1/feeds/10/likes" && method === "POST") {
        return jsonResponse({
          success: true,
          code: 200,
          msg: "",
          data: { liked: true, likeCount: 5 },
        });
      }
      throw new Error(`unexpected ${method} ${url}`);
    }) as unknown as typeof fetch;

    const client = createApiClient({
      fetchImpl,
      getAccessToken: () => "tok",
      setAccessToken: () => {},
    });

    expect((await fetchExploreFeeds(client, { size: 12, genreId: 2 })).ok).toBe(true);
    expect((await fetchFollowingFeeds(client, { lastId: 50, size: 12 })).ok).toBe(true);
    expect(await toggleFeedLike(client, 10, false)).toEqual({
      ok: true,
      data: { liked: true, likeCount: 5 },
    });
  });

  it("groups feed comments into roots and replies", () => {
    const comments: FeedComment[] = [
      {
        commentId: 1,
        parentCommentId: 0,
        memberId: 7,
        nickname: "A",
        profileImgPath: null,
        content: "루트",
        createdAt: "2027-01-02T01:00:00",
        edited: false,
      },
      {
        commentId: 2,
        parentCommentId: 1,
        memberId: 8,
        nickname: "B",
        profileImgPath: null,
        content: "답글",
        createdAt: "2027-01-02T01:05:00",
        edited: false,
      },
    ];
    const grouped = groupFeedComments(comments);
    expect(grouped).toHaveLength(1);
    expect(grouped[0].replies.map((r) => r.commentId)).toEqual([2]);
  });
});
