import Link from "next/link";

export default function SignUpPage() {
  return (
    <div className="flex min-h-screen items-center justify-center px-5 py-12">
      <div className="w-full max-w-[420px] text-center">
        <h1 className="text-2xl font-extrabold text-[var(--vintly-brand-brown)]">
          VINTLY 시작하기
        </h1>
        <p className="mt-2 text-sm text-[var(--vintly-ink-secondary)]">
          Phase 1에서 회원가입 폼이 구현됩니다.
        </p>
        <Link
          href="/auth/login"
          className="mt-6 inline-block rounded-full border border-[var(--vintly-border)] px-6 py-2.5 text-sm font-bold text-[var(--vintly-ink)]"
        >
          로그인으로 이동
        </Link>
      </div>
    </div>
  );
}
