import type { Metadata } from "next";
import type { BoardDetail, BoardPage } from "@/lib/board/types";
import type { VintageShopDetail, VintageShopSummary } from "@/lib/vintage/types";
import { resolveInstagramLink } from "@/lib/vintage/vintageService";

const DEFAULT_SITE_URL = "https://vintly.co.kr";
const SEO_FETCH_TIMEOUT_MS = 3_500;

export const SITE_BRAND_NAME = "빈틀리 (Vintly)";
export const SITE_TITLE =
  "빈틀리 (Vintly) — 전국 빈티지 샵 지도 & 빈티지 커뮤니티";
export const SITE_DESCRIPTION =
  "빈틀리 (Vintly)는 전국 빈티지 샵 위치와 매장 정보를 지도에서 한눈에 찾고, 방문 후기·코디·게시글로 소통하는 빈티지 커뮤니티 플랫폼입니다.";

export function buildSiteJsonLd(siteUrl: string): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${siteUrl}/#website`,
        name: "빈틀리",
        alternateName: [
          "Vintly",
          "VINTLY",
          "빈틀리 (Vintly)",
          "빈틀리(Vintly)",
          "빈티지 커뮤니티 빈틀리",
        ],
        url: siteUrl,
        inLanguage: "ko-KR",
        description: SITE_DESCRIPTION,
      },
      {
        "@type": "Organization",
        "@id": `${siteUrl}/#organization`,
        name: "빈틀리",
        alternateName: ["Vintly", "VINTLY", "빈틀리 (Vintly)"],
        url: siteUrl,
        logo: `${siteUrl}/icon.png`,
      },
    ],
  };
}

export function normalizeOrigin(
  raw: string | undefined,
  fallback = DEFAULT_SITE_URL,
): string {
  const candidate = (raw ?? "").trim().replace(/\/+$/, "");
  if (!candidate) return fallback;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return `${parsed.protocol}//${parsed.host}`;
    }
  } catch {
    // 잘못된 URL이면 기본값 사용
  }
  return fallback;
}

export function getSiteUrl(): string {
  return normalizeOrigin(process.env.NEXT_PUBLIC_SITE_URL, DEFAULT_SITE_URL);
}

export function getInternalBackendOrigin(): string {
  return normalizeOrigin(
    process.env.INTERNAL_BACKEND_ORIGIN ||
      process.env.DEV_BACKEND_ORIGIN ||
      process.env.NEXT_PUBLIC_SITE_URL,
    DEFAULT_SITE_URL,
  );
}

export function isIndexingAllowed(): boolean {
  if (process.env.NEXT_PUBLIC_ALLOW_INDEXING === "false") return false;
  return true;
}

export function truncateDescription(
  raw: string | null | undefined,
  maxLength = 140,
): string {
  const collapsed = (raw ?? "").replace(/\s+/g, " ").trim();
  if (!collapsed) return "";
  if (collapsed.length <= maxLength) return collapsed;
  return `${collapsed.slice(0, Math.max(1, maxLength - 1)).trimEnd()}…`;
}

