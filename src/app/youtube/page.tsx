import { PageHeader, HangerEmptyState } from "@/components/ui/VintlyPrimitives";

export default function YoutubePage() {
  return (
    <div className="mx-auto max-w-5xl lg:px-6">
      <PageHeader title="빈티지 YouTube" />
      <div className="px-5 lg:px-0">
        <HangerEmptyState message="Phase 4에서 빈티지 YouTube 추천 목록이 연결됩니다." />
      </div>
    </div>
  );
}
