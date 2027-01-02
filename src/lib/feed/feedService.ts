import {
  extractErrorMessage,
  isAuthExpired,
  type createApiClient,
} from "@/lib/api/client";
import { validateImageFile } from "@/lib/validation/validators";
import type { VintageGenre } from "@/lib/vintage/types";
import type { ServiceResult } from "@/lib/vintage/vintageService";

type ApiClient = ReturnType<typeof createApiClient>;

export const MAX_FEED_CONTENT_LENGTH = 1000;
export const MAX_FEED_IMAGE_COUNT = 5;
export const MAX_FEED_GENRE_COUNT = 3;

export interface FeedImage {
  feedImgId: number;
  imgPath: string;
  sortOrder: number;
}

export interface FeedShopTag {
  vintageId: number;
  name: string;
  state: string;
  district: string;
}

export interface FeedComment {
  commentId: number;
  parentCommentId: number;
  memberId: number;
  nickname: string;
  profileImgPath: string | null;
  content: string;
  createdAt: string;
  edited: boolean;
}

export interface FeedCommentThreadGroup {
  root: FeedComment;
  replies: FeedComment[];
}

export interface FeedSummary {
  feedId: number;
  authorId: number;
  authorNickname: string;
  authorProfileImgPath: string | null;
  authorFollowing: boolean;
  content: string;
  vintage: FeedShopTag | null;
  genres: VintageGenre[];
  images: FeedImage[];
  likeCount: number;
  commentCount: number;
  liked: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface FeedDetail extends FeedSummary {
  comments: FeedComment[];
}

export interface FeedSlice {
  items: FeedSummary[];
  hasNext: boolean;
  nextLastId: number | null;
}

export interface FeedLikeStatus {
  liked: boolean;
  likeCount: number;
}

export interface CreateFeedPayload {
  content: string;
  images: File[];
  vintageId?: number | null;
  genreIds?: number[];
}

export interface FeedFormErrors {
  content?: string;
  images?: string;
  genreIds?: string;
}

function normalizeOptionalString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function normalizeFeedSummary(raw: FeedSummary): FeedSummary {
  return {
    ...raw,
    feedId: Number(raw.feedId),
    authorId: Number(raw.authorId ?? 0),
    authorProfileImgPath: normalizeOptionalString(raw.authorProfileImgPath),
    authorFollowing: Boolean(raw.authorFollowing),
    vintage: raw.vintage
      ? {
          vintageId: Number(raw.vintage.vintageId),
          name: raw.vintage.name ?? "",
          state: raw.vintage.state ?? "",
          district: raw.vintage.district ?? "",
        }
      : null,
    genres: Array.isArray(raw.genres)
      ? raw.genres.map((g) => ({
          genreId: Number(g.genreId),
          name: g.name ?? "",
          sortOrder: Number(g.sortOrder ?? 0),
        }))
      : [],
    images: Array.isArray(raw.images)
      ? raw.images.map((img) => ({
          feedImgId: Number(img.feedImgId),
          imgPath: img.imgPath,
          sortOrder: Number(img.sortOrder ?? 0),
        }))
      : [],
    likeCount: Number(raw.likeCount ?? 0),
    commentCount: Number(raw.commentCount ?? 0),
    liked: Boolean(raw.liked),
  };
}

function normalizeFeedDetail(raw: FeedDetail): FeedDetail {
  const base = normalizeFeedSummary(raw);
  return {
    ...base,
    comments: Array.isArray(raw.comments)
      ? raw.comments.map((c) => ({
          commentId: Number(c.commentId),
          parentCommentId: Number(c.parentCommentId ?? 0),
          memberId: Number(c.memberId ?? 0),
          nickname: c.nickname ?? "",
          profileImgPath: normalizeOptionalString(c.profileImgPath),
          content: c.content ?? "",
          createdAt: c.createdAt ?? "",
          edited: Boolean(c.edited),
        }))
      : [],
  };
}

export function groupFeedComments(
  comments: FeedComment[],
): FeedCommentThreadGroup[] {
  const roots: FeedCommentThreadGroup[] = [];
  const rootMap = new Map<number, FeedCommentThreadGroup>();
  const pendingReplies: FeedComment[] = [];

  for (const comment of comments) {
    if (!comment.parentCommentId || comment.parentCommentId === 0) {
      const group: FeedCommentThreadGroup = { root: comment, replies: [] };
      roots.push(group);
      rootMap.set(comment.commentId, group);
    } else {
      pendingReplies.push(comment);
    }
  }

  for (const reply of pendingReplies) {
    const parentGroup = rootMap.get(reply.parentCommentId);
    if (parentGroup) {
      parentGroup.replies.push(reply);
    } else {
      roots.push({ root: reply, replies: [] });
    }
  }

  return roots;
}

export function validateCreateFeedPayload(
  payload: CreateFeedPayload,
): FeedFormErrors {
  const errors: FeedFormErrors = {};
  const trimmed = payload.content.trim();
  if (!trimmed) {
    errors.content = "피드 내용을 입력해 주세요.";
  } else if (trimmed.length > MAX_FEED_CONTENT_LENGTH) {
    errors.content = `피드 내용은 ${MAX_FEED_CONTENT_LENGTH}자 이하로 입력해 주세요.`;
  }

  if (!payload.images || payload.images.length === 0) {
    errors.images = "피드 사진은 최소 1장 이상 첨부해 주세요.";
  } else if (payload.images.length > MAX_FEED_IMAGE_COUNT) {
    errors.images = `피드 사진은 최대 ${MAX_FEED_IMAGE_COUNT}장까지 첨부할 수 있습니다.`;
  } else {
    for (const file of payload.images) {
      const err = validateImageFile(file);
      if (err) {
        errors.images = `${file.name}: ${err}`;
        break;
      }
    }
  }

  if (Array.isArray(payload.genreIds) && payload.genreIds.length > 0) {
    const unique = new Set(
      payload.genreIds.filter((id) => Number.isInteger(id) && id > 0),
    );
    if (unique.size > MAX_FEED_GENRE_COUNT) {
      errors.genreIds = `장르는 최대 ${MAX_FEED_GENRE_COUNT}개까지 선택할 수 있습니다.`;
    }
  }

  return errors;
}

export function buildCreateFeedFormData(payload: CreateFeedPayload): FormData {
  const fd = new FormData();
  fd.append("content", payload.content.trim());
  for (const file of payload.images) {
    fd.append("images", file);
  }
  if (payload.vintageId && payload.vintageId > 0) {
    fd.append("vintageId", String(payload.vintageId));
  }
  if (Array.isArray(payload.genreIds) && payload.genreIds.length > 0) {
    const seen = new Set<number>();
    for (const id of payload.genreIds) {
      if (Number.isInteger(id) && id > 0 && !seen.has(id)) {
        seen.add(id);
        fd.append("genreIds", String(id));
      }
    }
  }
  return fd;
}

export async function fetchExploreFeeds(
  client: ApiClient,
  params?: { lastId?: number | null; size?: number; genreId?: number | null; vintageId?: number | null },
): Promise<ServiceResult<FeedSlice>> {
  const search = new URLSearchParams();
  if (params?.lastId) search.set("lastId", String(params.lastId));
  if (params?.size) search.set("size", String(params.size));
  if (params?.genreId) search.set("genreId", String(params.genreId));
  if (params?.vintageId) search.set("vintageId", String(params.vintageId));
  const query = search.toString();

  try {
    const res = await client.get<FeedSlice>(
      `/api/v1/feeds${query ? `?${query}` : ""}`,
    );
    if (res.ok && res.envelope?.data) {
      return {
        ok: true,
        data: {
          items: (res.envelope.data.items ?? []).map(normalizeFeedSummary),
          hasNext: Boolean(res.envelope.data.hasNext),
          nextLastId: res.envelope.data.nextLastId
            ? Number(res.envelope.data.nextLastId)
            : null,
        },
      };
    }
    return {
      ok: false,
      message: extractErrorMessage(res, "피드를 불러오지 못했습니다."),
      authExpired: isAuthExpired(res),
    };
  } catch {
    return { ok: false, message: "네트워크 오류로 피드를 불러오지 못했습니다." };
  }
}

export async function fetchFollowingFeeds(
  client: ApiClient,
  params?: { lastId?: number | null; size?: number },
): Promise<ServiceResult<FeedSlice>> {
  const search = new URLSearchParams();
  if (params?.lastId) search.set("lastId", String(params.lastId));
  if (params?.size) search.set("size", String(params.size));
  const query = search.toString();

  try {
    const res = await client.get<FeedSlice>(
      `/api/v1/feeds/following${query ? `?${query}` : ""}`,
    );
    if (res.ok && res.envelope?.data) {
      return {
        ok: true,
        data: {
          items: (res.envelope.data.items ?? []).map(normalizeFeedSummary),
          hasNext: Boolean(res.envelope.data.hasNext),
          nextLastId: res.envelope.data.nextLastId
            ? Number(res.envelope.data.nextLastId)
            : null,
        },
      };
    }
    return {
      ok: false,
      message: extractErrorMessage(res, "팔로잉 피드를 불러오지 못했습니다."),
      authExpired: isAuthExpired(res),
    };
  } catch {
    return {
      ok: false,
      message: "네트워크 오류로 팔로잉 피드를 불러오지 못했습니다.",
    };
  }
}

export async function fetchUserFeeds(
  client: ApiClient,
  memberId: number,
  params?: { lastId?: number | null; size?: number },
): Promise<ServiceResult<FeedSlice>> {
  const search = new URLSearchParams();
  if (params?.lastId) search.set("lastId", String(params.lastId));
  if (params?.size) search.set("size", String(params.size));
  const query = search.toString();

  try {
    const res = await client.get<FeedSlice>(
      `/api/v1/users/${memberId}/feeds${query ? `?${query}` : ""}`,
    );
    if (res.ok && res.envelope?.data) {
      return {
        ok: true,
        data: {
          items: (res.envelope.data.items ?? []).map(normalizeFeedSummary),
          hasNext: Boolean(res.envelope.data.hasNext),
          nextLastId: res.envelope.data.nextLastId
            ? Number(res.envelope.data.nextLastId)
            : null,
        },
      };
    }
    return {
      ok: false,
      message: extractErrorMessage(res, "유저 피드를 불러오지 못했습니다."),
      authExpired: isAuthExpired(res),
    };
  } catch {
    return {
      ok: false,
      message: "네트워크 오류로 유저 피드를 불러오지 못했습니다.",
    };
  }
}

export async function fetchFeedDetail(
  client: ApiClient,
  feedId: number,
): Promise<ServiceResult<FeedDetail>> {
  try {
    const res = await client.get<FeedDetail>(`/api/v1/feeds/${feedId}`);
    if (res.ok && res.envelope?.data) {
      return { ok: true, data: normalizeFeedDetail(res.envelope.data) };
    }
    return {
      ok: false,
      message: extractErrorMessage(res, "피드 정보를 불러오지 못했습니다."),
      authExpired: isAuthExpired(res),
    };
  } catch {
    return {
      ok: false,
      message: "네트워크 오류로 피드 정보를 불러오지 못했습니다.",
    };
  }
}

export async function createFeed(
  client: ApiClient,
  payload: CreateFeedPayload,
): Promise<ServiceResult<{ feedId: number }>> {
  try {
    const fd = buildCreateFeedFormData(payload);
    const res = await client.post<{ feedId: number }>("/api/v1/feeds", fd);
    if (res.ok && res.envelope?.data) {
      return {
        ok: true,
        data: { feedId: Number(res.envelope.data.feedId) },
        message: res.envelope.msg || "피드가 등록되었습니다.",
      };
    }
    return {
      ok: false,
      message: extractErrorMessage(res, "피드 등록에 실패했습니다."),
      authExpired: isAuthExpired(res),
    };
  } catch {
    return { ok: false, message: "네트워크 오류로 피드 등록에 실패했습니다." };
  }
}

export async function deleteFeed(
  client: ApiClient,
  feedId: number,
): Promise<ServiceResult<null>> {
  try {
    const res = await client.delete<null>(`/api/v1/feeds/${feedId}`);
    if (res.ok) {
      return {
        ok: true,
        data: null,
        message: res.envelope?.msg || "피드가 삭제되었습니다.",
      };
    }
    return {
      ok: false,
      message: extractErrorMessage(res, "피드 삭제에 실패했습니다."),
      authExpired: isAuthExpired(res),
    };
  } catch {
    return { ok: false, message: "네트워크 오류로 피드 삭제에 실패했습니다." };
  }
}

export async function toggleFeedLike(
  client: ApiClient,
  feedId: number,
  currentlyLiked: boolean,
): Promise<ServiceResult<FeedLikeStatus>> {
  try {
    const res = currentlyLiked
      ? await client.delete<FeedLikeStatus>(`/api/v1/feeds/${feedId}/likes`)
      : await client.post<FeedLikeStatus>(`/api/v1/feeds/${feedId}/likes`, {});
    if (res.ok && res.envelope?.data) {
      return {
        ok: true,
        data: {
          liked: Boolean(res.envelope.data.liked),
          likeCount: Number(res.envelope.data.likeCount ?? 0),
        },
      };
    }
    return {
      ok: false,
      message: extractErrorMessage(res, "좋아요 처리에 실패했습니다."),
      authExpired: isAuthExpired(res),
    };
  } catch {
    return { ok: false, message: "네트워크 오류로 좋아요 처리에 실패했습니다." };
  }
}

export async function createFeedComment(
  client: ApiClient,
  feedId: number,
  payload: { parentCommentId?: number; comment: string },
): Promise<ServiceResult<{ commentId: number; parentCommentId: number }>> {
  try {
    const res = await client.post<{
      commentId: number;
      parentCommentId: number;
    }>(`/api/v1/feeds/${feedId}/comments`, {
      parentCommentId: payload.parentCommentId ?? 0,
      comment: payload.comment.trim(),
    });
    if (res.ok && res.envelope?.data) {
      return { ok: true, data: res.envelope.data };
    }
    return {
      ok: false,
      message: extractErrorMessage(res, "댓글 등록에 실패했습니다."),
      authExpired: isAuthExpired(res),
    };
  } catch {
    return { ok: false, message: "네트워크 오류로 댓글 등록에 실패했습니다." };
  }
}

export async function updateFeedComment(
  client: ApiClient,
  feedId: number,
  commentId: number,
  comment: string,
): Promise<ServiceResult<null>> {
  try {
    const res = await client.put<null>(
      `/api/v1/feeds/${feedId}/comments/${commentId}`,
      { comment: comment.trim() },
    );
    if (res.ok) {
      return {
        ok: true,
        data: null,
        message: res.envelope?.msg || "댓글이 수정되었습니다.",
      };
    }
    return {
      ok: false,
      message: extractErrorMessage(res, "댓글 수정에 실패했습니다."),
      authExpired: isAuthExpired(res),
    };
  } catch {
    return { ok: false, message: "네트워크 오류로 댓글 수정에 실패했습니다." };
  }
}

export async function deleteFeedComment(
  client: ApiClient,
  feedId: number,
  commentId: number,
): Promise<ServiceResult<null>> {
  try {
    const res = await client.delete<null>(
      `/api/v1/feeds/${feedId}/comments/${commentId}`,
    );
    if (res.ok) {
      return {
        ok: true,
        data: null,
        message: res.envelope?.msg || "댓글이 삭제되었습니다.",
      };
    }
    return {
      ok: false,
      message: extractErrorMessage(res, "댓글 삭제에 실패했습니다."),
      authExpired: isAuthExpired(res),
    };
  } catch {
    return { ok: false, message: "네트워크 오류로 댓글 삭제에 실패했습니다." };
  }
}
