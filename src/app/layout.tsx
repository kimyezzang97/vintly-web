import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AuthProvider } from "@/lib/auth/authStore";
import { AppShell } from "@/components/layout/AppShell";
import { getSiteUrl } from "@/lib/seo/siteConfig";
import "./globals.css";

const siteUrl = getSiteUrl();

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Vintly — 빈티지 샵 & 커뮤니티",
    template: "%s | Vintly",
  },
  description:
    "전국 빈티지 숍 위치·정보를 지도에서 찾고, 좋아요·댓글·게시글로 소통하는 빈티지 커뮤니티 플랫폼 Vintly",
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
    siteName: "Vintly",
    title: "Vintly — 빈티지 샵 & 커뮤니티",
    description:
      "전국 빈티지 숍 위치·정보를 지도에서 찾고, 좋아요·댓글·게시글로 소통하는 빈티지 커뮤니티 플랫폼 Vintly",
    url: "/",
  },
  twitter: {
    card: "summary",
    title: "Vintly — 빈티지 샵 & 커뮤니티",
    description:
      "전국 빈티지 숍 위치·정보를 지도에서 찾고, 좋아요·댓글·게시글로 소통하는 빈티지 커뮤니티 플랫폼 Vintly",
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ko">
      <body>
        <AuthProvider>
          <AppShell>{children}</AppShell>
        </AuthProvider>
      </body>
    </html>
  );
}
