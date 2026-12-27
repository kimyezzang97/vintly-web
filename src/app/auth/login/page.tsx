import Link from "next/link";

export default function LoginPage() {
  return (
    <div className="flex min-h-screen items-center justify-center px-5 py-12">
      <div className="w-full max-w-[420px] text-center">
        <h1 className="text-3xl font-extrabold tracking-tight text-[var(--vintly-brand-brown)]">
          VINTLY
        </h1>
        <p className="mt-2 text-sm text-[var(--vintly-ink-secondary)]">
          빈티지를 좋아하는 사람들을 위한 커뮤니티
        </p>
        <p className="mt-8 text-sm text-[var(--vintly-ink-muted)]">
          Phase 1에서 로그인 폼이 구현됩니다.
        </p>
        <Link
          href="/"
          className="mt-6 inline-block rounded-full bg-[var(--vintly-dark-tag)] px-6 py-2.5 text-sm font-bold text-white"
        >
          홈으로 돌아가기
        </Link>
      </div>
    </div>
  );
}
