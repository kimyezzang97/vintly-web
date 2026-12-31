import type { ReactNode } from "react";

interface StitchedDarkCardProps {
  children: ReactNode;
  className?: string;
  onClick?: () => void;
}

/**
 * 시안4 시그니처 다크 에스프레소(#261E1B) + 내부 점선 스티치 카드.
 * 지도 프리뷰 카드 및 마이페이지 프로필 카드에 공용 사용.
 */
export function StitchedDarkCard({
  children,
  className = "",
  onClick,
}: StitchedDarkCardProps) {
  const inner = (
    <div className="relative w-full rounded-[22px] bg-[var(--vintly-dark-tag)] p-4 text-white">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-[7px] rounded-[16px] border border-dashed border-white/30"
      />
      <div className="relative z-10">{children}</div>
    </div>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={`block w-full cursor-pointer text-left transition-transform active:scale-[0.99] ${className}`}
      >
        {inner}
      </button>
    );
  }

  return <div className={className}>{inner}</div>;
}

interface PageHeaderProps {
  title: string;
  trailing?: ReactNode;
  className?: string;
  showWordmark?: boolean;
}

/**
 * 주요 탭 공통 헤더: 선택적 캐러멜 브라운(#A96F3D) VINTLY 워드마크 + 굵은 타이틀.
 */
export function PageHeader({
  title,
  trailing,
  className = "",
  showWordmark = true,
}: PageHeaderProps) {
  return (
    <header
      className={`flex items-end justify-between gap-3 bg-[var(--vintly-bg)] px-5 pb-4 pt-5 lg:px-0 ${className}`}
    >
      <div className="min-w-0">
        {showWordmark ? (
          <p className="flex items-baseline gap-1.5">
            <span className="text-[13px] font-extrabold tracking-[0.2em] text-[var(--vintly-wordmark)]">
              VINTLY
            </span>
            <span className="text-[11px] font-bold tracking-[-0.02em] text-[var(--vintly-ink-muted)]">
              빈틀리
            </span>
          </p>
        ) : null}
        <h1
          className={`${showWordmark ? "mt-1 " : ""}text-[27px] font-black leading-tight tracking-[-0.03em] text-[var(--vintly-ink)]`}
        >
          {title}
        </h1>
      </div>
      {trailing ? <div className="shrink-0">{trailing}</div> : null}
    </header>
  );
}

export function DashedDivider({ className = "" }: { className?: string }) {
  return (
    <hr
      className={`w-full border-0 border-t border-dashed border-[var(--vintly-dashed)] ${className}`}
    />
  );
}

/**
 * 시안4 미니멀 옷걸이 라인 일러스트 빈 상태 (댓글 0건·빈 목록 공용).
 */
export function HangerEmptyState({
  message = "아직 댓글이 없습니다.",
  className = "",
}: {
  message?: string;
  className?: string;
}) {
  return (
    <div
      className={`flex flex-col items-center justify-center py-12 text-center ${className}`}
    >
      <svg
        width="88"
        height="52"
        viewBox="0 0 88 52"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M38.5 9a5.5 5.5 0 0 1 11 0c0 3.5-2.5 5.5-5.5 7.5v4"
          stroke="var(--vintly-illustration-line)"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M44 20.5 80 43c3 1.9 1.7 5-2 5H10c-3.7 0-5-3.1-2-5l36-22.5Z"
          stroke="var(--vintly-illustration-line)"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <p className="mt-4 text-sm font-medium text-[var(--vintly-ink-secondary)]">
        {message}
      </p>
    </div>
  );
}

/**
 * 시안4 커뮤니티 빈/소수 게시글 행거 일러스트 (스웨이드 카멜 #B08968 재킷 + 빈 옷걸이 2개).
 */
export function RackEmptyIllustration({
  title = "빈 옷걸이가 남아 있어요",
  subtitle = "다녀온 샵 이야기를 걸어주세요",
  className = "",
}: {
  title?: string;
  subtitle?: string;
  className?: string;
}) {
  return (
    <div
      className={`flex flex-col items-center justify-center py-10 text-center ${className}`}
    >
      <svg
        width="210"
        height="132"
        viewBox="0 0 210 132"
        fill="none"
        aria-hidden="true"
      >
        {/* 행거 프레임 */}
        <path
          d="M8 10h194M29 10v114M8 124h42M181 10v114M160 124h42"
          stroke="var(--vintly-illustration-line)"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        {/* 좌측 재킷 옷걸이 */}
        <path
          d="M76 10v12m0 0-18 13m18-13 18 13"
          stroke="var(--vintly-illustration-line)"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        {/* 스웨이드 카멜 빈티지 재킷 */}
        <path
          d="M68 29 48 40 38 82l13 4 6-26v44h38V60l6 26 13-4-10-42-20-11c-5 5-11 5-16 0Z"
          fill="var(--vintly-camel)"
        />
        {/* 중앙 스티치 & 포켓 점선 */}
        <line
          x1="76"
          y1="37"
          x2="76"
          y2="101"
          stroke="#FFFFFF"
          strokeWidth="1.6"
          strokeDasharray="4.5 4"
          strokeLinecap="round"
        />
        <rect
          x="81"
          y="54"
          width="10"
          height="12"
          stroke="#FFFFFF"
          strokeWidth="1.5"
          strokeDasharray="3 2.5"
        />
        {/* 빈 옷걸이 2개 */}
        <path
          d="M130 10v12m0 0 16 17h-32l16-17Z"
          stroke="var(--vintly-illustration-line)"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M155 10v12m0 0 16 17h-32l16-17Z"
          stroke="var(--vintly-illustration-line)"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <p className="mt-5 text-[17px] font-extrabold tracking-[-0.02em] text-[var(--vintly-ink)]">
        {title}
      </p>
      <p className="mt-1.5 text-sm font-medium text-[var(--vintly-ink-muted)]">
        {subtitle}
      </p>
    </div>
  );
}
