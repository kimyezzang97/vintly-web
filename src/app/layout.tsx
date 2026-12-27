import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AuthProvider } from "@/lib/auth/authStore";
import { AppShell } from "@/components/layout/AppShell";
import { getSiteUrl } from "@/lib/seo/siteConfig";
import "./globals.css";

const siteUrl = getSiteUrl();

const SITE_TITLE = "Vintly(빈틀리) — 빈티지 샵 지도 & 빈티지 커뮤니티";
const SITE_DESCRIPTION =
  "빈틀리(Vintly)는 전국 빈티지 샵 위치와 매장 정보를 지도에서 한눈에 찾고, 방문 후기·코디·게시글로 소통하는 빈티지 커뮤니티 플랫폼입니다.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  applicationName: "Vintly(빈틀리)",
  title: {
    default: SITE_TITLE,
    template: "%s | Vintly(빈틀리)",
  },
  description: SITE_DESCRIPTION,
  keywords: [
    "빈틀리",
    "Vintly",
    "vintly",
    "빈티지 커뮤니티",
    "빈티지 샵",
    "빈티지샵 지도",
    "빈티지 매장",
    "빈티지 패션",
    "서울 빈티지샵",
    "구제샵",
  ],
  alternates: {
    canonical: "/",
  },
  verification: {
    other: {
      "naver-site-verification": "e38a1456885f40d93bf15f4861e8121f6feb073c",
    },
  },
  openGraph: {
    type: "website",
    locale: "ko_KR",
    siteName: "Vintly(빈틀리)",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    url: "/",
  },
  twitter: {
    card: "summary",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
  },
};

const websiteJsonLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: "Vintly(빈틀리)",
  alternateName: ["Vintly", "빈틀리", "빈티지 커뮤니티 Vintly"],
  url: siteUrl,
  description: SITE_DESCRIPTION,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ko">
      <body>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteJsonLd) }}
        />
        <AuthProvider>
          <AppShell>{children}</AppShell>
        </AuthProvider>
      </body>
    </html>
  );
}
