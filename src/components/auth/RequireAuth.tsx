"use client";

import { useEffect, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth/authStore";

interface RequireAuthProps {
  children: ReactNode;
}

/**
 * 인증이 필요한 페이지를 보호하는 클라이언트 가드.
 * 부팅 Silent Refresh가 끝날 때까지 대기한 뒤, 비로그인 상태면 /auth/login?next=... 로 이동합니다.
 */
export function RequireAuth({ children }: RequireAuthProps) {
  const { user, ready } = useAuth();
  const router = useRouter();
  const pathname = usePathname() ?? "/";

  useEffect(() => {
    if (!ready || user) return;
    const search = typeof window !== "undefined" ? window.location.search : "";
    const nextPath = search ? `${pathname}${search}` : pathname;
    router.replace(`/auth/login?next=${encodeURIComponent(nextPath)}`);
  }, [pathname, ready, router, user]);

  if (!ready || !user) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 px-5">
        <p className="text-xl font-black tracking-[0.18em] text-[var(--vintly-brand-brown)]">
          VINTLY
        </p>
        <div
          className="h-5 w-5 animate-spin rounded-full border-2 border-[var(--vintly-accent-tint)] border-t-[var(--vintly-accent)]"
          aria-label="인증 상태 확인 중"
        />
        <p className="text-xs text-[var(--vintly-ink-muted)]">
          {ready
            ? "로그인 페이지로 이동 중입니다..."
            : "로그인 상태를 확인하고 있습니다..."}
        </p>
      </div>
    );
  }

  return <>{children}</>;
}