async function fetchJsonWithTimeout<T>(
  url: string,
  fetchImpl: typeof fetch = fetch,
): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), SEO_FETCH_TIMEOUT_MS);
  try {
    const res = await fetchImpl(url, {
      headers: { Accept: "application/json" },
      next: { revalidate: 300 },
      signal: controller.signal,
    } as RequestInit);
    if (!res.ok) return null;
    const json = (await res.json()) as { success?: boolean; data?: T };
    if (json?.success === false || !json?.data) return null;
    return json.data;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchPublicShopForSeo(
  shopId: number,
  fetchImpl: typeof fetch = fetch,
): Promise<VintageShopDetail | null> {
  const origin = getInternalBackendOrigin();
  return fetchJsonWithTimeout<VintageShopDetail>(
    `${origin}/api/v1/vintages/${shopId}`,
    fetchImpl,
  );
}

export async function fetchPublicBoardForSeo(
  boardId: number,
  fetchImpl: typeof fetch = fetch,
): Promise<BoardDetail | null> {
  const origin = getInternalBackendOrigin();
  return fetchJsonWithTimeout<BoardDetail>(
    `${origin}/api/v1/boards/${boardId}`,
    fetchImpl,
  );
}

export async function fetchPublicSitemapData(
  fetchImpl: typeof fetch = fetch,
): Promise<{
  shops: VintageShopSummary[];
  boards: BoardPage["content"];
}> {
  const origin = getInternalBackendOrigin();
  const [shops, boardPage] = await Promise.all([
    fetchJsonWithTimeout<VintageShopSummary[]>(
      `${origin}/api/v1/vintages`,
      fetchImpl,
    ),
    fetchJsonWithTimeout<BoardPage>(
      `${origin}/api/v1/boards?page=0&size=100`,
      fetchImpl,
    ),
  ]);

  return {
    shops: Array.isArray(shops) ? shops : [],
    boards: Array.isArray(boardPage?.content) ? boardPage.content : [],
  };
}

export function buildShopMetadata(
  shopId: number,
  shop: VintageShopDetail | null,
): Metadata {
  if (!shop) {
    return {
      title: "빈티지 샵 상세",
      description:
        "빈틀리 (Vintly)에서 빈티지 샵 위치와 방문 후기를 확인해 보세요.",
      alternates: { canonical: `/shops/${shopId}` },
    };
  }

  const region = [shop.state, shop.district].filter(Boolean).join(" ").trim();
  const address = [shop.state, shop.district, shop.detailAddr]
    .filter(Boolean)
    .join(" ")
    .trim();
  const title = region ? `${shop.name} (${region})` : shop.name;
  const description = truncateDescription(
    address
      ? `${address}에 위치한 빈티지 샵 ${shop.name}. 빈틀리 (Vintly) 빈티지 커뮤니티에서 매장 사진, 좋아요, 방문 후기를 확인해 보세요.`
      : `빈티지 샵 ${shop.name}의 사진과 방문 후기를 빈틀리 (Vintly)에서 확인해 보세요.`,
  );
  const firstImage = shop.imgList?.[0]?.imgPath;

  return {
    title,
    description,
    alternates: { canonical: `/shops/${shopId}` },
    openGraph: {
      type: "website",
      title: `${title} | ${SITE_BRAND_NAME}`,
      description,
      url: `/shops/${shopId}`,
      images: firstImage ? [{ url: firstImage, alt: shop.name }] : undefined,
    },
    twitter: {
      card: firstImage ? "summary_large_image" : "summary",
      title: `${title} | ${SITE_BRAND_NAME}`,
      description,
      images: firstImage ? [firstImage] : undefined,
    },
  };
}

export function buildShopJsonLd(
  shopId: number,
  shop: VintageShopDetail,
): Record<string, unknown> {
  const siteUrl = getSiteUrl();
  const images = (shop.imgList ?? []).map((img) => img.imgPath).filter(Boolean);
  const instagramLink = resolveInstagramLink(shop.instagram);

  return {
    "@context": "https://schema.org",
    "@type": "ClothingStore",
    name: shop.name,
    url: `${siteUrl}/shops/${shopId}`,
    sameAs: instagramLink ? [instagramLink.url] : undefined,
    image: images.length > 0 ? images : undefined,
    address: {
      "@type": "PostalAddress",
      addressCountry: "KR",
      addressRegion: shop.state || undefined,
      addressLocality: shop.district || undefined,
      streetAddress: shop.detailAddr || undefined,
    },
    geo:
      Number.isFinite(shop.lat) &&
      Number.isFinite(shop.lon) &&
      shop.lat !== 0 &&
      shop.lon !== 0
        ? {
            "@type": "GeoCoordinates",
            latitude: shop.lat,
            longitude: shop.lon,
          }
        : undefined,
  };
}

export function buildBoardMetadata(
  boardId: number,
  board: BoardDetail | null,
): Metadata {
  if (!board) {
    return {
      title: "빈티지 커뮤니티 게시글",
      description:
        "빈틀리 (Vintly) 빈티지 커뮤니티에서 빈티지 샵 후기와 스타일 이야기를 나눠보세요.",
      alternates: { canonical: `/boards/${boardId}` },
    };
  }

  const description =
    truncateDescription(board.content) ||
    `${board.authorNickname}님의 빈틀리 (Vintly) 빈티지 커뮤니티 게시글입니다.`;
  const firstImage = board.imgList?.[0]?.imgPath;

  return {
    title: board.title,
    description,
    alternates: { canonical: `/boards/${boardId}` },
    openGraph: {
      type: "article",
      title: `${board.title} | ${SITE_BRAND_NAME}`,
      description,
      url: `/boards/${boardId}`,
      publishedTime: board.createdAt || undefined,
      modifiedTime: board.updatedAt || undefined,
      images: firstImage ? [{ url: firstImage, alt: board.title }] : undefined,
    },
    twitter: {
      card: firstImage ? "summary_large_image" : "summary",
      title: `${board.title} | ${SITE_BRAND_NAME}`,
      description,
      images: firstImage ? [firstImage] : undefined,
    },
  };
}
