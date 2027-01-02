"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Camera,
  Heart,
  Layers,
  Settings,
  ShieldBan,
  UserCheck,
  UserPlus,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { BlockConfirmModal } from "@/components/moderation/BlockConfirmModal";
import { FollowListModal } from "@/components/users/FollowListModal";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { HangerEmptyState } from "@/components/ui/VintlyPrimitives";
import { apiClient, useAuth } from "@/lib/auth/authStore";
import { fetchUserFeeds, type FeedSummary } from "@/lib/feed/feedService";
import {
  fetchUserProfile,
  toggleUserFollow,
  type UserProfile,
} from "@/lib/follow/followService";

export function UserProfileView({ memberId }: { memberId: number }) {
  const router = useRouter();
  const { user, ready } = useAuth();

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [feeds, setFeeds] = useState<FeedSummary[]>([]);
  const [hasNext, setHasNext] = useState(false);
  const [nextLastId, setNextLastId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [followBusy, setFollowBusy] = useState(false);
  const [followModal, setFollowModal] = useState<
    "followers" | "following" | null
  >(null);
  const [blockOpen, setBlockOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(timer);
  }, [toast]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [profileRes, feedsRes] = await Promise.all([
        fetchUserProfile(apiClient, memberId),
        fetchUserFeeds(apiClient, memberId, { size: 18 }),
      ]);
      if (!profileRes.ok) {
        setError(profileRes.message);
        return;
      }
      setProfile(profileRes.data);
      if (feedsRes.ok) {
        setFeeds(feedsRes.data.items);
        setHasNext(feedsRes.data.hasNext);
        setNextLastId(feedsRes.data.nextLastId);
      }
    } finally {
      setLoading(false);
    }
  }, [memberId]);

  useEffect(() => {
    if (!ready) return;
    void loadAll();
  }, [loadAll, ready, user?.memberId]);

  async function handleLoadMore() {
    if (!hasNext || loadingMore) return;
    setLoadingMore(true);
    try {
      const res = await fetchUserFeeds(apiClient, memberId, {
        lastId: nextLastId,
        size: 18,
      });
      if (res.ok) {
        setFeeds((prev) => [...prev, ...res.data.items]);
        setHasNext(res.data.hasNext);
        setNextLastId(res.data.nextLastId);
      }
    } finally {
      setLoadingMore(false);
    }
  }

  async function handleToggleFollow() {
    if (!profile || followBusy || profile.me) return;
    if (!user) {
      router.push(
        `/auth/login?next=${encodeURIComponent(`/users/${memberId}`)}`,
      );
      return;
    }
    setFollowBusy(true);
    try {
      const res = await toggleUserFollow(
        apiClient,
        profile.memberId,
        profile.following,
      );
      if (res.ok) {
        setProfile((prev) =>
          prev
            ? {
                ...prev,
                following: res.data.following,
                followerCount: res.data.followerCount,
                followingCount: res.data.followingCount,
              }
            : prev,
        );
      } else if (res.authExpired) {
        router.push(
          `/auth/login?next=${encodeURIComponent(`/users/${memberId}`)}`,
        );
      } else {
        setToast(res.message);
      }
    } finally {
      setFollowBusy(false);
    }
  }

  if (loading && !profile) {
    return (
      <div className="mx-auto max-w-2xl px-5 pt-6 pb-16">
        <div className="h-36 animate-pulse rounded-3xl bg-[var(--vintly-surface)]" />
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center px-5 text-center">
        <HangerEmptyState message={error || "유저 프로필을 찾을 수 없습니다."} />
        <Link
          href="/feed"
          className="mt-2 rounded-full bg-[var(--vintly-dark-tag)] px-5 py-2.5 text-xs font-bold text-white"
        >
          피드로 돌아가기
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--vintly-bg)] pb-16">
      <div className="sticky top-0 z-20 border-b border-[var(--vintly-border)]/70 bg-white/95 backdrop-blur lg:top-16">
        <div className="mx-auto flex h-13 max-w-2xl items-center justify-between px-4">
          <Link
            href="/feed"
            className="inline-flex items-center gap-1.5 rounded-full py-1.5 pr-3 pl-1 text-sm font-bold text-[var(--vintly-ink)] transition hover:bg-[var(--vintly-surface)]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>{profile.nickname}</span>
          </Link>

          {profile.me ? (
            <Link
              href="/mypage"
              className="inline-flex items-center gap-1 rounded-full bg-[var(--vintly-surface)] px-3 py-1.5 text-xs font-bold text-[var(--vintly-ink)] hover:bg-[var(--vintly-surface-muted)]"
            >
              <Settings className="h-3.5 w-3.5" />
              <span>프로필 관리</span>
            </Link>
          ) : user && !profile.blocked ? (
            <button
              type="button"
              onClick={() => setBlockOpen(true)}
              aria-label="유저 차단"
              className="rounded-full p-2 text-[var(--vintly-ink-muted)] hover:bg-[var(--vintly-surface)] hover:text-[var(--vintly-danger)]"
            >
              <ShieldBan className="h-4 w-4" />
            </button>
          ) : null}
        </div>
      </div>

      <div className="mx-auto max-w-2xl px-5 pt-6 lg:px-1">
        {/* 인스타 스타일 프로필 헤더 */}
        <section className="rounded-[24px] bg-[var(--vintly-surface)] p-5">
          <div className="flex items-center gap-4">
            <UserAvatar
              nickname={profile.nickname}
              profileImgPath={profile.profileImgPath}
              sizeClass="h-18 w-18"
              textClass="text-2xl"
            />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="truncate text-lg font-black text-[var(--vintly-ink)]">
                  {profile.nickname}
                </h1>
                {profile.followedBy && !profile.me ? (
                  <span className="rounded-full bg-white px-2 py-0.5 text-[10.5px] font-bold text-[var(--vintly-ink-secondary)]">
                    나를 팔로우 중
                  </span>
                ) : null}
              </div>

              <div className="mt-2.5 flex items-center gap-5 text-xs">
                <div>
                  <span className="text-[var(--vintly-ink-muted)]">게시물 </span>
                  <strong className="font-extrabold tabular-nums text-[var(--vintly-ink)]">
                    {profile.feedCount}
                  </strong>
                </div>
                <button
                  type="button"
                  onClick={() => setFollowModal("followers")}
                  className="cursor-pointer hover:underline"
                >
                  <span className="text-[var(--vintly-ink-muted)]">팔로워 </span>
                  <strong className="font-extrabold tabular-nums text-[var(--vintly-ink)]">
                    {profile.followerCount}
                  </strong>
                </button>
                <button
                  type="button"
                  onClick={() => setFollowModal("following")}
                  className="cursor-pointer hover:underline"
                >
                  <span className="text-[var(--vintly-ink-muted)]">팔로잉 </span>
                  <strong className="font-extrabold tabular-nums text-[var(--vintly-ink)]">
                    {profile.followingCount}
                  </strong>
                </button>
              </div>
            </div>
          </div>

          {profile.bio ? (
            <p className="mt-3.5 whitespace-pre-wrap text-sm leading-relaxed text-[var(--vintly-ink-secondary)]">
              {profile.bio}
            </p>
          ) : null}

          {!profile.me ? (
            <div className="mt-4">
              {profile.blocked ? (
                <div className="rounded-xl bg-white px-4 py-2.5 text-center text-xs font-bold text-[var(--vintly-ink-muted)]">
                  차단한 회원입니다. 마이페이지 차단 관리에서 해제할 수 있습니다.
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleToggleFollow()}
                  disabled={followBusy}
                  className={`flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-extrabold transition active:scale-[0.99] disabled:opacity-45 ${
                    profile.following
                      ? "border border-[var(--vintly-border)] bg-white text-[var(--vintly-ink)] hover:bg-[var(--vintly-surface-muted)]"
                      : "bg-[var(--vintly-dark-tag)] text-white hover:opacity-90"
                  }`}
                >
                  {profile.following ? (
                    <>
                      <UserCheck className="h-4 w-4" />
                      <span>팔로잉</span>
                    </>
                  ) : (
                    <>
                      <UserPlus className="h-4 w-4" />
                      <span>{profile.followedBy ? "맞팔로우" : "팔로우"}</span>
                    </>
                  )}
                </button>
              )}
            </div>
          ) : null}
        </section>

        {/* 3열 피드 사진 그리드 */}
        <section className="mt-6">
          <div className="mb-3 flex items-center gap-1.5 px-1 text-xs font-extrabold text-[var(--vintly-ink-muted)]">
            <Camera className="h-3.5 w-3.5 text-[var(--vintly-accent)]" />
            <span>피드</span>
          </div>

          {profile.blocked ? (
            <HangerEmptyState message="차단한 회원의 피드는 표시되지 않습니다." />
          ) : feeds.length === 0 ? (
            <HangerEmptyState message="아직 작성한 피드가 없습니다." />
          ) : (
            <>
              <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
                {feeds.map((item) => {
                  const thumb = item.images[0]?.imgPath;
                  return (
                    <Link
                      key={item.feedId}
                      href={`/feed/${item.feedId}`}
                      className="group relative aspect-square overflow-hidden rounded-xl bg-[var(--vintly-surface)]"
                    >
                      {thumb ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={thumb}
                          alt={item.content}
                          loading="lazy"
                          className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                        />
                      ) : null}
                      {item.images.length > 1 ? (
                        <span className="absolute top-1.5 right-1.5 rounded-full bg-black/55 p-1 text-white">
                          <Layers className="h-3 w-3" />
                        </span>
                      ) : null}
                      <div className="absolute inset-x-0 bottom-0 flex items-center gap-1 bg-gradient-to-t from-black/55 to-transparent px-2 py-1.5 text-[11px] font-bold text-white opacity-95">
                        <Heart className="h-3 w-3 fill-white" />
                        <span>{item.likeCount}</span>
                      </div>
                    </Link>
                  );
                })}
              </div>

              {hasNext ? (
                <div className="mt-5 flex justify-center">
                  <button
                    type="button"
                    onClick={() => void handleLoadMore()}
                    disabled={loadingMore}
                    className="cursor-pointer rounded-full border border-[var(--vintly-border)] bg-white px-6 py-2.5 text-xs font-bold text-[var(--vintly-ink)]"
                  >
                    {loadingMore ? "불러오는 중..." : "더 보기"}
                  </button>
                </div>
              ) : null}
            </>
          )}
        </section>
      </div>

      <FollowListModal
        open={followModal !== null}
        memberId={profile.memberId}
        mode={followModal ?? "followers"}
        onClose={() => setFollowModal(null)}
        onFollowChanged={() => void loadAll()}
      />

      <BlockConfirmModal
        open={blockOpen}
        memberId={profile.memberId}
        nickname={profile.nickname}
        onClose={() => setBlockOpen(false)}
        onSuccess={async (msg) => {
          setToast(msg);
          await loadAll();
        }}
        onAuthExpired={() =>
          router.push(
            `/auth/login?next=${encodeURIComponent(`/users/${memberId}`)}`,
          )
        }
      />

      {toast ? (
        <div
          role="status"
          className="fixed bottom-24 left-1/2 z-50 -translate-x-1/2 whitespace-nowrap rounded-full bg-[var(--vintly-dark-tag)] px-4 py-2 text-xs font-bold text-white shadow-lg lg:bottom-8"
        >
          {toast}
        </div>
      ) : null}
    </div>
  );
}
