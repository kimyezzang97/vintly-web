import type { MetadataRoute } from "next";
import {
  fetchPublicSitemapData,
  getSiteUrl,
  isIndexingAllowed,
} from "@/lib/seo/siteConfig";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (!isIndexingAllowed()) {
    return [];
  }

  const siteUrl = getSiteUrl();
  const now = new Date();

  const staticEntries: MetadataRoute.Sitemap = [
    {
      url: `${siteUrl}/`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 1.0,
    },
    {
      url: `${siteUrl}/boards`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 0.8,
    },
    {
      url: `${siteUrl}/youtube`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.7,
    },
  ];

  const { shops, boards } = await fetchPublicSitemapData();

  const shopEntries: MetadataRoute.Sitemap = shops.map((shop) => ({
    url: `${siteUrl}/shops/${shop.vintageId}`,
    lastModified: now,
    changeFrequency: "weekly",
    priority: 0.85,
  }));

  const boardEntries: MetadataRoute.Sitemap = boards.map((board) => {
    const parsedDate = board.updatedAt || board.createdAt;
    const lastModified = parsedDate ? new Date(parsedDate) : now;
    return {
      url: `${siteUrl}/boards/${board.boardId}`,
      lastModified: Number.isNaN(lastModified.getTime()) ? now : lastModified,
      changeFrequency: "weekly",
      priority: 0.65,
    };
  });

  return [...staticEntries, ...shopEntries, ...boardEntries];
}
