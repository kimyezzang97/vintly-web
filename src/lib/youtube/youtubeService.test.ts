import { describe, expect, it, vi } from "vitest";
import { createApiClient } from "@/lib/api/client";
import {
  extractYoutubeVideoId,
  fetchYoutubeLinks,
  getYoutubeThumbnailUrl,
  isSafeExternalHttpUrl,
} from "@/lib/youtube/youtubeService";

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("youtube URL helpers", () => {
  it("extracts video IDs from standard, short, shorts, and embed URLs", () => {
    expect(extractYoutubeVideoId("https://www.youtube.com/watch?v=dQw4w9WgXcQ")).toBe(
      "dQw4w9WgXcQ",
    );
    expect(extractYoutubeVideoId("https://youtu.be/dQw4w9WgXcQ?t=10")).toBe(
      "dQw4w9WgXcQ",
    );
    expect(extractYoutubeVideoId("https://youtube.com/shorts/AbCdEf12345")).toBe(
      "AbCdEf12345",
    );
    expect(extractYoutubeVideoId("https://www.youtube.com/embed/AbCdEf12345")).toBe(
      "AbCdEf12345",
    );
    expect(extractYoutubeVideoId("https://example.com/video")).toBeNull();
    expect(getYoutubeThumbnailUrl("https://youtu.be/dQw4w9WgXcQ")).toBe(
      "https://img.youtube.com/vi/dQw4w9WgXcQ/hqdefault.jpg",
    );
  });

  it("allows only http/https external URLs", () => {
    expect(isSafeExternalHttpUrl("https://youtube.com/watch?v=abc1234")).toBe(true);
    expect(isSafeExternalHttpUrl("http://example.com")).toBe(true);
    expect(isSafeExternalHttpUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeExternalHttpUrl("not-a-url")).toBe(false);
  });
});

describe("fetchYoutubeLinks", () => {
  it("fetches paginated YouTube recommendations", async () => {
    const fetchImpl = vi.fn(async (input: RequestInfo | URL) => {
      expect(String(input)).toBe("/api/v1/youtube-links?page=0&size=12");
      return jsonResponse({
        success: true,
        code: 200,
        msg: "",
        data: {
          content: [
            {
              youtubeLinkId: 1,
              url: "https://youtu.be/dQw4w9WgXcQ",
              title: "서울 빈티지 투어",
              description: "연남동·성수동 추천",
              isAd: true,
              createdAt: "2026-12-27T10:00:00",
              updatedAt: "2026-12-27T10:00:00",
            },
          ],
          page: 0,
          size: 12,
          totalElements: 1,
          totalPages: 1,
          first: true,
          last: true,
        },
      });
    }) as unknown as typeof fetch;

    const client = createApiClient({
      fetchImpl,
      getAccessToken: () => null,
      setAccessToken: () => {},
    });

    const res = await fetchYoutubeLinks(client, { page: 0, size: 12 });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.content[0].isAd).toBe(true);
      expect(res.data.totalElements).toBe(1);
    }
  });
});
