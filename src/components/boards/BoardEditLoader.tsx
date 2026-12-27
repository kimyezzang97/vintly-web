"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { BoardFormView } from "@/components/boards/BoardFormView";
import { HangerEmptyState } from "@/components/ui/VintlyPrimitives";
import { apiClient, useAuth } from "@/lib/auth/authStore";
import { fetchBoardDetail } from "@/lib/board/boardService";
import type { BoardDetail } from "@/lib/board/types";

export function BoardEditLoader({ boardId }: { boardId: number }) {
  const { user } = useAuth();
  const [detail, setDetail] = useState<BoardDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      const res = await fetchBoardDetail(apiClient, boardId);
      if (!active) return;
      if (res.ok) {
        setDetail(res.data);
      } else {
        setError(res.message);
      }
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [boardId]);

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl space-y-4 px-5 py-8">
        <div className="h-11 animate-pulse rounded-2xl bg-[var(--vintly-surface)]" />
        <div className="h-56 animate-pulse rounded-2xl bg-[var(--vintly-surface)]" />
      </div>
    );
  }

  if (error || !detail) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center px-5 text-center">
        <HangerEmptyState message={error || "게시글을 불러올 수 없습니다."} />
        <Link
          href="/boards"
          className="mt-2 rounded-full bg-[var(--vintly-dark-tag)] px-5 py-2.5 text-xs font-bold text-white"
        >
          커뮤니티로 돌아가기
        </Link>
      </div>
    );
  }

  if (user && user.memberId !== detail.memberId) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center px-5 text-center">
        <HangerEmptyState message="본인이 작성한 게시글만 수정할 수 있습니다." />
        <Link
          href={`/boards/${boardId}`}
          className="mt-2 rounded-full bg-[var(--vintly-dark-tag)] px-5 py-2.5 text-xs font-bold text-white"
        >
          게시글로 돌아가기
        </Link>
      </div>
    );
  }

  return (
    <BoardFormView
      mode="edit"
      boardId={boardId}
      initialTitle={detail.title}
      initialContent={detail.content}
      initialImages={detail.imgList}
    />
  );
}
