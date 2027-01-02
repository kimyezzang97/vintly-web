import {
  extractErrorMessage,
  isAuthExpired,
  type createApiClient,
} from "@/lib/api/client";
import type {
  CommentThreadGroup,
  VintageGenre,
  VintageLikeStatus,
  VintageShopComment,
  VintageShopDetail,
  VintageShopSummary,
} from "@/lib/vintage/types";

type ApiClient = ReturnType<typeof createApiClient>;

export type ServiceResult<T> =
  | { ok: true; data: T; message?: string }
  | { ok: false; message: string; authExpired?: boolean };

function toNumber(value: unknown): number {
  if (typeof value === "number") return value;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function normalizeOptionalString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function normalizeGenres(raw: unknown): VintageGenre[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => {
      if (!item || typeof item !== "object") return null;
      const record = item as Partial<VintageGenre>;
      const genreId = toNumber(record.genreId);
      const name = typeof record.name === "string" ? record.name.trim() : "";
      if (genreId <= 0 || !name) return null;
      return {
        genreId,
        name,
        sortOrder: toNumber(record.sortOrder),
      };
    })
    .filter((item): item is VintageGenre => item !== null);
}

function normalizeShopSummary(raw: VintageShopSummary): VintageShopSummary {
  return {
    ...raw,
    vintageId: toNumber(raw.vintageId),
    lat: toNumber(raw.lat),
    lon: toNumber(raw.lon),
    state: raw.state ?? "",
    district: raw.district ?? "",
    detailAddr: raw.detailAddr ?? "",
    thumbnailPath: raw.thumbnailPath ?? null,
    instagram: normalizeOptionalString(raw.instagram),
    genres: normalizeGenres(raw.genres),
  };
}

function normalizeShopDetail(raw: VintageShopDetail): VintageShopDetail {
  return {
    ...raw,
    vintageId: toNumber(raw.vintageId),
    lat: toNumber(raw.lat),
    lon: toNumber(raw.lon),
    state: raw.state ?? "",
    district: raw.district ?? "",
    detailAddr: raw.detailAddr ?? "",
    instagram: normalizeOptionalString(raw.instagram),
    genres: normalizeGenres(raw.genres),
    imgList: Array.isArray(raw.imgList) ? raw.imgList : [],
    likeCount: toNumber(raw.likeCount),
    liked: Boolean(raw.liked),
    comments: Array.isArray(raw.comments)
      ? raw.comments.map((comment) => ({
          ...comment,
          profileImgPath: normalizeOptionalString(comment.profileImgPath),
        }))
      : [],
  };
}

export interface InstagramLinkInfo {
  url: string;
  handle: string | null;
  label: string;
}

const INSTAGRAM_HOSTS = new Set([
  "instagram.com",
  "www.instagram.com",
  "m.instagram.com",
  "instagr.am",
  "www.instagr.am",
]);

const INSTAGRAM_RESERVED_SEGMENTS = new Set([
  "p",
  "reel",
  "reels",
  "stories",
  "explore",
  "tv",
  "accounts",
  "direct",
  "s",
  "about",
  "developer",
  "legal",
  "privacy",
  "terms",
]);

const INSTAGRAM_USERNAME_PATTERN =
  /^(?!\.)(?!.*\.\.)[A-Za-z0-9._]{1,64}(?<!\.)$/;

