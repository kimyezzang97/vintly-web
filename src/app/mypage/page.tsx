"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { PageHeader, StitchedDarkCard } from "@/components/ui/VintlyPrimitives";
import { useAuth } from "@/lib/auth/authStore";

export default function MyPage() {
  const router = useRouter();
  const { user, ready, logout } = useAuth();
  const [loggingOut, setLoggingOut] = useState(false);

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

  return (
    <div className="mx-auto max-w-2xl pb-10 lg:px-6">
      <PageHeader title="마이" />
      <div className="px-5 lg:px-0">
        {!ready ? (
          <div className="h-[108px] animate-pulse rounded-[22px] bg-[var(--vintly-surface)]" />
        ) : user ? (
          <div className="space-y-6">
            <StitchedDarkCard>
              <div className="flex items-center gap-4 px-2 py-2">
                <div className="flex h-13 w-13 shrink-0 items-center justify-center rounded-full bg-white text-xl font-black text-[var(--vintly-dark-tag)]">
                  {(user.nickname || "?").slice(0, 1).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-lg font-extrabold">{user.nickname}</p>
                  <p className="truncate text-xs text-[var(--vintly-dark-muted)]">
                    {user.email}
                  </p>
                </div>
              </div>
            </StitchedDarkCard>

            <div className="rounded-[20px] bg-[var(--vintly-surface)] px-5 py-4 text-xs text-[var(--vintly-ink-secondary)]">
              Phase 4에서 닉네임·비밀번호 변경, 내 신고 내역, 차단 관리, 회원탈퇴 메뉴가 연결됩니다.
            </div>

            <div className="flex items-center justify-center gap-4 pt-2 text-xs font-semibold text-[var(--vintly-ink-secondary)]">
              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
                className="transition hover:text-[var(--vintly-ink)] disabled:opacity-50"
              >
                {loggingOut ? "로그아웃 중..." : "로그아웃"}
              </button>
            </div>
          </div>
        ) : (
          <StitchedDarkCard>
            <div className="flex flex-col gap-4 px-2 py-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-4">
                <div className="flex h-13 w-13 shrink-0 items-center justify-center rounded-full bg-white text-xl font-black text-[var(--vintly-dark-tag)]">
                  V
                </div>
                <div>
                  <p className="text-lg font-extrabold">로그인이 필요합니다</p>
                  <p className="text-xs text-[var(--vintly-dark-muted)]">
                    로그인하고 좋아요, 댓글, 커뮤니티 기능을 이용해 보세요.
                  </p>
                </div>
              </div>
              <Link
                href="/auth/login?next=/mypage"
                className="inline-flex h-10 shrink-0 items-center justify-center rounded-full bg-white px-5 text-xs font-extrabold text-[var(--vintly-dark-tag)] transition hover:opacity-90"
              >
                로그인하기
              </Link>
            </div>
          </StitchedDarkCard>
        )}
      </div>
    </div>
  );
}
