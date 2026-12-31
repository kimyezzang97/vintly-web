"use client";

import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Play,
  X,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import {
  HangerEmptyState,
  PageHeader,
} from "@/components/ui/VintlyPrimitives";
import { apiClient } from "@/lib/auth/authStore";
import { getVisiblePageNumbers } from "@/lib/board/boardService";
import { formatKoreanDateTime } from "@/lib/format/date";
import {
  fetchYoutubeLinks,
  getYoutubeThumbnailUrl,
  isSafeExternalHttpUrl,
  type YoutubeLinkItem,
  type YoutubeLinkPage,
} from "@/lib/youtube/youtubeService";

const PAGE_SIZE = 12;

export function YoutubeListView() {
  const [page, setPage] = useState(0);
  const [data, setData] = useState<YoutubeLinkPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pendingLink, setPendingLink] = useState<YoutubeLinkItem | null>(null);

  const loadLinks = useCallback(async (targetPage: number) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchYoutubeLinks(apiClient, {
        page: targetPage,
        size: PAGE_SIZE,
      });
      if (res.ok) {
        setData(res.data);
      } else {
        setError(res.message);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadLinks(page);
  }, [loadLinks, page]);

  const items = data?.content ?? [];
  const totalElements = data?.totalElements ?? 0;
  const totalPages = data?.totalPages ?? 0;
  const visiblePages = getVisiblePageNumbers(page, totalPages);

  function handleConfirmOpen() {
    if (!pendingLink) return;
    if (isSafeExternalHttpUrl(pendingLink.url)) {
      window.open(pendingLink.url, "_blank", "noopener,noreferrer");
    }
    setPendingLink(null);
  }

  return (
    <div className="mx-auto max-w-5xl pb-12 lg:px-6">
      <PageHeader
        title="빈티지 YouTube"
        showWordmark={false}
        trailing={
          <span className="pb-0.5 text-sm font-semibold text-[var(--vintly-ink-muted)]">
            <strong className="text-[22px] font-extrabold tabular-nums text-[var(--vintly-accent)]">
              {totalElements}
            </strong>{" "}
            개
          </span>
        }
      />

      <div className="px-5 lg:px-0">
        {loading && !data ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2, 3, 4, 5].map((idx) => (
              <div
                key={idx}
                className="h-[250px] animate-pulse rounded-[22px] bg-[var(--vintly-surface)]"
              />
            ))}
          </div>
        ) : error ? (
          <div className="rounded-[24px] bg-[var(--vintly-surface)] p-8 text-center">
            <p className="text-sm font-bold text-[var(--vintly-ink)]">{error}</p>
            <button
              type="button"
              onClick={() => void loadLinks(page)}
              className="mt-3 rounded-full bg-[var(--vintly-dark-tag)] px-4 py-2 text-xs font-bold text-white"
            >
              다시 시도
            </button>
          </div>
        ) : items.length === 0 ? (
          <HangerEmptyState message="등록된 추천 YouTube 영상이 없습니다." />
        ) : (
          <>
            <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((item) => {
                const thumb = getYoutubeThumbnailUrl(item.url);
                return (
                  <li key={item.youtubeLinkId}>
                    <button
                      type="button"
                      onClick={() => setPendingLink(item)}
                      className="group flex h-full w-full flex-col overflow-hidden rounded-[22px] bg-[var(--vintly-surface)] text-left transition hover:bg-[var(--vintly-surface-muted)]/85 active:scale-[0.99]"
                    >
                      <div className="relative aspect-video w-full overflow-hidden bg-[var(--vintly-dark-tag)]">
                        {thumb ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={thumb}
                            alt={item.title}
                            loading="lazy"
                            className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center bg-[var(--vintly-dark-tag)] text-[var(--vintly-dark-muted)]">
                            <Play className="h-10 w-10" />
                          </div>
                        )}

                        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/15 transition group-hover:bg-black/25">
                          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--vintly-dark-tag)]/85 text-white shadow-md">
                            <Play className="ml-0.5 h-5 w-5 fill-white" />
                          </span>
                        </div>

                        {item.isAd ? (
                          <span className="absolute top-3 left-3 rounded-full bg-[var(--vintly-dark-tag)]/90 px-2.5 py-0.5 text-[10.5px] font-extrabold tracking-wider text-white">
                            AD
                          </span>
                        ) : null}
                      </div>

                      <div className="flex flex-1 flex-col p-4">
                        <h2 className="line-clamp-2 text-[15px] font-extrabold leading-snug text-[var(--vintly-ink)]">
                          {item.title}
                        </h2>
                        {item.description ? (
                          <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[var(--vintly-ink-secondary)]">
                            {item.description}
                          </p>
                        ) : null}
                        <div className="mt-auto flex items-center justify-between pt-3 text-[11px] font-semibold text-[var(--vintly-ink-muted)]">
                          <span>{formatKoreanDateTime(item.createdAt)}</span>
                          <span className="inline-flex items-center gap-1 text-[var(--vintly-accent)]">
                            YouTube
                            <ExternalLink className="h-3 w-3" />
                          </span>
                        </div>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>

            {totalPages > 1 ? (
              <nav
                aria-label="YouTube 페이지 이동"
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

      {/* 외부 YouTube 열기 확인 모달 */}
      {pendingLink ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 px-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="yt-open-modal-title"
        >
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-2">
              <h2
                id="yt-open-modal-title"
                className="text-lg font-extrabold text-[var(--vintly-ink)]"
              >
                YouTube로 이동할까요?
              </h2>
              <button
                type="button"
                onClick={() => setPendingLink(null)}
                aria-label="닫기"
                className="rounded-full p-1 text-[var(--vintly-ink-muted)] hover:bg-[var(--vintly-surface)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <p className="mt-2.5 text-sm font-bold text-[var(--vintly-ink)]">
              {pendingLink.title}
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--vintly-ink-secondary)]">
              새 탭에서 외부 YouTube 페이지가 열립니다.
              {pendingLink.isAd ? " (광고가 포함된 추천 영상입니다.)" : ""}
            </p>

            <div className="mt-5 flex gap-2">
              <button
                type="button"
                onClick={() => setPendingLink(null)}
                className="flex-1 rounded-xl border border-[var(--vintly-border)] py-2.5 text-sm font-bold text-[var(--vintly-ink-secondary)] transition hover:bg-[var(--vintly-surface)]"
              >
                취소
              </button>
              <button
                type="button"
                onClick={handleConfirmOpen}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[var(--vintly-dark-tag)] py-2.5 text-sm font-bold text-white transition hover:opacity-90"
              >
                <span>열기</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
