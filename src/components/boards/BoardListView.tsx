"use client";

import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  Heart,
  MessageCircle,
  PenLine,
  Search,
  X,
} from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { UserAvatar } from "@/components/ui/UserAvatar";
import {
  PageHeader,
  RackEmptyIllustration,
} from "@/components/ui/VintlyPrimitives";
import { apiClient, useAuth } from "@/lib/auth/authStore";
import {
  fetchBoardList,
  getVisiblePageNumbers,
} from "@/lib/board/boardService";
import type { BoardPage } from "@/lib/board/types";
import { formatKoreanDateTime } from "@/lib/format/date";

const PAGE_SIZE = 10;

export function BoardListView() {
  const { ready, user } = useAuth();

  const [inputKeyword, setInputKeyword] = useState("");
  const [appliedKeyword, setAppliedKeyword] = useState("");
  const [page, setPage] = useState(0);
  const [boardPage, setBoardPage] = useState<BoardPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadBoards = useCallback(async (keyword: string, targetPage: number) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchBoardList(apiClient, {
        keyword,
        page: targetPage,
        size: PAGE_SIZE,
      });
      if (res.ok) {
        setBoardPage(res.data);
      } else {
        setError(res.message);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  // Silent Refresh 완료 후 조회해 차단 사용자 게시글 필터가 정확히 반영되도록 보장
  useEffect(() => {
    if (!ready) return;
    void loadBoards(appliedKeyword, page);
  }, [appliedKeyword, loadBoards, page, ready, user?.memberId]);

  function handleSearchSubmit(e: FormEvent) {
    e.preventDefault();
    const nextKeyword = inputKeyword.trim();
    setPage(0);
    setAppliedKeyword(nextKeyword);
  }

  function handleClearSearch() {
    setInputKeyword("");
    setPage(0);
    setAppliedKeyword("");
  }

  const posts = boardPage?.content ?? [];
  const totalElements = boardPage?.totalElements ?? 0;
  const totalPages = boardPage?.totalPages ?? 0;
  const visiblePages = getVisiblePageNumbers(page, totalPages);

  return (
    <div className="mx-auto max-w-4xl pb-12 lg:px-6">
      <PageHeader
        title="커뮤니티"
        showWordmark={false}
        trailing={
          <Link
            href="/boards/new"
            className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[var(--vintly-dark-tag)] px-4 text-xs font-extrabold text-white transition hover:opacity-90"
          >
            <PenLine className="h-3.5 w-3.5" />
            <span>글쓰기</span>
          </Link>
        }
      />

      <div className="px-5 lg:px-0">
        {/* 화이트 필 검색바 */}
        <form onSubmit={handleSearchSubmit} className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[var(--vintly-ink-muted)]" />
          <input
            type="text"
            value={inputKeyword}
            onChange={(e) => setInputKeyword(e.target.value)}
            placeholder="게시글 제목이나 내용을 검색해 보세요"
            aria-label="게시글 검색"
            className="h-11 w-full rounded-full border border-[var(--vintly-border)] bg-white pr-20 pl-11 text-sm text-[var(--vintly-ink)] placeholder:text-[var(--vintly-ink-muted)] transition outline-none focus:border-[var(--vintly-accent)]"
          />
          {inputKeyword || appliedKeyword ? (
            <button
              type="button"
              onClick={handleClearSearch}
              aria-label="검색 초기화"
              className="absolute top-1/2 right-14 -translate-y-1/2 rounded-full p-1 text-[var(--vintly-ink-muted)] hover:text-[var(--vintly-ink)]"
            >
              <X className="h-4 w-4" />
            </button>
          ) : null}
          <button
            type="submit"
            className="absolute top-1/2 right-1.5 -translate-y-1/2 rounded-full bg-[var(--vintly-surface)] px-3.5 py-1.5 text-xs font-bold text-[var(--vintly-ink)] transition hover:bg-[var(--vintly-surface-muted)]"
          >
            검색
          </button>
        </form>

        {/* 게시글 카운트 바 */}
        <div className="mt-5 mb-3 flex items-center justify-between">
          <p className="text-sm font-bold text-[var(--vintly-ink)]">
            게시글{" "}
            <span className="font-extrabold tabular-nums text-[var(--vintly-accent)]">
              {totalElements}
            </span>
          </p>
          {appliedKeyword ? (
            <p className="text-xs text-[var(--vintly-ink-muted)]">
              &ldquo;{appliedKeyword}&rdquo; 검색 결과
            </p>
          ) : null}
        </div>

        {/* 목록 상태 */}
        {loading && !boardPage ? (
          <div className="space-y-3">
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="h-[100px] animate-pulse rounded-[20px] bg-[var(--vintly-surface)]"
              />
            ))}
          </div>
        ) : error ? (
          <div className="rounded-[24px] bg-[var(--vintly-surface)] p-8 text-center">
            <p className="text-sm font-bold text-[var(--vintly-ink)]">{error}</p>
            <button
              type="button"
              onClick={() => void loadBoards(appliedKeyword, page)}
              className="mt-3 rounded-full bg-[var(--vintly-dark-tag)] px-4 py-2 text-xs font-bold text-white"
            >
              다시 시도
            </button>
          </div>
        ) : posts.length === 0 ? (
          <RackEmptyIllustration
            title={
              appliedKeyword
                ? "검색 결과가 없습니다"
                : "빈 옷걸이가 남아 있어요"
            }
            subtitle={
              appliedKeyword
                ? "다른 키워드로 다시 검색해 보세요"
                : "다녀온 샵 이야기를 걸어주세요"
            }
          />
        ) : (
          <>
            <ul className="space-y-3">
              {posts.map((post) => (
                <li key={post.boardId}>
                  <Link
                    href={`/boards/${post.boardId}`}
                    className="flex items-center justify-between gap-4 rounded-[20px] bg-[var(--vintly-surface)] p-4 transition hover:bg-[var(--vintly-surface-muted)]/85 sm:p-5"
                  >
                    <div className="min-w-0 flex-1">
                      <h2 className="line-clamp-2 text-[15.5px] font-extrabold leading-snug text-[var(--vintly-ink)] sm:text-base">
                        {post.title}
                      </h2>

                      <div className="mt-2.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[var(--vintly-ink-muted)]">
                        <span className="inline-flex items-center gap-1.5 font-bold text-[var(--vintly-ink-secondary)]">
                          <UserAvatar
                            nickname={post.authorNickname}
                            profileImgPath={post.authorProfileImgPath}
                            sizeClass="h-5 w-5"
                            textClass="text-[10px]"
                          />
                          <span>{post.authorNickname}</span>
                        </span>
                        <span>{formatKoreanDateTime(post.createdAt)}</span>
                      </div>

                      <div className="mt-2.5 flex items-center gap-3.5 text-xs font-semibold tabular-nums text-[var(--vintly-ink-muted)]">
                        <span className="inline-flex items-center gap-1">
                          <Heart className="h-3.5 w-3.5 text-[var(--vintly-heart)]/80" />
                          {post.likeCount}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <MessageCircle className="h-3.5 w-3.5 text-[var(--vintly-accent)]" />
                          {post.commentCount}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Eye className="h-3.5 w-3.5" />
                          {post.viewCount}
                        </span>
                      </div>
                    </div>

                    {post.thumbnailPath ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={post.thumbnailPath}
                        alt={post.title}
                        loading="lazy"
                        className="h-[72px] w-[72px] shrink-0 rounded-2xl object-cover sm:h-20 sm:w-20"
                      />
                    ) : null}
                  </Link>
                </li>
              ))}
            </ul>

            {/* 게시글이 적을 때 앱 시안4와 동일하게 하단 행거 일러스트 표시 */}
            {!appliedKeyword && page === 0 && posts.length <= 2 ? (
              <RackEmptyIllustration className="mt-4" />
            ) : null}

            {/* 원형 페이지네이션 */}
            {totalPages > 1 ? (
              <nav
                aria-label="게시글 페이지 이동"
                className="mt-8 flex items-center justify-center gap-1.5"
              >
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  disabled={page === 0}
                  aria-label="이전 페이지"
                  className="flex h-9 w-9 items-center justify-center rounded-full text-[var(--vintly-ink-secondary)] transition hover:bg-[var(--vintly-surface)] disabled:opacity-30"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>

                {visiblePages.map((p) => {
                  const active = p === page;
                  return (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setPage(p)}
                      aria-current={active ? "page" : undefined}
                      className={`flex h-9 w-9 items-center justify-center rounded-full text-xs font-extrabold tabular-nums transition ${
                        active
                          ? "bg-[var(--vintly-surface-muted)] text-[var(--vintly-ink)]"
                          : "text-[var(--vintly-ink-muted)] hover:bg-[var(--vintly-surface)]"
                      }`}
                    >
                      {p + 1}
                    </button>
                  );
                })}

                <button
                  type="button"
                  onClick={() =>
                    setPage((p) => Math.min(totalPages - 1, p + 1))
                  }
                  disabled={page >= totalPages - 1}
                  aria-label="다음 페이지"
                  className="flex h-9 w-9 items-center justify-center rounded-full text-[var(--vintly-ink-secondary)] transition hover:bg-[var(--vintly-surface)] disabled:opacity-30"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </nav>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
