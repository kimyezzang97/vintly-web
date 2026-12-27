import {
  extractErrorMessage,
  isAuthExpired,
  type createApiClient,
} from "@/lib/api/client";

type ApiClient = ReturnType<typeof createApiClient>;

export interface YoutubeLinkItem {
  youtubeLinkId: number;
  url: string;
  title: string;
  description: string;
  isAd: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface YoutubeLinkPage {
  content: YoutubeLinkItem[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
}

export type YoutubeServiceResult<T> =
  | { ok: true; data: T }
  | { ok: false; message: string; authExpired?: boolean };

function toNumber(value: unknown): number {
  if (typeof value === "number") return value;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function isSafeExternalHttpUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function extractYoutubeVideoId(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl.trim());
    const host = parsed.hostname.replace(/^www\./, "").toLowerCase();

    if (host === "youtu.be") {
      const id = parsed.pathname.split("/").filter(Boolean)[0] ?? "";
      return /^[A-Za-z0-9_-]{6,20}$/.test(id) ? id : null;
    }

    if (host === "youtube.com" || host === "m.youtube.com") {
      const v = parsed.searchParams.get("v");
      if (v && /^[A-Za-z0-9_-]{6,20}$/.test(v)) return v;

      const segments = parsed.pathname.split("/").filter(Boolean);
      if (
        segments.length >= 2 &&
        (segments[0] === "shorts" ||
          segments[0] === "embed" ||
          segments[0] === "live")
      ) {
        const id = segments[1];
        return /^[A-Za-z0-9_-]{6,20}$/.test(id) ? id : null;
      }
    }

    return null;
  } catch {
    return null;
  }
}

export function getYoutubeThumbnailUrl(rawUrl: string): string | null {
  const id = extractYoutubeVideoId(rawUrl);
  return id ? `https://img.youtube.com/vi/${id}/hqdefault.jpg` : null;
}

export async function fetchYoutubeLinks(
  client: ApiClient,
  params: { page?: number; size?: number } = {},
): Promise<YoutubeServiceResult<YoutubeLinkPage>> {
  const search = new URLSearchParams();
  search.set("page", String(Math.max(0, params.page ?? 0)));
  search.set("size", String(params.size ?? 12));

  try {
    const res = await client.get<YoutubeLinkPage>(
      `/api/v1/youtube-links?${search.toString()}`,
    );
    if (res.ok && res.envelope?.data) {
      const data = res.envelope.data;
      return {
        ok: true,
        data: {
          content: Array.isArray(data.content)
            ? data.content.map((item) => ({
                youtubeLinkId: toNumber(item.youtubeLinkId),
                url: item.url ?? "",
                title: item.title ?? "",
                description: item.description ?? "",
                isAd: Boolean(item.isAd),
                createdAt: item.createdAt ?? "",
                updatedAt: item.updatedAt ?? "",
              }))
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
      message: extractErrorMessage(
        res,
        "YouTube 추천 목록을 불러오지 못했습니다.",
      ),
      authExpired: isAuthExpired(res),
    };
  } catch {
    return {
      ok: false,
      message: "네트워크 오류로 YouTube 추천 목록을 불러오지 못했습니다.",
    };
  }
}
