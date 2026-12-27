import { PageHeader, HangerEmptyState } from "@/components/ui/VintlyPrimitives";

export default function HomePage() {
  return (
    <div className="mx-auto max-w-6xl lg:px-6">
      <PageHeader
        title="빈티지 샵"
        trailing={
          <span className="pb-0.5 text-sm font-semibold text-[var(--vintly-ink-muted)]">
            <strong className="text-[22px] font-extrabold tabular-nums text-[var(--vintly-accent)]">
              0
            </strong>{" "}
            곳
          </span>
        }
      />
      <div className="px-5 lg:px-0">
        <div className="rounded-[24px] bg-[var(--vintly-surface)] p-8">
          <HangerEmptyState message="Phase 2에서 네이버 지도와 빈티지 샵 탐색 화면이 연결됩니다." />
        </div>
      </div>
    </div>
  );
}
