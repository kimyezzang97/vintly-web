import {
  extractErrorMessage,
  isAuthExpired,
  type createApiClient,
} from "@/lib/api/client";
import type { ServiceResult } from "@/lib/vintage/vintageService";

type ApiClient = ReturnType<typeof createApiClient>;

export interface UserSummary {
  memberId: number;
  nickname: string;
  profileImgPath: string | null;
  bio: string | null;
  following: boolean;
}

export interface FollowStatus {
  following: boolean;
  followerCount: number;
  followingCount: number;
}

export interface UserProfile {
  memberId: number;
  nickname: string;
  profileImgPath: string | null;
  bio: string | null;
  feedCount: number;
  followerCount: number;
  followingCount: number;
  following: boolean;
  followedBy: boolean;
  me: boolean;
  blocked: boolean;
}

function normalizeUserSummary(raw: UserSummary): UserSummary {
  return {
    memberId: Number(raw.memberId),
    nickname: raw.nickname ?? "",
    profileImgPath:
      typeof raw.profileImgPath === "string" && raw.profileImgPath.trim()
        ? raw.profileImgPath.trim()
        : null,
    bio: typeof raw.bio === "string" && raw.bio.trim() ? raw.bio.trim() : null,
    following: Boolean(raw.following),
  };
}

function normalizeUserProfile(raw: UserProfile): UserProfile {
  return {
    memberId: Number(raw.memberId),
    nickname: raw.nickname ?? "",
    profileImgPath:
      typeof raw.profileImgPath === "string" && raw.profileImgPath.trim()
        ? raw.profileImgPath.trim()
        : null,
    bio: typeof raw.bio === "string" && raw.bio.trim() ? raw.bio.trim() : null,
    feedCount: Number(raw.feedCount ?? 0),
    followerCount: Number(raw.followerCount ?? 0),
    followingCount: Number(raw.followingCount ?? 0),
    following: Boolean(raw.following),
    followedBy: Boolean(raw.followedBy),
    me: Boolean(raw.me),
    blocked: Boolean(raw.blocked),
  };
}

export async function searchUsersByNickname(
  client: ApiClient,
  keyword: string,
): Promise<ServiceResult<UserSummary[]>> {
  const trimmed = keyword.trim();
  if (!trimmed) {
    return { ok: true, data: [] };
  }
  try {
    const res = await client.get<UserSummary[]>(
      `/api/v1/users/search?keyword=${encodeURIComponent(trimmed)}`,
    );
    if (res.ok && Array.isArray(res.envelope?.data)) {
      return { ok: true, data: res.envelope.data.map(normalizeUserSummary) };
    }
    return {
      ok: false,
      message: extractErrorMessage(res, "유저 검색에 실패했습니다."),
      authExpired: isAuthExpired(res),
    };
  } catch {
    return { ok: false, message: "네트워크 오류로 유저 검색에 실패했습니다." };
  }
}

export async function fetchUserProfile(
  client: ApiClient,
  memberId: number,
): Promise<ServiceResult<UserProfile>> {
  try {
    const res = await client.get<UserProfile>(`/api/v1/users/${memberId}`);
    if (res.ok && res.envelope?.data) {
      return { ok: true, data: normalizeUserProfile(res.envelope.data) };
    }
    return {
      ok: false,
      message: extractErrorMessage(res, "프로필을 불러오지 못했습니다."),
      authExpired: isAuthExpired(res),
    };
  } catch {
    return {
      ok: false,
      message: "네트워크 오류로 프로필을 불러오지 못했습니다.",
    };
  }
}

export async function fetchUserFollowers(
  client: ApiClient,
  memberId: number,
): Promise<ServiceResult<UserSummary[]>> {
  try {
    const res = await client.get<UserSummary[]>(
      `/api/v1/users/${memberId}/followers`,
    );
    if (res.ok && Array.isArray(res.envelope?.data)) {
      return { ok: true, data: res.envelope.data.map(normalizeUserSummary) };
    }
    return {
      ok: false,
      message: extractErrorMessage(res, "팔로워 목록을 불러오지 못했습니다."),
      authExpired: isAuthExpired(res),
    };
  } catch {
    return {
      ok: false,
      message: "네트워크 오류로 팔로워 목록을 불러오지 못했습니다.",
    };
  }
}

export async function fetchUserFollowing(
  client: ApiClient,
  memberId: number,
): Promise<ServiceResult<UserSummary[]>> {
  try {
    const res = await client.get<UserSummary[]>(
      `/api/v1/users/${memberId}/following`,
    );
    if (res.ok && Array.isArray(res.envelope?.data)) {
      return { ok: true, data: res.envelope.data.map(normalizeUserSummary) };
    }
    return {
      ok: false,
      message: extractErrorMessage(res, "팔로잉 목록을 불러오지 못했습니다."),
      authExpired: isAuthExpired(res),
    };
  } catch {
    return {
      ok: false,
      message: "네트워크 오류로 팔로잉 목록을 불러오지 못했습니다.",
    };
  }
}

export async function toggleUserFollow(
  client: ApiClient,
  memberId: number,
  currentlyFollowing: boolean,
): Promise<ServiceResult<FollowStatus>> {
  try {
    const res = currentlyFollowing
      ? await client.delete<FollowStatus>(`/api/v1/users/${memberId}/follow`)
      : await client.post<FollowStatus>(`/api/v1/users/${memberId}/follow`, {});

    if (res.ok && res.envelope?.data) {
      return {
        ok: true,
        data: {
          following: Boolean(res.envelope.data.following),
          followerCount: Number(res.envelope.data.followerCount ?? 0),
          followingCount: Number(res.envelope.data.followingCount ?? 0),
        },
        message: res.envelope.msg || undefined,
      };
    }
    return {
      ok: false,
      message: extractErrorMessage(res, "팔로우 처리에 실패했습니다."),
      authExpired: isAuthExpired(res),
    };
  } catch {
    return {
      ok: false,
      message: "네트워크 오류로 팔로우 처리에 실패했습니다.",
    };
  }
}
