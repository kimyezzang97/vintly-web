"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { HangerEmptyState } from "@/components/ui/VintlyPrimitives";
import { apiClient } from "@/lib/auth/authStore";
import { formatKoreanDateTime } from "@/lib/format/date";
import {
  fetchMyBlocks,
  unblockMember,
  type BlockedMemberItem,
} from "@/lib/moderation/moderationService";

export function MyBlocksView() {
  const router = useRouter();
  const [items, setItems] = useState<BlockedMemberItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [unblockingId, setUnblockingId] = useState<number | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 2400);
    return () => clearTimeout(timer);
  }, [toast]);

  const loadBlocks = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchMyBlocks(apiClient);
      if (res.ok) {
        setItems(res.data);
      } else if (res.authExpired) {
        router.replace("/auth/login?next=%2Fmypage%2Fblocks");
      } else {
        setError(res.message);
      }
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    void loadBlocks();
  }, [loadBlocks]);

  async function handleUnblock(member: BlockedMemberItem) {
    if (unblockingId !== null) return;
    setUnblockingId(member.memberId);
    try {
      const res = await unblockMember(apiClient, member.memberId);
      if (res.ok) {
        setItems((prev) =>
          prev.filter((item) => item.memberId !== member.memberId),
        );
        setToast(`${member.nickname}님 차단을 해제했습니다.`);
        return;
      }
      if (res.authExpired) {
        router.replace("/auth/login?next=%2Fmypage%2Fblocks");
        return;
      }
      setToast(res.message);
    } finally {
      setUnblockingId(null);
    }
  }

  return (
    <div className="min-h-screen bg-[var(--vintly-bg)] pb-14">
      <div className="sticky top-0 z-20 border-b border-[var(--vintly-border)]/70 bg-white/95 backdrop-blur lg:top-16">
        <div className="mx-auto flex h-13 max-w-2xl items-center justify-between px-4">
          <Link
            href="/mypage"
            className="inline-flex items-center gap-1.5 rounded-full py-1.5 pr-3 pl-1 text-sm font-bold text-[var(--vintly-ink)] transition hover:bg-[var(--vintly-surface)]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>차단 관리</span>
          </Link>
          <span className="text-xs font-bold tabular-nums text-[var(--vintly-accent)]">
            {items.length}명
          </span>
        </div>
      </div>

      <div className="mx-auto max-w-2xl px-5 pt-5 lg:px-1">
        {loading ? (
          <div className="space-y-3">
            {[0, 1, 2].map((idx) => (
              <div
                key={idx}
                className="h-[72px] animate-pulse rounded-[20px] bg-[var(--vintly-surface)]"
              />
            ))}
          </div>
        ) : error ? (
          <div className="rounded-[22px] bg-[var(--vintly-surface)] p-6 text-center">
            <p className="text-sm font-bold text-[var(--vintly-ink)]">{error}</p>
            <button
              type="button"
              onClick={() => void loadBlocks()}
              className="mt-3 rounded-full bg-[var(--vintly-dark-tag)] px-4 py-2 text-xs font-bold text-white"
            >
              다시 시도
            </button>
          </div>
        ) : items.length === 0 ? (
          <HangerEmptyState message="차단한 사용자가 없습니다." />
        ) : (
          <ul className="space-y-2.5">
            {items.map((member) => (
              <li
                key={member.memberId}
                className="flex items-center justify-between gap-3 rounded-[20px] bg-[var(--vintly-surface)] px-4 py-3.5"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--vintly-accent-tint)] text-sm font-extrabold text-[var(--vintly-accent)]">
                    {(member.nickname || "?").slice(0, 1).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-extrabold text-[var(--vintly-ink)]">
                      {member.nickname}
                    </p>
                    <p className="text-[11px] text-[var(--vintly-ink-muted)]">
                      차단일 {formatKoreanDateTime(member.createdAt)}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleUnblock(member)}
                  disabled={unblockingId === member.memberId}
                  className="shrink-0 rounded-full border border-[var(--vintly-border)] bg-white px-3.5 py-1.5 text-xs font-bold text-[var(--vintly-ink)] transition hover:bg-[var(--vintly-surface-muted)] disabled:opacity-45"
                >
                  {unblockingId === member.memberId ? "해제 중..." : "차단 해제"}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {toast ? (
        <div
          role="status"
          className="fixed bottom-24 left-1/2 z-50 -translate-x-1/2 rounded-full bg-[var(--vintly-dark-tag)] px-4 py-2 text-xs font-bold text-white shadow-lg lg:bottom-8"
        >
          {toast}
        </div>
      ) : null}
    </div>
  );
}