function decodeURIComponentSafe(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function isValidInstagramHandle(candidate: string): boolean {
  return (
    INSTAGRAM_USERNAME_PATTERN.test(candidate) &&
    /[A-Za-z0-9_]/.test(candidate)
  );
}

/**
 * 백엔드에서 전달된 빈티지 샵 인스타그램 정보(URL 또는 @핸들/계정명)를
 * 안전한 https URL과 표시 라벨로 정규화합니다.
 * 값이 없거나 유효하지 않은 경우 null을 반환합니다.
 */
export function resolveInstagramLink(
  raw: string | null | undefined,
): InstagramLinkInfo | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const hasProtocol = /^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(trimmed);
  const looksLikeInstagramUrl =
    /^(?:(?:www|m)\.)?(?:instagram\.com|instagr\.am)(?:\/|[?#]|$)/i.test(
      trimmed,
    );

  if (hasProtocol || looksLikeInstagramUrl) {
    let parsed: URL;
    try {
      parsed = new URL(hasProtocol ? trimmed : `https://${trimmed}`);
    } catch {
      return null;
    }

    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }

    const host = parsed.hostname.toLowerCase();
    if (!INSTAGRAM_HOSTS.has(host)) {
      return null;
    }

    const segments = parsed.pathname
      .split("/")
      .map((seg) => seg.trim())
      .filter(Boolean);

    if (segments.length === 0) {
      return null;
    }

    const first = segments[0];
    if (INSTAGRAM_RESERVED_SEGMENTS.has(first.toLowerCase())) {
      if (segments.length < 2) return null;
      const cleanPath = `/${segments
        .map((seg) => encodeURIComponent(decodeURIComponentSafe(seg)))
        .join("/")}/`;
      return {
        url: `https://www.instagram.com${cleanPath}`,
        handle: null,
        label: "인스타그램",
      };
    }

    const candidateHandle = decodeURIComponentSafe(first).replace(/^@+/, "");
    if (!isValidInstagramHandle(candidateHandle)) {
      return null;
    }

    return {
      url: `https://www.instagram.com/${encodeURIComponent(candidateHandle)}/`,
      handle: candidateHandle,
      label: `@${candidateHandle}`,
    };
  }

  const candidateHandle = trimmed.replace(/^@+/, "");
  if (!isValidInstagramHandle(candidateHandle)) {
    return null;
  }

  return {
    url: `https://www.instagram.com/${encodeURIComponent(candidateHandle)}/`,
    handle: candidateHandle,
    label: `@${candidateHandle}`,
  };
}

export function formatFullAddress(
  shop: Pick<VintageShopSummary, "state" | "district" | "detailAddr">,
): string {
  return [shop.state, shop.district, shop.detailAddr]
    .map((part) => (part ?? "").trim())
    .filter(Boolean)
    .join(" ");
}

/**
 * 네이버 지도 통합검색 URL을 생성합니다.
 * 상세주소(도로명·번지·층수)를 함께 결합하면 업체(플레이스) 매칭이 깨지는 경우가 많아
 * 시/도 + 구/군 + 매장명 조합으로 검색어를 구성합니다.
 */
export function buildNaverMapSearchUrl(
  shop: Pick<VintageShopSummary, "name" | "state" | "district" | "detailAddr">,
): string {
  const name = (shop.name ?? "").trim();
  const regionParts: string[] = [];

  for (const raw of [shop.state, shop.district]) {
    const part = (raw ?? "").trim();
    if (!part) continue;
    if (!regionParts.includes(part)) {
      regionParts.push(part);
    }
  }

  const query = name
    ? [...regionParts, name].join(" ")
    : formatFullAddress(shop);

  return `https://map.naver.com/p/search/${encodeURIComponent(query)}`;
}

export function extractRegionOptions(shops: VintageShopSummary[]): {
  states: string[];
  districtsByState: Record<string, string[]>;
} {
  const districtSets = new Map<string, Set<string>>();

  for (const shop of shops) {
    const state = shop.state.trim();
    const district = shop.district.trim();
    if (!state) continue;
    if (!districtSets.has(state)) {
      districtSets.set(state, new Set<string>());
    }
    if (district) {
      districtSets.get(state)!.add(district);
    }
  }

  const states = Array.from(districtSets.keys()).sort((a, b) =>
    a.localeCompare(b, "ko"),
  );
  const districtsByState: Record<string, string[]> = {};
  for (const state of states) {
    districtsByState[state] = Array.from(districtSets.get(state) ?? []).sort(
      (a, b) => a.localeCompare(b, "ko"),
    );
  }

  return { states, districtsByState };
}

