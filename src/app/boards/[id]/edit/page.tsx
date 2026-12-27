import type { Metadata } from "next";
import Link from "next/link";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { BoardEditLoader } from "@/components/boards/BoardEditLoader";
import { HangerEmptyState } from "@/components/ui/VintlyPrimitives";

export const metadata: Metadata = {
  title: "게시글 수정",
  robots: { index: false, follow: false },
};

export default async function EditBoardPage({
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
          커뮤니티로 돌아가기
        </Link>
      </div>
    );
  }

  return (
    <RequireAuth>
      <BoardEditLoader boardId={boardId} />
    </RequireAuth>
  );
}
