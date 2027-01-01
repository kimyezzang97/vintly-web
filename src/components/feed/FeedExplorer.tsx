"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronRight,
  Flag,
  Heart,
  MapPin,
  MessageCircle,
  Plus,
  Trash2,
  UserCheck,
  UserPlus,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { FeedCreateModal } from "@/components/feed/FeedCreateModal";
import { UserSearchBar } from "@/components/feed/UserSearchBar";
import { ReportModal } from "@/components/moderation/ReportModal";
import { PhotoCarousel } from "@/components/ui/PhotoCarousel";
import { UserAvatar } from "@/components/ui/UserAvatar";
import {
  HangerEmptyState,
  PageHeader,
} from "@/components/ui/VintlyPrimitives";
import { apiClient, useAuth } from "@/lib/auth/authStore";
import {
  deleteFeed,
  fetchExploreFeeds,
  fetchFollowingFeeds,
  fetchUserFeeds,
  toggleFeedLike,
  type FeedSummary,
} from "@/lib/feed/feedService";
import { toggleUserFollow } from "@/lib/follow/followService";
import { formatKoreanDateTime } from "@/lib/format/date";
import type { VintageGenre } from "@/lib/vintage/types";
import { fetchGenreList } from "@/lib/vintage/vintageService";

type FeedTab = "explore" | "following" | "mine";

