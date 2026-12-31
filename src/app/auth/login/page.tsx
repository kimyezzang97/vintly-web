"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, EyeOff, Lock, Mail } from "lucide-react";
import { Suspense, useEffect, useState, type FormEvent } from "react";
import { LegalLinks } from "@/components/legal/LegalLinks";
import { apiClient, useAuth } from "@/lib/auth/authStore";
import {
  buildKakaoAuthorizeUrl,
  createKakaoOAuthState,
  fetchKakaoConfig,
  loadLastLoginEmail,
  sanitizeNextPath,
} from "@/lib/auth/authService";
import { MAX_EMAIL_LENGTH, validateEmail } from "@/lib/validation/validators";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, ready, login } = useAuth();

  const nextPath = sanitizeNextPath(searchParams.get("next"));
  const emailFromQuery = searchParams.get("email")?.trim() ?? "";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [obscurePassword, setObscurePassword] = useState(true);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [kakaoClientId, setKakaoClientId] = useState<string | null>(null);
  const [kakaoStarting, setKakaoStarting] = useState(false);

  useEffect(() => {
    let active = true;
    fetchKakaoConfig(apiClient).then((cfg) => {
      if (active && cfg.enabled && cfg.clientId) {
        setKakaoClientId(cfg.clientId);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (emailFromQuery) {
      setEmail(emailFromQuery);
      return;
    }
    const saved = loadLastLoginEmail();
    if (saved) {
      setEmail(saved);
    }
  }, [emailFromQuery]);

  // 이미 로그인된 사용자가 /auth/login에 진입하면 복귀 경로로 이동
  useEffect(() => {
    if (ready && user) {
      router.replace(nextPath);
    }
  }, [nextPath, ready, router, user]);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submitting) return;

    const nextEmailErr = validateEmail(email);
    // 로그인은 구형 비밀번호 계정 호환을 위해 빈 값만 검사
    const nextPasswordErr = password ? null : "비밀번호를 입력해 주세요.";

    setEmailError(nextEmailErr);
    setPasswordError(nextPasswordErr);
    setSubmitError(null);

    if (nextEmailErr || nextPasswordErr) return;

    setSubmitting(true);
    try {
      const result = await login(email, password);
      if (result.ok) {
        router.replace(nextPath);
        return;
      }
      setSubmitError(result.message);
    } finally {
      setSubmitting(false);
    }
  }

  function handleKakaoLogin() {
    if (!kakaoClientId || kakaoStarting || submitting) return;
    setKakaoStarting(true);
    const redirectUri = `${window.location.origin}/auth/kakao/callback`;
    const state = createKakaoOAuthState(nextPath);
    const authorizeUrl = buildKakaoAuthorizeUrl({
      clientId: kakaoClientId,
      redirectUri,
      state,
    });
    window.location.assign(authorizeUrl);
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--vintly-bg)] px-5 py-12">
      <div className="w-full max-w-[420px]">
        <div className="text-center">
          <Link
            href="/"
            className="inline-block text-3xl font-extrabold tracking-tight text-[var(--vintly-brand-brown)]"
          >
            VINTLY
          </Link>
          <p className="mt-2 text-sm text-[var(--vintly-ink-secondary)]">
            빈틀리 (Vintly) — 빈티지를 좋아하는 사람들을 위한 커뮤니티
          </p>
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-7 space-y-3.5">
          <div>
            <label
              htmlFor="login-email"
              className="mb-1.5 block text-xs font-semibold text-[var(--vintly-ink-secondary)]"
            >
              이메일
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-[18px] w-[18px] -translate-y-1/2 text-[var(--vintly-ink-muted)]" />
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                maxLength={MAX_EMAIL_LENGTH}
                placeholder="example@email.com"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value.replace(/\s+/g, ""));
                  if (emailError) setEmailError(null);
                  if (submitError) setSubmitError(null);
                }}
                disabled={submitting}
                aria-invalid={Boolean(emailError)}
                className="w-full rounded-xl border border-[#D4D0CC] bg-white py-3 pr-4 pl-10 text-sm text-[var(--vintly-ink)] placeholder:text-[var(--vintly-ink-muted)] transition outline-none focus:border-[var(--vintly-accent)] focus:ring-2 focus:ring-[var(--vintly-accent)]/15 disabled:bg-[var(--vintly-surface)]"
              />
            </div>
            {emailError ? (
              <p className="mt-1 text-xs font-medium text-[var(--vintly-danger)]">
                {emailError}
              </p>
            ) : null}
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="mb-1.5 block text-xs font-semibold text-[var(--vintly-ink-secondary)]"
            >
              비밀번호
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-[18px] w-[18px] -translate-y-1/2 text-[var(--vintly-ink-muted)]" />
              <input
                id="login-password"
                type={obscurePassword ? "password" : "text"}
                autoComplete="current-password"
                placeholder="비밀번호를 입력해 주세요"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (passwordError) setPasswordError(null);
                  if (submitError) setSubmitError(null);
                }}
                disabled={submitting}
                aria-invalid={Boolean(passwordError)}
                className="w-full rounded-xl border border-[#D4D0CC] bg-white py-3 pr-11 pl-10 text-sm text-[var(--vintly-ink)] placeholder:text-[var(--vintly-ink-muted)] transition outline-none focus:border-[var(--vintly-accent)] focus:ring-2 focus:ring-[var(--vintly-accent)]/15 disabled:bg-[var(--vintly-surface)]"
              />
              <button
                type="button"
                onClick={() => setObscurePassword((prev) => !prev)}
                aria-label={obscurePassword ? "비밀번호 보기" : "비밀번호 숨기기"}
                className="absolute top-1/2 right-3 -translate-y-1/2 rounded-lg p-1 text-[var(--vintly-ink-muted)] transition hover:text-[var(--vintly-ink)]"
              >
                {obscurePassword ? (
                  <Eye className="h-[18px] w-[18px]" />
                ) : (
                  <EyeOff className="h-[18px] w-[18px]" />
                )}
              </button>
            </div>
            {passwordError ? (
              <p className="mt-1 text-xs font-medium text-[var(--vintly-danger)]">
                {passwordError}
              </p>
            ) : null}
          </div>

          {submitError ? (
            <div
              role="alert"
              className="rounded-xl border border-[var(--vintly-danger)]/25 bg-[#FDF3F2] px-3.5 py-2.5 text-xs leading-relaxed font-medium text-[var(--vintly-danger)]"
            >
              {submitError}
            </div>
          ) : null}

          <div className="pt-1.5 space-y-2.5">
            <button
              type="submit"
              disabled={submitting}
              className="flex h-12 w-full items-center justify-center rounded-xl bg-[var(--vintly-dark-tag)] text-sm font-bold text-white transition hover:opacity-92 disabled:opacity-50"
            >
              {submitting ? (
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
              ) : (
                "로그인"
              )}
            </button>

            <Link
              href={
                nextPath !== "/"
                  ? `/auth/signup?next=${encodeURIComponent(nextPath)}`
                  : "/auth/signup"
              }
              className="flex h-12 w-full items-center justify-center rounded-xl border border-[var(--vintly-border)] bg-white text-sm font-bold text-[var(--vintly-ink)] transition hover:bg-[var(--vintly-surface)]"
            >
              회원가입
            </Link>
          </div>
        </form>

        {kakaoClientId ? (
          <div className="mt-5">
            <div className="relative flex items-center justify-center">
              <div className="h-px w-full bg-[var(--vintly-border)]" />
              <span className="shrink-0 bg-[var(--vintly-bg)] px-3 text-xs font-medium text-[var(--vintly-ink-muted)]">
                간편 로그인
              </span>
              <div className="h-px w-full bg-[var(--vintly-border)]" />
            </div>

            <button
              type="button"
              onClick={handleKakaoLogin}
              disabled={kakaoStarting || submitting}
              className="mt-4 flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#FEE500] text-sm font-bold text-[#191919] transition hover:brightness-97 active:scale-[0.99] disabled:opacity-60"
            >
              <svg
                viewBox="0 0 24 24"
                aria-hidden="true"
                className="h-[18px] w-[18px] fill-[#191919]"
              >
                <path d="M12 3C6.477 3 2 6.463 2 10.735c0 2.747 1.823 5.158 4.573 6.528l-1.168 4.294a.42.42 0 0 0 .642.456l4.985-3.314c.318.03.64.046.968.046 5.523 0 10-3.463 10-7.735C22 6.463 17.523 3 12 3z" />
              </svg>
              <span>
                {kakaoStarting ? "카카오로 이동 중..." : "카카오로 시작하기"}
              </span>
            </button>
          </div>
        ) : null}

        <div className="mt-5 flex flex-col items-center gap-3">
          <Link
            href="/"
            className="text-xs font-semibold text-[var(--vintly-ink-muted)] transition hover:text-[var(--vintly-accent)]"
          >
            로그인 없이 둘러보기
          </Link>
          <LegalLinks align="center" />
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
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
      <LoginForm />
    </Suspense>
  );
}
