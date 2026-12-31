"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { useAuth } from "@/lib/auth/authStore";
import { consumeKakaoOAuthState } from "@/lib/auth/authService";

function KakaoCallbackHandler() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { loginWithKakao } = useAuth();
  const handledRef = useRef(false);

  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (handledRef.current) return;
    handledRef.current = true;

    const kakaoError = searchParams.get("error");
    if (kakaoError) {
      setErrorMessage(
        kakaoError === "access_denied"
          ? "카카오 로그인이 취소되었습니다."
          : "카카오 로그인 중 오류가 발생했습니다. 다시 시도해 주세요.",
      );
      return;
    }

    const code = searchParams.get("code")?.trim() ?? "";
    const state = searchParams.get("state");

    if (!code) {
      setErrorMessage("카카오 인가 코드가 전달되지 않았습니다.");
      return;
    }

    const stateCheck = consumeKakaoOAuthState(state);
    if (!stateCheck.valid) {
      setErrorMessage(
        "로그인 요청 검증에 실패했습니다. 로그인 화면에서 다시 시도해 주세요.",
      );
      return;
    }

    const redirectUri = `${window.location.origin}/auth/kakao/callback`;

    (async () => {
      const result = await loginWithKakao(code, redirectUri);
      if (result.ok) {
        router.replace(stateCheck.nextPath);
        return;
      }
      setErrorMessage(result.message);
    })();
  }, [loginWithKakao, router, searchParams]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--vintly-bg)] px-5 py-12">
      <div className="w-full max-w-[380px] rounded-3xl bg-[var(--vintly-surface)] p-7 text-center">
        <p className="text-xl font-black tracking-[0.18em] text-[var(--vintly-brand-brown)]">
          VINTLY
        </p>

        {errorMessage ? (
          <>
            <p
              role="alert"
              className="mt-4 text-sm leading-relaxed font-semibold text-[var(--vintly-danger)]"
            >
              {errorMessage}
            </p>
            <Link
              href="/auth/login"
              className="mt-6 inline-flex h-11 w-full items-center justify-center rounded-xl bg-[var(--vintly-dark-tag)] text-sm font-bold text-white transition hover:opacity-92"
            >
              로그인 화면으로 돌아가기
            </Link>
          </>
        ) : (
          <div className="mt-5 flex flex-col items-center gap-3">
            <div className="h-7 w-7 animate-spin rounded-full border-2 border-[var(--vintly-accent-tint)] border-t-[var(--vintly-accent)]" />
            <p className="text-sm font-semibold text-[var(--vintly-ink-secondary)]">
              카카오 로그인을 처리하고 있습니다...
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

export default function KakaoCallbackPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[var(--vintly-bg)]">
          <p className="text-xl font-black tracking-[0.18em] text-[var(--vintly-brand-brown)]">
            VINTLY
          </p>
        </div>
      }
    >
      <KakaoCallbackHandler />
    </Suspense>
  );
}
