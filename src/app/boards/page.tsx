import {
  PageHeader,
  RackEmptyIllustration,
} from "@/components/ui/VintlyPrimitives";

export default function BoardsPage() {
  return (
    <div className="mx-auto max-w-4xl lg:px-6">
      <PageHeader title="커뮤니티" />
      <div className="px-5 lg:px-0">
        <RackEmptyIllustration
          title="커뮤니티 준비 중"
          subtitle="Phase 3에서 게시글 목록·검색·작성 기능이 연결됩니다."
        />
      </div>
    </div>
  );
}