export function FeedExplorer() {
  const router = useRouter();
  const { user, ready } = useAuth();

  const [tab, setTab] = useState<FeedTab>("explore");
  const [genres, setGenres] = useState<VintageGenre[]>([]);
  const [selectedGenreId, setSelectedGenreId] = useState<number | null>(null);

  const [feeds, setFeeds] = useState<FeedSummary[]>([]);
  const [hasNext, setHasNext] = useState(false);
  const [nextLastId, setNextLastId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [reportFeedId, setReportFeedId] = useState<number | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 2800);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    let cancelled = false;
    void fetchGenreList(apiClient).then((res) => {
      if (!cancelled && res.ok) setGenres(res.data);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const loadFeeds = useCallback(
    async (mode: "reset" | "more", cursorId?: number | null) => {
      if ((tab === "following" || tab === "mine") && !user) {
        setFeeds([]);
        setHasNext(false);
        setNextLastId(null);
        setLoading(false);
        return;
      }

      if (mode === "reset") {
        setLoading(true);
        setError(null);
      } else {
        setLoadingMore(true);
      }

      try {
        const res =
          tab === "following"
            ? await fetchFollowingFeeds(apiClient, {
                lastId: mode === "more" ? cursorId : null,
                size: 12,
              })
            : tab === "mine" && user
              ? await fetchUserFeeds(apiClient, user.memberId, {
                  lastId: mode === "more" ? cursorId : null,
                  size: 12,
                })
              : await fetchExploreFeeds(apiClient, {
                  lastId: mode === "more" ? cursorId : null,
                  size: 12,
                  genreId: selectedGenreId,
                });

        if (!res.ok) {
          if (res.authExpired) {
            router.push(`/auth/login?next=${encodeURIComponent("/feed")}`);
            return;
          }
          setError(res.message);
          return;
        }

        if (mode === "reset") {
          setFeeds(res.data.items);
        } else {
          setFeeds((prev) => [...prev, ...res.data.items]);
        }
        setHasNext(res.data.hasNext);
        setNextLastId(res.data.nextLastId);
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [router, selectedGenreId, tab, user],
  );

  useEffect(() => {
    if (!ready) return;
    void loadFeeds("reset", null);
  }, [loadFeeds, ready]);

  function syncFollowInFeedList(memberId: number, following: boolean) {
    setFeeds((prev) =>
      prev.map((item) =>
        item.authorId === memberId
          ? { ...item, authorFollowing: following }
          : item,
      ),
    );
  }

  async function handleToggleLike(item: FeedSummary) {
    if (!user) {
      router.push(`/auth/login?next=${encodeURIComponent("/feed")}`);
      return;
    }
    const res = await toggleFeedLike(apiClient, item.feedId, item.liked);
    if (res.ok) {
      setFeeds((prev) =>
        prev.map((f) =>
          f.feedId === item.feedId
            ? { ...f, liked: res.data.liked, likeCount: res.data.likeCount }
            : f,
        ),
      );
      return;
    }
    if (res.authExpired) {
      router.push(`/auth/login?next=${encodeURIComponent("/feed")}`);
      return;
    }
    setToast(res.message);
  }

  async function handleToggleFollow(item: FeedSummary) {
    if (!user) {
      router.push(`/auth/login?next=${encodeURIComponent("/feed")}`);
      return;
    }
    if (item.authorId <= 0 || item.authorId === user.memberId) return;

    const res = await toggleUserFollow(
      apiClient,
      item.authorId,
      item.authorFollowing,
    );
    if (res.ok) {
      syncFollowInFeedList(item.authorId, res.data.following);
      setToast(
        res.data.following
          ? `${item.authorNickname} 님을 팔로우했습니다.`
          : `${item.authorNickname} 님 팔로우를 취소했습니다.`,
      );
      return;
    }
    if (res.authExpired) {
      router.push(`/auth/login?next=${encodeURIComponent("/feed")}`);
      return;
    }
    setToast(res.message);
  }

  async function handleDeleteFeed(feedId: number) {
    if (!window.confirm("이 피드를 삭제할까요?")) return;
    const res = await deleteFeed(apiClient, feedId);
    if (res.ok) {
      setFeeds((prev) => prev.filter((f) => f.feedId !== feedId));
      setToast("피드가 삭제되었습니다.");
      return;
    }
    if (res.authExpired) {
      router.push(`/auth/login?next=${encodeURIComponent("/feed")}`);
      return;
    }
    setToast(res.message);
  }

  return (
    <div className="mx-auto max-w-2xl pb-16 lg:px-6">
      <PageHeader
        title="피드"
        trailing={
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full bg-[var(--vintly-dark-tag)] px-3.5 py-2 text-xs font-extrabold text-white transition hover:opacity-90 active:scale-95"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>피드 올리기</span>
          </button>
        }
      />

      <div className="space-y-4 px-5 lg:px-0">
        {/* 상단 닉네임 유저 검색 바 */}
        <UserSearchBar onFollowChanged={syncFollowInFeedList} />

        {/* 전체 / 팔로잉 / 내 피드 탭 */}
        <div className="grid grid-cols-3 rounded-2xl bg-[var(--vintly-surface)] p-1">
          <button
            type="button"
            onClick={() => setTab("explore")}
            className={`cursor-pointer rounded-xl py-2 text-xs font-extrabold transition ${
              tab === "explore"
                ? "bg-white text-[var(--vintly-ink)] shadow-xs"
                : "text-[var(--vintly-ink-muted)] hover:text-[var(--vintly-ink)]"
            }`}
          >
            전체 피드
          </button>
          <button
            type="button"
            onClick={() => setTab("following")}
            className={`cursor-pointer rounded-xl py-2 text-xs font-extrabold transition ${
              tab === "following"
                ? "bg-white text-[var(--vintly-ink)] shadow-xs"
                : "text-[var(--vintly-ink-muted)] hover:text-[var(--vintly-ink)]"
            }`}
          >
            팔로잉
          </button>
          <button
            type="button"
            onClick={() => setTab("mine")}
            className={`cursor-pointer rounded-xl py-2 text-xs font-extrabold transition ${
              tab === "mine"
                ? "bg-white text-[var(--vintly-ink)] shadow-xs"
                : "text-[var(--vintly-ink-muted)] hover:text-[var(--vintly-ink)]"
            }`}
          >
            내 피드
          </button>
        </div>

        {/* 내 피드 탭일 때 내 프로필 그리드 바로가기 */}
        {tab === "mine" && user ? (
          <Link
            href={`/users/${user.memberId}`}
            className="flex items-center justify-between rounded-2xl bg-[var(--vintly-surface)] px-4 py-3 text-xs font-bold text-[var(--vintly-ink)] transition hover:bg-[var(--vintly-surface-muted)]"
          >
            <span className="flex items-center gap-2.5">
              <UserAvatar
                nickname={user.nickname}
                profileImgPath={user.profileImgPath}
                sizeClass="h-7 w-7"
                textClass="text-[11px]"
              />
              <span>내 프로필 · 팔로워/팔로잉 · 사진 그리드 보기</span>
            </span>
            <ChevronRight className="h-4 w-4 text-[var(--vintly-ink-muted)]" />
          </Link>
        ) : null}

        {/* 장르 필터 (전체 피드 탭) */}
        {tab === "explore" && genres.length > 0 ? (
          <div
            role="group"
            aria-label="피드 장르 필터"
            className="-mx-1 flex items-center gap-1.5 overflow-x-auto px-1 pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            <button
              type="button"
              onClick={() => setSelectedGenreId(null)}
              className={`shrink-0 cursor-pointer rounded-full border px-3 py-1 text-[11.5px] font-bold transition ${
                selectedGenreId === null
                  ? "border-[var(--vintly-dark-tag)] bg-[var(--vintly-dark-tag)] text-white"
                  : "border-[var(--vintly-border)] bg-white text-[var(--vintly-ink-secondary)]"
              }`}
            >
              전체
            </button>
            {genres.map((genre) => {
              const active = selectedGenreId === genre.genreId;
              return (
                <button
                  key={genre.genreId}
                  type="button"
                  onClick={() =>
                    setSelectedGenreId(active ? null : genre.genreId)
                  }
                  className={`shrink-0 cursor-pointer rounded-full border px-3 py-1 text-[11.5px] font-bold transition ${
                    active
                      ? "border-[var(--vintly-accent)] bg-[var(--vintly-accent)] text-white"
                      : "border-[var(--vintly-border)] bg-white text-[var(--vintly-ink-secondary)] hover:bg-[var(--vintly-surface)]"
                  }`}
                >
                  {genre.name}
                </button>
              );
            })}
          </div>
        ) : null}

        {/* 피드 목록 */}
        {(tab === "following" || tab === "mine") && ready && !user ? (
          <div className="rounded-[24px] bg-[var(--vintly-surface)] px-6 py-10 text-center">
            <p className="text-sm font-extrabold text-[var(--vintly-ink)]">
              {tab === "mine"
                ? "내가 올린 피드를 한곳에서 모아보세요"
                : "팔로우한 유저들의 피드를 모아보세요"}
            </p>
            <p className="mt-1.5 text-xs text-[var(--vintly-ink-secondary)]">
              {tab === "mine"
                ? "로그인하면 내가 작성한 피드를 바로 확인하고 관리할 수 있습니다."
                : "로그인하고 마음에 드는 빈티지 러버를 팔로우해 보세요."}
            </p>
            <Link
              href={`/auth/login?next=${encodeURIComponent("/feed")}`}
              className="mt-4 inline-flex rounded-full bg-[var(--vintly-dark-tag)] px-5 py-2.5 text-xs font-bold text-white"
            >
              로그인하기
            </Link>
          </div>
        ) : loading ? (
          <div className="space-y-4">
            {[0, 1].map((idx) => (
              <div
                key={idx}
                className="h-[420px] animate-pulse rounded-[24px] bg-[var(--vintly-surface)]"
              />
            ))}
          </div>
        ) : error ? (
          <div className="rounded-[22px] bg-[var(--vintly-surface)] p-6 text-center">
            <p className="text-sm font-bold text-[var(--vintly-ink)]">{error}</p>
            <button
              type="button"
              onClick={() => void loadFeeds("reset", null)}
              className="mt-3 rounded-full bg-[var(--vintly-dark-tag)] px-4 py-2 text-xs font-bold text-white"
            >
              다시 시도
            </button>
          </div>
        ) : feeds.length === 0 ? (
          <HangerEmptyState
            message={
              tab === "mine"
                ? "아직 올린 피드가 없습니다. 우측 상단 '피드 올리기'로 첫 기록을 남겨보세요!"
                : tab === "following"
                  ? "팔로우한 유저의 피드가 아직 없습니다. 상단 검색이나 전체 피드에서 팔로우해 보세요."
                  : "아직 등록된 피드가 없습니다. 첫 빈티지 스냅을 올려보세요!"
            }
          />
        ) : (
          <>
            <ul className="space-y-5">
              {feeds.map((item) => {
                const isOwner = Boolean(
                  user && item.authorId > 0 && user.memberId === item.authorId,
                );
                const imageUrls = item.images.map((img) => img.imgPath);

                return (
                  <li
                    key={item.feedId}
                    className="overflow-hidden rounded-[24px] border border-[var(--vintly-border)]/80 bg-white shadow-xs"
                  >
                    {/* 카드 헤더 */}
                    <div className="flex items-center justify-between gap-2 px-4 py-3">
                      {item.authorId > 0 ? (
                        <Link
                          href={`/users/${item.authorId}`}
                          className="flex min-w-0 items-center gap-2.5"
                        >
                          <UserAvatar
                            nickname={item.authorNickname}
                            profileImgPath={item.authorProfileImgPath}
                            sizeClass="h-9 w-9"
                            textClass="text-xs"
                          />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-extrabold text-[var(--vintly-ink)]">
                              {item.authorNickname}
                            </p>
                            <p className="text-[11px] text-[var(--vintly-ink-muted)]">
                              {formatKoreanDateTime(item.createdAt)}
                            </p>
                          </div>
                        </Link>
                      ) : (
                        <div className="flex min-w-0 items-center gap-2.5">
                          <UserAvatar
                            nickname={item.authorNickname}
                            sizeClass="h-9 w-9"
                            textClass="text-xs"
                          />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-extrabold text-[var(--vintly-ink)]">
                              {item.authorNickname}
                            </p>
                            <p className="text-[11px] text-[var(--vintly-ink-muted)]">
                              {formatKoreanDateTime(item.createdAt)}
                            </p>
                          </div>
                        </div>
                      )}

                      <div className="flex shrink-0 items-center gap-1.5">
                        {!isOwner && item.authorId > 0 ? (
                          <button
                            type="button"
                            onClick={() => void handleToggleFollow(item)}
                            className={`inline-flex cursor-pointer items-center gap-1 rounded-full px-3 py-1.5 text-[11.5px] font-bold transition active:scale-95 ${
                              item.authorFollowing
                                ? "border border-[var(--vintly-border)] bg-[var(--vintly-surface)] text-[var(--vintly-ink-secondary)]"
                                : "bg-[var(--vintly-dark-tag)] text-white"
                            }`}
                          >
                            {item.authorFollowing ? (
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

                        {isOwner ? (
                          <button
                            type="button"
                            onClick={() => void handleDeleteFeed(item.feedId)}
                            aria-label="피드 삭제"
                            className="rounded-full p-1.5 text-[var(--vintly-ink-muted)] transition hover:bg-[var(--vintly-surface)] hover:text-[var(--vintly-danger)]"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        ) : user ? (
                          <button
                            type="button"
                            onClick={() => setReportFeedId(item.feedId)}
                            aria-label="피드 신고"
                            className="rounded-full p-1.5 text-[var(--vintly-ink-muted)] transition hover:bg-[var(--vintly-surface)] hover:text-[var(--vintly-danger)]"
                          >
                            <Flag className="h-3.5 w-3.5" />
                          </button>
                        ) : null}
                      </div>
                    </div>

                    {/* 사진 캐러셀 */}
                    <PhotoCarousel
                      images={imageUrls}
                      altPrefix={`${item.authorNickname} 피드`}
                      className="h-[340px] sm:h-[420px]"
                    />

                    {/* 하단 액션 & 캡션 */}
                    <div className="px-4 pt-3 pb-4">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3.5">
                          <button
                            type="button"
                            onClick={() => void handleToggleLike(item)}
                            aria-pressed={item.liked}
                            className="inline-flex cursor-pointer items-center gap-1.5 text-sm font-extrabold tabular-nums text-[var(--vintly-ink)] transition active:scale-95"
                          >
                            <Heart
                              className={`h-5 w-5 ${
                                item.liked
                                  ? "fill-[var(--vintly-heart)] text-[var(--vintly-heart)]"
                                  : "text-[var(--vintly-ink-secondary)]"
                              }`}
                            />
                            <span>{item.likeCount}</span>
                          </button>

                          <Link
                            href={`/feed/${item.feedId}`}
                            className="inline-flex items-center gap-1.5 text-sm font-extrabold tabular-nums text-[var(--vintly-ink)] transition hover:text-[var(--vintly-accent)]"
                          >
                            <MessageCircle className="h-5 w-5 text-[var(--vintly-ink-secondary)]" />
                            <span>{item.commentCount}</span>
                          </Link>
                        </div>

                        <Link
                          href={`/feed/${item.feedId}`}
                          className="text-xs font-bold text-[var(--vintly-ink-muted)] hover:text-[var(--vintly-accent)]"
                        >
                          상세 · 댓글 보기
                        </Link>
                      </div>

                      {/* 방문 매장 & 장르 태그 */}
                      {item.vintage || item.genres.length > 0 ? (
                        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                          {item.vintage ? (
                            <Link
                              href={`/shops/${item.vintage.vintageId}`}
                              className="inline-flex items-center gap-1 rounded-full bg-[var(--vintly-dark-tag)] px-2.5 py-1 text-[11px] font-bold text-white transition hover:opacity-90"
                            >
                              <MapPin className="h-3 w-3" />
                              <span>{item.vintage.name}</span>
                            </Link>
                          ) : null}
                          {item.genres.map((g) => (
                            <span
                              key={g.genreId}
                              className="rounded-full bg-[var(--vintly-accent-tint)] px-2.5 py-1 text-[11px] font-bold text-[var(--vintly-accent)]"
                            >
                              {g.name}
                            </span>
                          ))}
                        </div>
                      ) : null}

                      {/* 본문 */}
                      <Link href={`/feed/${item.feedId}`} className="mt-2.5 block">
                        <p className="line-clamp-3 whitespace-pre-wrap break-words text-sm leading-relaxed text-[var(--vintly-ink)]">
                          {item.content}
                        </p>
                      </Link>
                    </div>
                  </li>
                );
              })}
            </ul>

            {hasNext ? (
              <div className="flex justify-center pt-2">
                <button
                  type="button"
                  onClick={() => void loadFeeds("more", nextLastId)}
                  disabled={loadingMore}
                  className="cursor-pointer rounded-full border border-[var(--vintly-border)] bg-white px-6 py-2.5 text-xs font-bold text-[var(--vintly-ink)] transition hover:bg-[var(--vintly-surface)] disabled:opacity-45"
                >
                  {loadingMore ? "불러오는 중..." : "피드 더 보기"}
                </button>
              </div>
            ) : null}
          </>
        )}
      </div>

      <FeedCreateModal
        open={createOpen}
        genres={genres}
        onClose={() => setCreateOpen(false)}
        onSuccess={(_feedId, msg) => {
          setToast(msg);
          void loadFeeds("reset", null);
        }}
      />

      <ReportModal
        open={reportFeedId !== null}
        targetType="FEED"
        targetId={reportFeedId ?? 0}
        title="피드 신고"
        onClose={() => setReportFeedId(null)}
        onSuccess={(msg) => setToast(msg)}
        onAuthExpired={() =>
          router.push(`/auth/login?next=${encodeURIComponent("/feed")}`)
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