export function filterShopsByQuery(
  shops: VintageShopSummary[],
  query: string,
): VintageShopSummary[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return shops;
  return shops.filter((shop) => {
    const haystack = `${shop.name} ${formatFullAddress(shop)}`.toLowerCase();
    return haystack.includes(normalized);
  });
}

export function filterShopsByLiked(
  shops: VintageShopSummary[],
  likedShopIds: ReadonlySet<number>,
  likedOnly: boolean,
): VintageShopSummary[] {
  if (!likedOnly) return shops;
  return shops.filter((shop) => likedShopIds.has(shop.vintageId));
}

export function filterShopsByGenres(
  shops: VintageShopSummary[],
  selectedGenreIds: ReadonlySet<number>,
): VintageShopSummary[] {
  if (selectedGenreIds.size === 0) return shops;
  return shops.filter((shop) =>
    (shop.genres ?? []).some((genre) => selectedGenreIds.has(genre.genreId)),
  );
}

/**
 * 평탄화된 댓글 목록을 최상위 댓글 + 대댓글 그룹으로 정리합니다.
 * 백엔드 규칙: parentCommentId가 0 또는 null이면 최상위 댓글.
 */
export function groupComments(
  comments: VintageShopComment[],
): CommentThreadGroup[] {
  const roots: CommentThreadGroup[] = [];
  const rootMap = new Map<number, CommentThreadGroup>();
  const pendingReplies: VintageShopComment[] = [];

  for (const comment of comments) {
    const parentId = comment.parentCommentId ?? 0;
    if (parentId === 0) {
      const group: CommentThreadGroup = { root: comment, replies: [] };
      roots.push(group);
      rootMap.set(comment.commentId, group);
    } else {
      pendingReplies.push(comment);
    }
  }

  for (const reply of pendingReplies) {
    const parentId = reply.parentCommentId ?? 0;
    const parentGroup = rootMap.get(parentId);
    if (parentGroup) {
      parentGroup.replies.push(reply);
    } else {
      // 부모 댓글이 차단/삭제 등으로 빠진 경우에도 대댓글이 유실되지 않도록 단독 노출
      roots.push({ root: reply, replies: [] });
    }
  }

  return roots;
}

export async function fetchGenreList(
  client: ApiClient,
): Promise<ServiceResult<VintageGenre[]>> {
  try {
    const res = await client.get<VintageGenre[]>("/api/v1/genres");
    if (res.ok && Array.isArray(res.envelope?.data)) {
      return {
        ok: true,
        data: normalizeGenres(res.envelope.data),
      };
    }
    return {
      ok: false,
      message: extractErrorMessage(res, "장르 목록을 불러오지 못했습니다."),
      authExpired: isAuthExpired(res),
    };
  } catch {
    return {
      ok: false,
      message: "네트워크 오류로 장르 목록을 불러오지 못했습니다.",
    };
  }
}

export async function fetchVintageList(
  client: ApiClient,
): Promise<ServiceResult<VintageShopSummary[]>> {
  try {
    const res = await client.get<VintageShopSummary[]>("/api/v1/vintages");
    if (res.ok && Array.isArray(res.envelope?.data)) {
      return {
        ok: true,
        data: res.envelope.data.map(normalizeShopSummary),
      };
    }
    return {
      ok: false,
      message: extractErrorMessage(res, "빈티지 샵 목록을 불러오지 못했습니다."),
      authExpired: isAuthExpired(res),
    };
  } catch {
    return {
      ok: false,
      message: "네트워크 오류로 빈티지 샵 목록을 불러오지 못했습니다.",
    };
  }
}

