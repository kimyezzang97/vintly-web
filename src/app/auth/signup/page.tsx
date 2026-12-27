"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { CheckCircle2, Eye, EyeOff, Lock, Mail, User } from "lucide-react";
import { Suspense, useEffect, useState, type FormEvent } from "react";
import { LegalLinks } from "@/components/legal/LegalLinks";
import { apiClient, useAuth } from "@/lib/auth/authStore";
import {
  checkEmailAvailable,
  checkNicknameAvailable,
  joinMember,
  sanitizeNextPath,
  saveLastLoginEmail,
} from "@/lib/auth/authService";
import {
  MAX_EMAIL_LENGTH,
  MAX_NICKNAME_LENGTH,
  MAX_PASSWORD_LENGTH,
  PASSWORD_REGEX,
  validateEmail,
  validateNickname,
  validatePassword,
} from "@/lib/validation/validators";

type CheckState =
  | { status: "idle" }
  | { status: "checking" }
  | { status: "available"; message: string }
  | { status: "taken"; message: string }
  | { status: "error"; message: string };

function SignUpForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, ready } = useAuth();
  const nextPath = sanitizeNextPath(searchParams.get("next"));

  const [nickname, setNickname] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [obscurePassword, setObscurePassword] = useState(true);
  const [obscurePasswordConfirm, setObscurePasswordConfirm] = useState(true);
  const [hasAcceptedTerms, setHasAcceptedTerms] = useState(false);

  const [nicknameCheck, setNicknameCheck] = useState<CheckState>({ status: "idle" });
  const [emailCheck, setEmailCheck] = useState<CheckState>({ status: "idle" });

  const [nicknameError, setNicknameError] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordConfirmError, setPasswordConfirmError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [completedEmail, setCompletedEmail] = useState<string | null>(null);

  useEffect(() => {
    if (ready && user) {
      router.replace(nextPath);
    }
  }, [nextPath, ready, router, user]);

  async function handleCheckNickname(): Promise<boolean> {
    const err = validateNickname(nickname);
    setNicknameError(err);
    if (err) {
      setNicknameCheck({ status: "idle" });
      return false;
    }

    setNicknameCheck({ status: "checking" });
    const res = await checkNicknameAvailable(apiClient, nickname);
    setNicknameCheck(res);
    if (res.status === "available") {
      return true;
    }
    setNicknameError(res.message);
    return false;
  }

  async function handleCheckEmail(): Promise<boolean> {
    const err = validateEmail(email);
    setEmailError(err);
    if (err) {
      setEmailCheck({ status: "idle" });
      return false;
    }

    setEmailCheck({ status: "checking" });
    const res = await checkEmailAvailable(apiClient, email);
    setEmailCheck(res);
    if (res.status === "available") {
      return true;
    }
    setEmailError(res.message);
    return false;
  }

  function validatePasswordConfirmValue(value: string): string | null {
    if (!value) return "비밀번호 확인을 입력해 주세요.";
    if (!PASSWORD_REGEX.test(password)) {
      return "비밀번호 조건을 먼저 확인해 주세요.";
    }
    if (value !== password) {
      return "비밀번호가 일치하지 않습니다.";
    }
    return null;
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submitting || !hasAcceptedTerms) return;

    const nickErr = validateNickname(nickname);
    const mailErr = validateEmail(email);
    const passErr = validatePassword(password);
    const confirmErr = validatePasswordConfirmValue(passwordConfirm);

    setNicknameError(nickErr);
    setEmailError(mailErr);
    setPasswordError(passErr);
    setPasswordConfirmError(confirmErr);
    setSubmitError(null);

    if (nickErr || mailErr || passErr || confirmErr) return;

    setSubmitting(true);
    try {
      // 중복 확인을 아직 하지 않았거나 오류 상태였다면 제출 직전 자동 확인
      if (nicknameCheck.status !== "available") {
        const nickOk = await handleCheckNickname();
        if (!nickOk) return;
      }
      if (emailCheck.status !== "available") {
        const emailOk = await handleCheckEmail();
        if (!emailOk) return;
      }

      const result = await joinMember(apiClient, {
        nickname,
        email,
        password,
      });

      if (result.ok) {
        const normalizedEmail = email.trim();
        saveLastLoginEmail(normalizedEmail);
        setCompletedEmail(normalizedEmail);
        return;
      }

      setSubmitError(result.message);
    } finally {
      setSubmitting(false);
    }
  }

  if (completedEmail) {
    const loginHref = `/auth/login?email=${encodeURIComponent(completedEmail)}${
      nextPath !== "/" ? `&next=${encodeURIComponent(nextPath)}` : ""
    }`;

    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--vintly-bg)] px-5 py-12">
        <div className="w-full max-w-[420px] rounded-3xl border border-[var(--vintly-border)] bg-white p-7 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--vintly-accent-tint)] text-[var(--vintly-accent)]">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-xl font-extrabold text-[var(--vintly-ink)]">
            회원가입 완료
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-[var(--vintly-ink-secondary)]">
            <span className="font-bold text-[var(--vintly-ink)]">
              {completedEmail}
            </span>
            으로 인증 메일을 발송했습니다.
            <br />
            이메일 인증을 완료한 뒤 로그인해 주세요.
          </p>
          <p className="mt-3 rounded-xl bg-[var(--vintly-surface)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--vintly-ink-muted)]">
            메일이 보이지 않으면 스팸함 또는 프로모션함을 확인해 주세요.
          </p>
          <Link
            href={loginHref}
            className="mt-6 flex h-12 w-full items-center justify-center rounded-xl bg-[var(--vintly-dark-tag)] text-sm font-bold text-white transition hover:opacity-92"
          >
            로그인 화면으로 이동
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--vintly-bg)] px-5 py-10">
      <div className="w-full max-w-[420px]">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[var(--vintly-brand-brown)]">
            VINTLY 시작하기
          </h1>
          <p className="mt-1.5 text-sm text-[var(--vintly-ink-secondary)]">
            기본 정보를 입력하고 이메일 인증을 완료해 주세요.
          </p>
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-3.5">
          {/* 닉네임 + 중복 확인 */}
          <div>
            <label
              htmlFor="signup-nickname"
              className="mb-1.5 block text-xs font-semibold text-[var(--vintly-ink-secondary)]"
            >
              닉네임
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <User className="pointer-events-none absolute top-1/2 left-3.5 h-[18px] w-[18px] -translate-y-1/2 text-[var(--vintly-ink-muted)]" />
                <input
                  id="signup-nickname"
                  type="text"
                  autoComplete="nickname"
                  maxLength={MAX_NICKNAME_LENGTH}
                  placeholder="예) vintlylover"
                  value={nickname}
                  onChange={(e) => {
                    setNickname(e.target.value.replace(/\s+/g, ""));
                    setNicknameCheck({ status: "idle" });
                    if (nicknameError) setNicknameError(null);
                    if (submitError) setSubmitError(null);
                  }}
                  disabled={submitting}
                  aria-invalid={Boolean(nicknameError)}
                  className="w-full rounded-xl border border-[#D4D0CC] bg-white py-3 pr-3.5 pl-10 text-sm text-[var(--vintly-ink)] placeholder:text-[var(--vintly-ink-muted)] transition outline-none focus:border-[var(--vintly-accent)] focus:ring-2 focus:ring-[var(--vintly-accent)]/15 disabled:bg-[var(--vintly-surface)]"
                />
              </div>
              <button
                type="button"
                onClick={handleCheckNickname}
                disabled={submitting || nicknameCheck.status === "checking"}
                className="shrink-0 rounded-xl border border-[var(--vintly-border)] bg-[var(--vintly-surface)] px-3.5 text-xs font-bold text-[var(--vintly-ink)] transition hover:bg-[var(--vintly-surface-muted)] disabled:opacity-50"
              >
                {nicknameCheck.status === "checking" ? "확인중..." : "중복 확인"}
              </button>
            </div>
            {nicknameError ? (
              <p className="mt-1 text-xs font-medium text-[var(--vintly-danger)]">
                {nicknameError}
              </p>
            ) : nicknameCheck.status === "available" ? (
              <p className="mt-1 text-xs font-semibold text-[var(--vintly-accent)]">
                {nicknameCheck.message}
              </p>
            ) : (
              <p className="mt-1 text-xs text-[var(--vintly-ink-muted)]">
                한글/영문/숫자/_/- 2~10자
              </p>
            )}
          </div>

          {/* 이메일 + 중복 확인 */}
          <div>
            <label
              htmlFor="signup-email"
              className="mb-1.5 block text-xs font-semibold text-[var(--vintly-ink-secondary)]"
            >
              이메일
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-[18px] w-[18px] -translate-y-1/2 text-[var(--vintly-ink-muted)]" />
                <input
                  id="signup-email"
                  type="email"
                  autoComplete="email"
                  maxLength={MAX_EMAIL_LENGTH}
                  placeholder="example@email.com"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value.replace(/\s+/g, ""));
                    setEmailCheck({ status: "idle" });
                    if (emailError) setEmailError(null);
                    if (submitError) setSubmitError(null);
                  }}
                  disabled={submitting}
                  aria-invalid={Boolean(emailError)}
                  className="w-full rounded-xl border border-[#D4D0CC] bg-white py-3 pr-3.5 pl-10 text-sm text-[var(--vintly-ink)] placeholder:text-[var(--vintly-ink-muted)] transition outline-none focus:border-[var(--vintly-accent)] focus:ring-2 focus:ring-[var(--vintly-accent)]/15 disabled:bg-[var(--vintly-surface)]"
                />
              </div>
              <button
                type="button"
                onClick={handleCheckEmail}
                disabled={submitting || emailCheck.status === "checking"}
                className="shrink-0 rounded-xl border border-[var(--vintly-border)] bg-[var(--vintly-surface)] px-3.5 text-xs font-bold text-[var(--vintly-ink)] transition hover:bg-[var(--vintly-surface-muted)] disabled:opacity-50"
              >
                {emailCheck.status === "checking" ? "확인중..." : "중복 확인"}
              </button>
            </div>
            {emailError ? (
              <p className="mt-1 text-xs font-medium text-[var(--vintly-danger)]">
                {emailError}
              </p>
            ) : emailCheck.status === "available" ? (
              <p className="mt-1 text-xs font-semibold text-[var(--vintly-accent)]">
                {emailCheck.message}
              </p>
            ) : null}
          </div>

          {/* 비밀번호 */}
          <div>
            <label
              htmlFor="signup-password"
              className="mb-1.5 block text-xs font-semibold text-[var(--vintly-ink-secondary)]"
            >
              비밀번호
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-[18px] w-[18px] -translate-y-1/2 text-[var(--vintly-ink-muted)]" />
              <input
                id="signup-password"
                type={obscurePassword ? "password" : "text"}
                autoComplete="new-password"
                maxLength={MAX_PASSWORD_LENGTH}
                placeholder="영문/숫자/특수문자 포함 8~20자"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value.replace(/\s+/g, ""));
                  if (passwordError) setPasswordError(null);
                  if (passwordConfirmError) setPasswordConfirmError(null);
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
            ) : (
              <p className="mt-1 text-xs text-[var(--vintly-ink-muted)]">
                영문/숫자/특수문자 포함 8~20자 (공백·한글 제외)
              </p>
            )}
          </div>

          {/* 비밀번호 확인 */}
          <div>
            <label
              htmlFor="signup-password-confirm"
              className="mb-1.5 block text-xs font-semibold text-[var(--vintly-ink-secondary)]"
            >
              비밀번호 확인
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-[18px] w-[18px] -translate-y-1/2 text-[var(--vintly-ink-muted)]" />
              <input
                id="signup-password-confirm"
                type={obscurePasswordConfirm ? "password" : "text"}
                autoComplete="new-password"
                maxLength={MAX_PASSWORD_LENGTH}
                placeholder="비밀번호를 한 번 더 입력해 주세요"
                value={passwordConfirm}
                onChange={(e) => {
                  setPasswordConfirm(e.target.value.replace(/\s+/g, ""));
                  if (passwordConfirmError) setPasswordConfirmError(null);
                  if (submitError) setSubmitError(null);
                }}
                disabled={submitting}
                aria-invalid={Boolean(passwordConfirmError)}
                className="w-full rounded-xl border border-[#D4D0CC] bg-white py-3 pr-11 pl-10 text-sm text-[var(--vintly-ink)] placeholder:text-[var(--vintly-ink-muted)] transition outline-none focus:border-[var(--vintly-accent)] focus:ring-2 focus:ring-[var(--vintly-accent)]/15 disabled:bg-[var(--vintly-surface)]"
              />
              <button
                type="button"
                onClick={() => setObscurePasswordConfirm((prev) => !prev)}
                aria-label={
                  obscurePasswordConfirm
                    ? "비밀번호 확인 보기"
                    : "비밀번호 확인 숨기기"
                }
                className="absolute top-1/2 right-3 -translate-y-1/2 rounded-lg p-1 text-[var(--vintly-ink-muted)] transition hover:text-[var(--vintly-ink)]"
              >
                {obscurePasswordConfirm ? (
                  <Eye className="h-[18px] w-[18px]" />
                ) : (
                  <EyeOff className="h-[18px] w-[18px]" />
                )}
              </button>
            </div>
            {passwordConfirmError ? (
              <p className="mt-1 text-xs font-medium text-[var(--vintly-danger)]">
                {passwordConfirmError}
              </p>
            ) : null}
          </div>

          {/* 약관 동의 박스 (앱 SignUpScreen과 동일한 구성) */}
          <div
            className={`overflow-hidden rounded-2xl border bg-white transition ${
              hasAcceptedTerms
                ? "border-[var(--vintly-accent)]"
                : "border-[var(--vintly-border)]"
            }`}
          >
            <label className="flex cursor-pointer items-start gap-3 px-4 py-3.5">
              <input
                type="checkbox"
                checked={hasAcceptedTerms}
                onChange={(e) => setHasAcceptedTerms(e.target.checked)}
                disabled={submitting}
                className="mt-0.5 h-4 w-4 rounded accent-[var(--vintly-accent)]"
              />
              <span>
                <span className="block text-sm font-bold text-[var(--vintly-ink)]">
                  필수 항목에 모두 동의합니다.
                </span>
                <span className="mt-0.5 block text-xs text-[var(--vintly-ink-secondary)]">
                  만 14세 이상임을 확인합니다.
                </span>
              </span>
            </label>
            <div className="border-t border-[var(--vintly-border)] px-4 py-2.5">
              <LegalLinks align="left" />
            </div>
          </div>

          {submitError ? (
            <div
              role="alert"
              className="rounded-xl border border-[var(--vintly-danger)]/25 bg-[#FDF3F2] px-3.5 py-2.5 text-xs leading-relaxed font-medium text-[var(--vintly-danger)]"
            >
              {submitError}
            </div>
          ) : null}

          <div className="pt-1 space-y-2.5">
            <button
              type="submit"
              disabled={submitting || !hasAcceptedTerms}
              className="flex h-12 w-full items-center justify-center rounded-xl bg-[var(--vintly-dark-tag)] text-sm font-bold text-white transition hover:opacity-92 disabled:opacity-40"
            >
              {submitting ? (
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
              ) : (
                "회원가입"
              )}
            </button>

            <Link
              href={
                nextPath !== "/"
                  ? `/auth/login?next=${encodeURIComponent(nextPath)}`
                  : "/auth/login"
              }
              className="flex h-10 w-full items-center justify-center text-xs font-semibold text-[var(--vintly-ink-secondary)] transition hover:text-[var(--vintly-accent)]"
            >
              이미 계정이 있어요. 로그인
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function SignUpPage() {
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
      <SignUpForm />
    </Suspense>
  );
}
