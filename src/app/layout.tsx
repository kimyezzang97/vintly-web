import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AuthProvider } from "@/lib/auth/authStore";
import { AppShell } from "@/components/layout/AppShell";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Vintly — 빈티지 샵 & 커뮤니티",
    template: "%s | Vintly",
  },
  description:
    "빈티지 숍 위치·정보를 지도에서 찾고, 좋아요·댓글·게시글로 소통하는 빈티지 커뮤니티 플랫폼 Vintly",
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
