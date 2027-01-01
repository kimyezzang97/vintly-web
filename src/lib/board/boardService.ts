import {
  extractErrorMessage,
  isAuthExpired,
  type createApiClient,
} from "@/lib/api/client";
import type {
  BoardComment,
  BoardCommentThreadGroup,
  BoardDetail,
  BoardLikeStatus,
  BoardPage,
  BoardSummary,
} from "@/lib/board/types";

type ApiClient = ReturnType<typeof createApiClient>;

export type BoardServiceResult<T> =
  | { ok: true; data: T; message?: string }
  | { ok: false; message: string; authExpired?: boolean };

function toNumber(value: unknown): number {
  if (typeof value === "number") return value;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function normalizeSummary(raw: BoardSummary): BoardSummary {
  return {
    ...raw,
    boardId: toNumber(raw.boardId),
    memberId: toNumber(raw.memberId),
    authorNickname: raw.authorNickname ?? "알 수 없음",
    authorProfileImgPath: raw.authorProfileImgPath?.trim() || null,
    title: raw.title ?? "",
    viewCount: toNumber(raw.viewCount),
    likeCount: toNumber(raw.likeCount),
    commentCount: toNumber(raw.commentCount),
    thumbnailPath: raw.thumbnailPath ?? null,
    createdAt: raw.createdAt ?? "",
    updatedAt: raw.updatedAt ?? "",
  };
}

function normalizeDetail(raw: BoardDetail): BoardDetail {
  const sortedImages = Array.isArray(raw.imgList)
    ? [...raw.imgList]
        .map((img) => ({
          boardImgId: toNumber(img.boardImgId),
          imgPath: img.imgPath ?? "",
          sortOrder: toNumber(img.sortOrder),
        }))
        .sort((a, b) => a.sortOrder - b.sortOrder)
    : [];

  return {
    ...raw,
    boardId: toNumber(raw.boardId),
    memberId: toNumber(raw.memberId),
    authorNickname: raw.authorNickname ?? "알 수 없음",
    authorProfileImgPath: raw.authorProfileImgPath?.trim() || null,
    title: raw.title ?? "",
    content: raw.content ?? "",
    viewCount: toNumber(raw.viewCount),
    likeCount: toNumber(raw.likeCount),
    liked: Boolean(raw.liked),
    imgList: sortedImages,
    comments: Array.isArray(raw.comments)
      ? raw.comments.map((c) => ({
          ...c,
          commentId: toNumber(c.commentId),
          parentId: c.parentId !== null && c.parentId !== undefined ? toNumber(c.parentId) : 0,
          memberId: toNumber(c.memberId),
          authorNickname: c.authorNickname ?? "알 수 없음",
          authorProfileImgPath: c.authorProfileImgPath?.trim() || null,
          content: c.content ?? "",
          createdAt: c.createdAt ?? "",
          edited: Boolean(c.edited),
        }))
      : [],
    createdAt: raw.createdAt ?? "",
    updatedAt: raw.updatedAt ?? "",
  };
}

/**
 * 평탄화된 게시판 댓글 목록을 최상위 댓글 + 대댓글 그룹으로 정리합니다.
 * 백엔드 규칙: parentId가 0 또는 null이면 최상위 댓글.
 */
export function groupBoardComments(
  comments: BoardComment[],
): BoardCommentThreadGroup[] {
  const roots: BoardCommentThreadGroup[] = [];
  const rootMap = new Map<number, BoardCommentThreadGroup>();
  const pendingReplies: BoardComment[] = [];

  for (const comment of comments) {
    const parentId = comment.parentId ?? 0;
    if (parentId === 0) {
      const group: BoardCommentThreadGroup = { root: comment, replies: [] };
      roots.push(group);
      rootMap.set(comment.commentId, group);
    } else {
      pendingReplies.push(comment);
    }
  }

  for (const reply of pendingReplies) {
    const parentId = reply.parentId ?? 0;
    const parentGroup = rootMap.get(parentId);
    if (parentGroup) {
      parentGroup.replies.push(reply);
    } else {
      roots.push({ root: reply, replies: [] });
    }
  }

  return roots;
}

/**
 * 페이지네이션 바에 노출할 0-based 페이지 번호 목록을 계산합니다 (최대 5개 창).
 */
export function getVisiblePageNumbers(
  currentPage: number,
  totalPages: number,
  windowSize = 5,
): number[] {
  if (totalPages <= 0) return [];
  const safeTotal = Math.max(1, totalPages);
  const safeCurrent = Math.min(Math.max(0, currentPage), safeTotal - 1);
  const half = Math.floor(windowSize / 2);

  let start = Math.max(0, safeCurrent - half);
  const end = Math.min(safeTotal - 1, start + windowSize - 1);
  start = Math.max(0, end - windowSize + 1);

  const pages: number[] = [];
  for (let p = start; p <= end; p++) {
    pages.push(p);
  }
  return pages;
}

export function buildCreateBoardFormData(payload: {
  title: string;
  content: string;
  images: File[];
}): FormData {
  const fd = new FormData();
  fd.append("title", payload.title.trim());
  fd.append("content", payload.content.trim());
  for (const file of payload.images) {
    fd.append("images", file);
  }
  return fd;
}

export function buildUpdateBoardFormData(payload: {
  title: string;
  content: string;
  remainImgIdList: number[];
  newImages: File[];
}): FormData {
  const fd = new FormData();
  fd.append("title", payload.title.trim());
  fd.append("content", payload.content.trim());
  for (const imgId of payload.remainImgIdList) {
    fd.append("remainImgIdList", String(imgId));
  }
  for (const file of payload.newImages) {
    fd.append("imgList", file);
  }
  return fd;
}

export async function fetchBoardList(
  client: ApiClient,
  params: { keyword?: string; page?: number; size?: number } = {},
): Promise<BoardServiceResult<BoardPage>> {
  const search = new URLSearchParams();
  if (params.keyword?.trim()) search.set("keyword", params.keyword.trim());
  search.set("page", String(Math.max(0, params.page ?? 0)));
  search.set("size", String(params.size ?? 10));

  try {
    const res = await client.get<BoardPage>(`/api/v1/boards?${search.toString()}`);
    if (res.ok && res.envelope?.data) {
      const data = res.envelope.data;
      return {
        ok: true,
        data: {
          content: Array.isArray(data.content)
            ? data.content.map(normalizeSummary)
            : [],
          page: toNumber(data.page),
          size: toNumber(data.size),
          totalElements: toNumber(data.totalElements),
          totalPages: toNumber(data.totalPages),
          first: Boolean(data.first),
          last: Boolean(data.last),
        },
      };
    }
    return {
      ok: false,
      message: extractErrorMessage(res, "게시글 목록을 불러오지 못했습니다."),
      authExpired: isAuthExpired(res),
    };
  } catch {
    return {
      ok: false,
      message: "네트워크 오류로 게시글 목록을 불러오지 못했습니다.",
    };
  }
}

export async function fetchBoardDetail(
  client: ApiClient,
  boardId: number,
): Promise<BoardServiceResult<BoardDetail>> {
  try {
    const res = await client.get<BoardDetail>(`/api/v1/boards/${boardId}`);
    if (res.ok && res.envelope?.data) {
      return { ok: true, data: normalizeDetail(res.envelope.data) };
    }
    return {
      ok: false,
      message: extractErrorMessage(res, "게시글을 불러오지 못했습니다."),
      authExpired: isAuthExpired(res),
    };
  } catch {
    return {
      ok: false,
      message: "네트워크 오류로 게시글을 불러오지 못했습니다.",
    };
  }
}

export async function createBoard(
  client: ApiClient,
  payload: { title: string; content: string; images: File[] },
): Promise<BoardServiceResult<null>> {
  try {
    const fd = buildCreateBoardFormData(payload);
    const res = await client.post<null>("/api/v1/boards", fd);
    if (res.ok) {
      return {
        ok: true,
        data: null,
        message: res.envelope?.msg?.trim() || "게시글이 등록되었습니다.",
      };
    }
    return {
      ok: false,
      message: extractErrorMessage(res, "게시글 등록에 실패했습니다."),
      authExpired: isAuthExpired(res),
    };
  } catch {
    return {
      ok: false,
      message: "네트워크 오류로 게시글 등록에 실패했습니다.",
    };
  }
}

export async function updateBoard(
  client: ApiClient,
  boardId: number,
  payload: {
    title: string;
    content: string;
    remainImgIdList: number[];
    newImages: File[];
  },
): Promise<BoardServiceResult<null>> {
  try {
    const fd = buildUpdateBoardFormData(payload);
    const res = await client.patch<null>(`/api/v1/boards/${boardId}`, fd);
    if (res.ok) {
      return {
        ok: true,
        data: null,
        message: res.envelope?.msg?.trim() || "게시글이 수정되었습니다.",
      };
    }
    return {
      ok: false,
      message: extractErrorMessage(res, "게시글 수정에 실패했습니다."),
      authExpired: isAuthExpired(res),
    };
  } catch {
    return {
      ok: false,
      message: "네트워크 오류로 게시글 수정에 실패했습니다.",
    };
  }
}

export async function deleteBoard(
  client: ApiClient,
  boardId: number,
): Promise<BoardServiceResult<null>> {
  try {
    const res = await client.delete<null>(`/api/v1/boards/${boardId}`);
    if (res.ok) {
      return {
        ok: true,
        data: null,
        message: res.envelope?.msg?.trim() || "게시글이 삭제되었습니다.",
      };
    }
    return {
      ok: false,
      message: extractErrorMessage(res, "게시글 삭제에 실패했습니다."),
      authExpired: isAuthExpired(res),
    };
  } catch {
    return {
      ok: false,
      message: "네트워크 오류로 게시글 삭제에 실패했습니다.",
    };
  }
}

export async function toggleBoardLike(
  client: ApiClient,
  boardId: number,
  currentlyLiked: boolean,
): Promise<BoardServiceResult<BoardLikeStatus>> {
  try {
    const res = currentlyLiked
      ? await client.delete<BoardLikeStatus>(`/api/v1/boards/${boardId}/likes`)
      : await client.post<BoardLikeStatus>(`/api/v1/boards/${boardId}/likes`, {});

    if (res.ok && res.envelope?.data) {
      return {
        ok: true,
        data: {
          liked: Boolean(res.envelope.data.liked),
          likeCount: toNumber(res.envelope.data.likeCount),
        },
      };
    }
    return {
      ok: false,
      message: extractErrorMessage(res, "좋아요 처리에 실패했습니다."),
      authExpired: isAuthExpired(res),
    };
  } catch {
    return {
      ok: false,
      message: "네트워크 오류로 좋아요 처리에 실패했습니다.",
    };
  }
}

export async function createBoardComment(
  client: ApiClient,
  boardId: number,
  payload: { parentId?: number; comment: string },
): Promise<BoardServiceResult<{ commentId: number; parentId: number }>> {
  try {
    const res = await client.post<{ commentId: number; parentId: number }>(
      `/api/v1/boards/${boardId}/comments`,
      {
        parentId: payload.parentId ?? 0,
        comment: payload.comment.trim(),
      },
    );
    if (res.ok && res.envelope?.data) {
      return { ok: true, data: res.envelope.data };
    }
    return {
      ok: false,
      message: extractErrorMessage(res, "댓글 등록에 실패했습니다."),
      authExpired: isAuthExpired(res),
    };
  } catch {
    return {
      ok: false,
      message: "네트워크 오류로 댓글 등록에 실패했습니다.",
    };
  }
}

export async function updateBoardComment(
  client: ApiClient,
  boardId: number,
  commentId: number,
  comment: string,
): Promise<BoardServiceResult<null>> {
  try {
    const res = await client.put<null>(
      `/api/v1/boards/${boardId}/comments/${commentId}`,
      { comment: comment.trim() },
    );
    if (res.ok) {
      return {
        ok: true,
        data: null,
        message: res.envelope?.msg?.trim() || "댓글이 수정되었습니다.",
      };
    }
    return {
      ok: false,
      message: extractErrorMessage(res, "댓글 수정에 실패했습니다."),
      authExpired: isAuthExpired(res),
    };
  } catch {
    return {
      ok: false,
      message: "네트워크 오류로 댓글 수정에 실패했습니다.",
    };
  }
}

export async function deleteBoardComment(
  client: ApiClient,
  boardId: number,
  commentId: number,
): Promise<BoardServiceResult<null>> {
  try {
    const res = await client.delete<null>(
      `/api/v1/boards/${boardId}/comments/${commentId}`,
    );
    if (res.ok) {
      return {
        ok: true,
        data: null,
        message: res.envelope?.msg?.trim() || "댓글이 삭제되었습니다.",
      };
    }
    return {
      ok: false,
      message: extractErrorMessage(res, "댓글 삭제에 실패했습니다."),
      authExpired: isAuthExpired(res),
    };
  } catch {
    return {
      ok: false,
      message: "네트워크 오류로 댓글 삭제에 실패했습니다.",
    };
  }
}