export async function fetchMyLikedVintageIds(
  client: ApiClient,
): Promise<ServiceResult<number[]>> {
  try {
    const res = await client.get<number[]>("/api/v1/vintages/likes/me");
    if (res.ok && Array.isArray(res.envelope?.data)) {
      return {
        ok: true,
        data: res.envelope.data.map(toNumber).filter((id) => id > 0),
      };
    }
    return {
      ok: false,
      message: extractErrorMessage(
        res,
        "좋아요한 매장 목록을 불러오지 못했습니다.",
      ),
      authExpired: isAuthExpired(res),
    };
  } catch {
    return {
      ok: false,
      message: "네트워크 오류로 좋아요한 매장 목록을 불러오지 못했습니다.",
    };
  }
}

export async function searchVintagesByLocation(
  client: ApiClient,
  params: { state?: string; district?: string },
): Promise<ServiceResult<VintageShopSummary[]>> {
  const search = new URLSearchParams();
  if (params.state?.trim()) search.set("state", params.state.trim());
  if (params.district?.trim()) search.set("district", params.district.trim());
  const query = search.toString();

  if (!query) {
    return fetchVintageList(client);
  }

  try {
    const res = await client.get<VintageShopSummary[]>(
      `/api/v1/vintages/search?${query}`,
    );
    if (res.ok && Array.isArray(res.envelope?.data)) {
      return {
        ok: true,
        data: res.envelope.data.map(normalizeShopSummary),
      };
    }
    return {
      ok: false,
      message: extractErrorMessage(res, "지역 검색에 실패했습니다."),
      authExpired: isAuthExpired(res),
    };
  } catch {
    return {
      ok: false,
      message: "네트워크 오류로 지역 검색에 실패했습니다.",
    };
  }
}

export async function fetchVintageDetail(
  client: ApiClient,
  vintageId: number,
): Promise<ServiceResult<VintageShopDetail>> {
  try {
    const res = await client.get<VintageShopDetail>(
      `/api/v1/vintages/${vintageId}`,
    );
    if (res.ok && res.envelope?.data) {
      return {
        ok: true,
        data: normalizeShopDetail(res.envelope.data),
      };
    }
    return {
      ok: false,
      message: extractErrorMessage(res, "빈티지 샵 정보를 불러오지 못했습니다."),
      authExpired: isAuthExpired(res),
    };
  } catch {
    return {
      ok: false,
      message: "네트워크 오류로 빈티지 샵 정보를 불러오지 못했습니다.",
    };
  }
}

export async function toggleVintageLike(
  client: ApiClient,
  vintageId: number,
  currentlyLiked: boolean,
): Promise<ServiceResult<VintageLikeStatus>> {
  try {
    const res = currentlyLiked
      ? await client.delete<VintageLikeStatus>(
          `/api/v1/vintages/${vintageId}/likes`,
        )
      : await client.post<VintageLikeStatus>(
          `/api/v1/vintages/${vintageId}/likes`,
          {},
        );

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

export async function createVintageComment(
  client: ApiClient,
  vintageId: number,
  payload: { parentCommentId?: number; comment: string },
): Promise<ServiceResult<{ commentId: number; parentCommentId: number }>> {
  try {
    const res = await client.post<{
      commentId: number;
      parentCommentId: number;
    }>(`/api/v1/vintages/${vintageId}/comments`, {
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
    return {
      ok: false,
      message: "네트워크 오류로 댓글 등록에 실패했습니다.",
    };
  }
}

export async function updateVintageComment(
  client: ApiClient,
  vintageId: number,
  commentId: number,
  comment: string,
): Promise<ServiceResult<null>> {
  try {
    const res = await client.put<null>(
      `/api/v1/vintages/${vintageId}/comments/${commentId}`,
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
    return {
      ok: false,
      message: "네트워크 오류로 댓글 수정에 실패했습니다.",
    };
  }
}

export async function deleteVintageComment(
  client: ApiClient,
  vintageId: number,
  commentId: number,
): Promise<ServiceResult<null>> {
  try {
    const res = await client.delete<null>(
      `/api/v1/vintages/${vintageId}/comments/${commentId}`,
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
    return {
      ok: false,
      message: "네트워크 오류로 댓글 삭제에 실패했습니다.",
    };
  }
}
