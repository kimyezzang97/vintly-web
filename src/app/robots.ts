import type { MetadataRoute } from "next";
import { getSiteUrl, isIndexingAllowed } from "@/lib/seo/siteConfig";

export default function robots(): MetadataRoute.Robots {
  const siteUrl = getSiteUrl();

  if (!isIndexingAllowed()) {
    return {
      rules: [
        {
          userAgent: "*",
          disallow: "/",
        },
      ],
    };
  }

  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/shops/", "/boards", "/youtube"],
        disallow: [
          "/admin",
          "/admin/",
          "/api/",
          "/actuator",
          "/mypage",
          "/mypage/",
          "/auth/",
          "/boards/new",
          "/grafana/",
        ],
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
