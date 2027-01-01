"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search, UserCheck, UserPlus, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { apiClient, useAuth } from "@/lib/auth/authStore";
import {
  searchUsersByNickname,
  toggleUserFollow,
  type UserSummary,
} from "@/lib/follow/followService";

interface UserSearchBarProps {
  onFollowChanged?: (memberId: number, following: boolean) => void;
}

export function UserSearchBar({ onFollowChanged }: UserSearchBarProps) {
  const router = useRouter();
  const { user } = useAuth();
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [keyword, setKeyword] = useState("");
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<UserSummary[]>([]);
  const [togglingIds, setTogglingIds] = useState<Set<number>>(new Set());

  useEffect(() => {
    const trimmed = keyword.trim();
    if (!trimmed) {
      setResults([]);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    const timer = setTimeout(() => {
      void searchUsersByNickname(apiClient, trimmed).then((res) => {
        if (cancelled) return;
        setLoading(false);
        if (res.ok) {
          setResults(res.data);
        }
      });
    }, 220);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [keyword]);

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  async function handleToggleFollow(target: UserSummary) {
    if (!user) {
      router.push(`/auth/login?next=${encodeURIComponent("/feed")}`);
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
        setResults((prev) =>
          prev.map((u) =>
            u.memberId === target.memberId
              ? { ...u, following: res.data.following }
              : u,
          ),
        );
        onFollowChanged?.(target.memberId, res.data.following);
      } else if (res.authExpired) {
        router.push(`/auth/login?next=${encodeURIComponent("/feed")}`);
      }
    } finally {
      setTogglingIds((prev) => {
        const next = new Set(prev);
        next.delete(target.memberId);
        return next;
      });
    }
  }

  const showDropdown = open && keyword.trim().length > 0;

  return (
    <div ref={containerRef} className="relative">
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--vintly-ink-muted)]" />
        <input
          type="text"
          value={keyword}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setKeyword(e.target.value);
            setOpen(true);
          }}
          placeholder="닉네임으로 유저 검색"
          aria-label="닉네임으로 유저 검색"
          className="h-10 w-full rounded-full border border-[var(--vintly-border)] bg-white pr-9 pl-10 text-sm text-[var(--vintly-ink)] placeholder:text-[var(--vintly-ink-muted)] transition outline-none focus:border-[var(--vintly-accent)]"
        />
        {keyword ? (
          <button
            type="button"
            onClick={() => {
              setKeyword("");
              setResults([]);
            }}
            aria-label="검색어 지우기"
            className="absolute top-1/2 right-3 -translate-y-1/2 rounded-full p-0.5 text-[var(--vintly-ink-muted)] hover:text-[var(--vintly-ink)]"
          >
            <X className="h-4 w-4" />
          </button>
        ) : null}
      </div>

      {showDropdown ? (
        <div className="absolute inset-x-0 top-12 z-30 max-h-80 overflow-y-auto rounded-2xl border border-[var(--vintly-border)] bg-white p-2 shadow-lg">
          {loading ? (
            <p className="py-5 text-center text-xs font-medium text-[var(--vintly-ink-muted)]">
              유저를 찾고 있습니다...
            </p>
          ) : results.length === 0 ? (
            <p className="py-5 text-center text-xs font-medium text-[var(--vintly-ink-muted)]">
              일치하는 유저가 없습니다.
            </p>
          ) : (
            <ul className="divide-y divide-[var(--vintly-border)]/60">
              {results.map((item) => {
                const isMe = Boolean(user && user.memberId === item.memberId);
                return (
                  <li
                    key={item.memberId}
                    className="flex items-center justify-between gap-2.5 px-2 py-2"
                  >
                    <Link
                      href={`/users/${item.memberId}`}
                      onClick={() => setOpen(false)}
                      className="flex min-w-0 flex-1 items-center gap-2.5"
                    >
                      <UserAvatar
                        nickname={item.nickname}
                        profileImgPath={item.profileImgPath}
                        sizeClass="h-9 w-9"
                        textClass="text-xs"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-extrabold text-[var(--vintly-ink)]">
                          {item.nickname}
                        </p>
                        {item.bio ? (
                          <p className="truncate text-[11.5px] text-[var(--vintly-ink-muted)]">
                            {item.bio}
                          </p>
                        ) : null}
                      </div>
                    </Link>

                    {!isMe ? (
                      <button
                        type="button"
                        onClick={() => void handleToggleFollow(item)}
                        disabled={togglingIds.has(item.memberId)}
                        className={`inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full px-3 py-1.5 text-[11.5px] font-bold transition active:scale-95 disabled:opacity-45 ${
                          item.following
                            ? "border border-[var(--vintly-border)] bg-[var(--vintly-surface)] text-[var(--vintly-ink-secondary)] hover:bg-[var(--vintly-surface-muted)]"
                            : "bg-[var(--vintly-dark-tag)] text-white hover:opacity-90"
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
                    ) : (
                      <span className="rounded-full bg-[var(--vintly-surface)] px-2.5 py-1 text-[11px] font-bold text-[var(--vintly-ink-muted)]">
                        나
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  );
}
