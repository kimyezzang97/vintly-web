"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Camera, FileText, LogOut, PlaySquare, Store, User } from "lucide-react";
import { useState, type ReactNode } from "react";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { useAuth } from "@/lib/auth/authStore";

const NAV_ITEMS = [
  { href: "/", label: "빈티지샵", icon: Store, match: (p: string) => p === "/" || p.startsWith("/shops") },
  { href: "/feed", label: "피드", icon: Camera, match: (p: string) => p.startsWith("/feed") || p.startsWith("/users") },
  { href: "/boards", label: "커뮤니티", icon: FileText, match: (p: string) => p.startsWith("/boards") },
  { href: "/youtube", label: "YouTube", icon: PlaySquare, match: (p: string) => p.startsWith("/youtube") },
  { href: "/mypage", label: "마이", icon: User, match: (p: string) => p.startsWith("/mypage") },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? "/";
  const router = useRouter();
  const { user, ready, logout } = useAuth();
  const [loggingOut, setLoggingOut] = useState(false);
  const isAuthRoute = pathname.startsWith("/auth");

  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await logout();
      router.push("/");
    } finally {
      setLoggingOut(false);
    }
  }

  if (isAuthRoute) {
    return <main className="min-h-screen bg-[var(--vintly-bg)]">{children}</main>;
  }

  return (
    <div className="flex min-h-screen flex-col bg-[var(--vintly-bg)]">
      {/* PC 상단 내비게이션 바 */}
      <header className="sticky top-0 z-30 hidden border-b border-[var(--vintly-border)] bg-[var(--vintly-bg)]/95 backdrop-blur lg:block">
        <div className="mx-auto grid h-16 max-w-6xl grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-4 px-6">
          <Link
            href="/"
            className="flex items-baseline gap-1.5 justify-self-start"
          >
            <span className="text-lg font-black tracking-[0.2em] text-[var(--vintly-wordmark)]">
              VINTLY
            </span>
            <span className="text-xs font-bold tracking-[-0.02em] text-[var(--vintly-ink-muted)]">
              빈틀리
            </span>
          </Link>

          <nav
            className="flex items-center justify-center gap-1.5 justify-self-center"
            aria-label="주요 메뉴"
          >
            {NAV_ITEMS.map(({ href, label, icon: Icon, match }) => {
              const active = match(pathname);
              return (
                <Link
                  key={href}
                  href={href}
                  className={`flex items-center gap-2 whitespace-nowrap rounded-full px-4 py-2 text-sm transition ${
                    active
                      ? "bg-[var(--vintly-accent-tint)] font-extrabold text-[var(--vintly-accent)]"
                      : "font-semibold text-[var(--vintly-ink-secondary)] hover:bg-[var(--vintly-surface)]"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="flex min-w-0 items-center justify-end gap-2.5 justify-self-end">
            {!ready ? (
              <div className="h-9 w-24 animate-pulse rounded-full bg-[var(--vintly-surface)]" />
            ) : user ? (
              <>
                <Link
                  href="/mypage"
                  className="flex min-w-0 items-center gap-2 rounded-full bg-[var(--vintly-surface)] px-3.5 py-1.5 text-sm font-bold text-[var(--vintly-ink)] transition hover:bg-[var(--vintly-surface-muted)]"
                >
                  <UserAvatar
                    nickname={user.nickname}
                    profileImgPath={user.profileImgPath}
                    sizeClass="h-6 w-6"
                    textClass="text-xs"
                  />
                  <span className="max-w-[120px] truncate">{user.nickname}</span>
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={loggingOut}
                  className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-[var(--vintly-border)] px-3.5 py-1.5 text-xs font-semibold text-[var(--vintly-ink-secondary)] transition hover:bg-[var(--vintly-surface)] disabled:opacity-50"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>{loggingOut ? "로그아웃 중..." : "로그아웃"}</span>
                </button>
              </>
            ) : (
              <Link
                href="/auth/login"
                className="shrink-0 whitespace-nowrap rounded-full bg-[var(--vintly-dark-tag)] px-5 py-2 text-sm font-bold text-white transition hover:opacity-90"
              >
                로그인
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* 본문 영역 (모바일은 하단 탭 바 높이만큼 하단 패딩 확보) */}
      <main className="flex-1 pb-[72px] lg:pb-0">{children}</main>

      {/* 모바일 하단 5탭 바 */}
      <nav
        aria-label="하단 메뉴"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-[#F0F0F2] bg-[var(--vintly-bg)] lg:hidden"
      >
        <div className="grid h-[70px] grid-cols-5">
          {NAV_ITEMS.map(({ href, label, icon: Icon, match }) => {
            const active = match(pathname);
            return (
              <Link
                key={href}
                href={href}
                className="flex flex-col items-center justify-center gap-1"
              >
                <span
                  className={`flex h-8 w-12 items-center justify-center rounded-2xl transition-colors ${
                    active ? "bg-[var(--vintly-accent-tint)]" : "bg-transparent"
                  }`}
                >
                  <Icon
                    className={`h-[21px] w-[21px] ${
                      active
                        ? "text-[var(--vintly-accent)]"
                        : "text-[var(--vintly-ink-muted)]"
                    }`}
                  />
                </span>
                <span
                  className={`text-[11.5px] tracking-[-0.02em] ${
                    active
                      ? "font-extrabold text-[var(--vintly-ink)]"
                      : "font-medium text-[var(--vintly-ink-muted)]"
                  }`}
                >
                  {label}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
