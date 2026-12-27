import type { Metadata } from "next";
import Link from "next/link";
import { BoardDetailView } from "@/components/boards/BoardDetailView";
import { HangerEmptyState } from "@/components/ui/VintlyPrimitives";
import {
  buildBoardMetadata,
  fetchPublicBoardForSeo,
} from "@/lib/seo/siteConfig";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const boardId = Number(id);
  if (!Number.isInteger(boardId) || boardId <= 0) {
    return { title: "커뮤니티", robots: { index: false, follow: false } };
  }
  const board = await fetchPublicBoardForSeo(boardId);
  return buildBoardMetadata(boardId, board);
}

export default async function BoardDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const boardId = Number(id);

  if (!Number.isInteger(boardId) || boardId <= 0) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center px-5 text-center">
        <HangerEmptyState message="올바르지 않은 게시글 주소입니다." />
        <Link
          href="/boards"
          className="mt-2 rounded-full bg-[var(--vintly-dark-tag)] px-5 py-2.5 text-xs font-bold text-white"
        >
          커뮤니티 목록으로 돌아가기
        </Link>
      </div>
    );
  }

  return <BoardDetailView boardId={boardId} />;
}
