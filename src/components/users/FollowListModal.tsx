"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { UserCheck, UserPlus, X } from "lucide-react";
import { useEffect, useState } from "react";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { apiClient, useAuth } from "@/lib/auth/authStore";
import {
  fetchUserFollowers,
  fetchUserFollowing,
  toggleUserFollow,
  type UserSummary,
} from "@/lib/follow/followService";

interface FollowListModalProps {
  open: boolean;
  memberId: number;
  mode: "followers" | "following";
  onClose: () => void;
  onFollowChanged?: () => void;
}

export function FollowListModal({
  open,
  memberId,
  mode,
  onClose,
  onFollowChanged,
}: FollowListModalProps) {
  const router = useRouter();
  const { user } = useAuth();
  const [items, setItems] = useState<UserSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [togglingIds, setTogglingIds] = useState<Set<number>>(new Set());

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    const fetcher =
      mode === "followers" ? fetchUserFollowers : fetchUserFollowing;
    void fetcher(apiClient, memberId).then((res) => {
      if (cancelled) return;
      setLoading(false);
      if (res.ok) setItems(res.data);
    });
    return () => {
      cancelled = true;
    };
  }, [memberId, mode, open]);

  if (!open) return null;

  async function handleToggle(target: UserSummary) {
    if (!user) {
      router.push(`/auth/login?next=${encodeURIComponent(`/users/${memberId}`)}`);
      return;
    }
    if (togglingIds.has(target.memberId)) return;
    setTogglingIds((prev) => new Set(prev).add(target.memberId));
    try {
      const res = await toggleUserFollow(
        apiClient,
        target.memberId,
        target.following,
      );
      if (res.ok) {
        setItems((prev) =>
          prev.map((u) =>
            u.memberId === target.memberId
              ? { ...u, following: res.data.following }
              : u,
          ),
        );
        onFollowChanged?.();
      } else if (res.authExpired) {
        router.push(
          `/auth/login?next=${encodeURIComponent(`/users/${memberId}`)}`,
        );
      }
    } finally {
      setTogglingIds((prev) => {
        const next = new Set(prev);
        next.delete(target.memberId);
        return next;
      });
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 px-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="follow-list-modal-title"
    >
      <div className="flex max-h-[80dvh] w-full max-w-sm flex-col overflow-hidden rounded-3xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-[var(--vintly-border)] px-5 py-4">
          <h2
            id="follow-list-modal-title"
            className="text-base font-extrabold text-[var(--vintly-ink)]"
          >
            {mode === "followers" ? "팔로워" : "팔로잉"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="rounded-full p-1 text-[var(--vintly-ink-muted)] hover:bg-[var(--vintly-surface)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-3">
          {loading ? (
            <div className="space-y-2.5 py-2">
              {[0, 1, 2].map((idx) => (
                <div
                  key={idx}
                  className="h-12 animate-pulse rounded-xl bg-[var(--vintly-surface)]"
                />
              ))}
            </div>
          ) : items.length === 0 ? (
            <p className="py-10 text-center text-xs font-medium text-[var(--vintly-ink-muted)]">
              {mode === "followers"
                ? "아직 팔로워가 없습니다."
                : "아직 팔로우 중인 유저가 없습니다."}
            </p>
          ) : (
            <ul className="divide-y divide-[var(--vintly-border)]/60">
              {items.map((item) => {
                const isMe = Boolean(user && user.memberId === item.memberId);
                return (
                  <li
                    key={item.memberId}
                    className="flex items-center justify-between gap-2.5 py-2.5"
                  >
                    <Link
                      href={`/users/${item.memberId}`}
                      onClick={onClose}
                      className="flex min-w-0 flex-1 items-center gap-2.5"
                    >
                      <UserAvatar
                        nickname={item.nickname}
                        profileImgPath={item.profileImgPath}
                        sizeClass="h-9 w-9"
                        textClass="text-xs"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-extrabold text-[var(--vintly-ink)]">
                          {item.nickname}
                        </p>
                        {item.bio ? (
                          <p className="truncate text-[11px] text-[var(--vintly-ink-muted)]">
                            {item.bio}
                          </p>
                        ) : null}
                      </div>
                    </Link>

                    {!isMe ? (
                      <button
                        type="button"
                        onClick={() => void handleToggle(item)}
                        disabled={togglingIds.has(item.memberId)}
                        className={`inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full px-3 py-1.5 text-[11.5px] font-bold transition active:scale-95 disabled:opacity-45 ${
                          item.following
                            ? "border border-[var(--vintly-border)] bg-[var(--vintly-surface)] text-[var(--vintly-ink-secondary)]"
                            : "bg-[var(--vintly-dark-tag)] text-white"
                        }`}
                      >
                        {item.following ? (
                          <>
                            <UserCheck className="h-3 w-3" />
                            <span>팔로잉</span>
                          </>
                        ) : (
                          <>
                            <UserPlus className="h-3 w-3" />
                            <span>팔로우</span>
                          </>
                        )}
                      </button>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
