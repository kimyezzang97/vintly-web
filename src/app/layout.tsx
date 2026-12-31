import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AuthProvider } from "@/lib/auth/authStore";
import { AppShell } from "@/components/layout/AppShell";
import {
  buildSiteJsonLd,
  getSiteUrl,
  SITE_BRAND_NAME,
  SITE_DESCRIPTION,
  SITE_TITLE,
} from "@/lib/seo/siteConfig";
import "./globals.css";

const siteUrl = getSiteUrl();
const googleSiteVerification =
  process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION?.trim() || undefined;

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  applicationName: SITE_BRAND_NAME,
  title: {
    default: SITE_TITLE,
    template: `%s | ${SITE_BRAND_NAME}`,
  },
  description: SITE_DESCRIPTION,
  keywords: [
    "빈틀리",
    "빈틀리 빈티지",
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
    google: googleSiteVerification,
    other: {
      "naver-site-verification": "e38a1456885f40d93bf15f4861e8121f6feb073c",
    },
  },
  openGraph: {
    type: "website",
    locale: "ko_KR",
    siteName: SITE_BRAND_NAME,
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

const siteJsonLd = buildSiteJsonLd(siteUrl);

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ko">
      <body>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(siteJsonLd) }}
        />
        <AuthProvider>
          <AppShell>{children}</AppShell>
        </AuthProvider>
      </body>
    </html>
  );
}
