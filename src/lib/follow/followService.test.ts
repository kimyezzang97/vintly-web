import { describe, expect, it, vi } from "vitest";
import { createApiClient } from "@/lib/api/client";
import {
  fetchUserFollowers,
  fetchUserProfile,
  searchUsersByNickname,
  toggleUserFollow,
} from "@/lib/follow/followService";

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("followService", () => {
  it("searches users by nickname, fetches profile/followers, and toggles follow", async () => {
    const fetchImpl = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      if (url === `/api/v1/users/search?keyword=${encodeURIComponent("빈티지")}`) {
        return jsonResponse({
          success: true,
          code: 200,
          msg: "",
          data: [
            {
              memberId: 2,
              nickname: "빈티지러버",
              profileImgPath: null,
              bio: "  아메카지  ",
              following: false,
            },
          ],
        });
      }
      if (url === "/api/v1/users/2" && method === "GET") {
        return jsonResponse({
          success: true,
          code: 200,
          msg: "",
          data: {
            memberId: 2,
            nickname: "빈티지러버",
            profileImgPath: null,
            bio: "아메카지",
            feedCount: 4,
            followerCount: 10,
            followingCount: 3,
            following: false,
            followedBy: true,
            me: false,
            blocked: false,
          },
        });
      }
      if (url === "/api/v1/users/2/followers") {
        return jsonResponse({
          success: true,
          code: 200,
          msg: "",
          data: [],
        });
      }
      if (url === "/api/v1/users/2/follow" && method === "POST") {
        return jsonResponse({
          success: true,
          code: 200,
          msg: "팔로우했습니다.",
          data: { following: true, followerCount: 11, followingCount: 3 },
        });
      }
      if (url === "/api/v1/users/2/follow" && method === "DELETE") {
        return jsonResponse({
          success: true,
          code: 200,
          msg: "팔로우를 취소했습니다.",
          data: { following: false, followerCount: 10, followingCount: 3 },
        });
      }
      throw new Error(`unexpected ${method} ${url}`);
    }) as unknown as typeof fetch;

    const client = createApiClient({
      fetchImpl,
      getAccessToken: () => "tok",
      setAccessToken: () => {},
    });

    const empty = await searchUsersByNickname(client, "   ");
    expect(empty).toEqual({ ok: true, data: [] });

    const searched = await searchUsersByNickname(client, "빈티지");
    expect(searched.ok && searched.data[0].bio).toBe("아메카지");

    const profile = await fetchUserProfile(client, 2);
    expect(profile.ok && profile.data.followedBy).toBe(true);

    const followers = await fetchUserFollowers(client, 2);
    expect(followers.ok && followers.data).toEqual([]);

    const followed = await toggleUserFollow(client, 2, false);
    expect(followed.ok && followed.data.followerCount).toBe(11);

    const unfollowed = await toggleUserFollow(client, 2, true);
    expect(unfollowed.ok && unfollowed.data.following).toBe(false);
  });
});
