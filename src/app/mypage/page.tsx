import { PageHeader, StitchedDarkCard } from "@/components/ui/VintlyPrimitives";

export default function MyPage() {
  return (
    <div className="mx-auto max-w-2xl lg:px-6">
      <PageHeader title="마이" />
      <div className="px-5 lg:px-0">
        <StitchedDarkCard>
          <div className="flex items-center gap-4 px-2 py-2">
            <div className="flex h-13 w-13 items-center justify-center rounded-full bg-white text-xl font-black text-[var(--vintly-dark-tag)]">
              V
            </div>
            <div>
              <p className="text-lg font-extrabold">로그인이 필요합니다</p>
              <p className="text-xs text-[var(--vintly-dark-muted)]">
                Phase 1·4에서 계정 관리 및 신고·차단 기능이 연결됩니다.
              </p>
            </div>
          </div>
        </StitchedDarkCard>
      </div>
    </div>
  );
}
