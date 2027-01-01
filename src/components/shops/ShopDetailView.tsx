"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Check,
  Copy,
  CornerDownRight,
  ExternalLink,
  Flag,
  Heart,
  Instagram,
  MapPin,
  Pencil,
  Share2,
  ShieldBan,
  Trash2,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { BlockConfirmModal } from "@/components/moderation/BlockConfirmModal";
import { ReportModal } from "@/components/moderation/ReportModal";
import { PhotoCarousel } from "@/components/ui/PhotoCarousel";
import { UserAvatar } from "@/components/ui/UserAvatar";
import {
  DashedDivider,
  HangerEmptyState,
} from "@/components/ui/VintlyPrimitives";
import { apiClient, useAuth } from "@/lib/auth/authStore";
import { formatKoreanDateTime } from "@/lib/format/date";
import { MAX_COMMENT_LENGTH } from "@/lib/validation/validators";
import {
  buildNaverMapSearchUrl,
  createVintageComment,
  deleteVintageComment,
  fetchVintageDetail,
  formatFullAddress,
  groupComments,
  resolveInstagramLink,
  toggleVintageLike,
  updateVintageComment,
} from "@/lib/vintage/vintageService";
import type { VintageShopComment, VintageShopDetail } from "@/lib/vintage/types";

interface ShopDetailViewProps {
  shopId: number;
}

export function ShopDetailView({ shopId }: ShopDetailViewProps) {
  const router = useRouter();
  const { user, ready } = useAuth();
  const commentInputRef = useRef<HTMLInputElement | null>(null);

  const [detail, setDetail] = useState<VintageShopDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [liking, setLiking] = useState(false);
  const [commentText, setCommentText] = useState("");
  const [replyTarget, setReplyTarget] = useState<VintageShopComment | null>(null);
  const [submittingComment, setSubmittingComment] = useState(false);

  const [editingCommentId, setEditingCommentId] = useState<number | null>(null);
  const [editingText, setEditingText] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  const [reportTargetId, setReportTargetId] = useState<number | null>(null);
  const [blockTarget, setBlockTarget] = useState<{
    memberId: number;
    nickname: string;
  } | null>(null);

  const [copiedAddr, setCopiedAddr] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(timer);
  }, [toast]);

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchVintageDetail(apiClient, shopId);
      if (res.ok) {
        setDetail(res.data);
      } else {
        setError(res.message);
      }
    } finally {
      setLoading(false);
    }
  }, [shopId]);

  // 부팅 Silent Refresh 완료 후(로그인 여부 확정 시) 상세를 불러와 liked/차단 필터 정확도 보장
  useEffect(() => {
    if (!ready) return;
    void loadDetail();
  }, [loadDetail, ready, user?.memberId]);

  const commentGroups = useMemo(
    () => (detail ? groupComments(detail.comments) : []),
    [detail],
  );

  const loginUrl = `/auth/login?next=${encodeURIComponent(`/shops/${shopId}`)}`;

  function redirectToLogin() {
    router.push(loginUrl);
  }

  async function handleToggleLike() {
    if (!detail || liking) return;
    if (!user) {
      redirectToLogin();
      return;
    }

    setLiking(true);
    try {
      const res = await toggleVintageLike(apiClient, shopId, detail.liked);
      if (res.ok) {
        setDetail((prev) =>
          prev
            ? { ...prev, liked: res.data.liked, likeCount: res.data.likeCount }
            : prev,
        );
        return;
      }
      if (res.authExpired) {
        redirectToLogin();
        return;
      }
      showToast(res.message);
    } finally {
      setLiking(false);
    }
  }

  async function handleSubmitComment(e: FormEvent) {
    e.preventDefault();
    if (!user) {
      redirectToLogin();
      return;
    }
    const trimmed = commentText.trim();
    if (!trimmed || submittingComment) return;
    if (trimmed.length > MAX_COMMENT_LENGTH) {
      showToast(`댓글은 ${MAX_COMMENT_LENGTH}자 이하로 입력해 주세요.`);
      return;
    }

    setSubmittingComment(true);
    try {
      const res = await createVintageComment(apiClient, shopId, {
        parentCommentId: replyTarget?.commentId ?? 0,
        comment: trimmed,
      });
      if (res.ok) {
        setCommentText("");
        setReplyTarget(null);
        await loadDetail();
        return;
      }
      if (res.authExpired) {
        redirectToLogin();
        return;
      }
      showToast(res.message);
    } finally {
      setSubmittingComment(false);
    }
  }

  async function handleSaveEdit(commentId: number) {
    const trimmed = editingText.trim();
    if (!trimmed || savingEdit) return;
    if (trimmed.length > MAX_COMMENT_LENGTH) {
      showToast(`댓글은 ${MAX_COMMENT_LENGTH}자 이하로 입력해 주세요.`);
      return;
    }

    setSavingEdit(true);
    try {
      const res = await updateVintageComment(apiClient, shopId, commentId, trimmed);
      if (res.ok) {
        setEditingCommentId(null);
        setEditingText("");
        await loadDetail();
        showToast("댓글이 수정되었습니다.");
        return;
      }
      if (res.authExpired) {
        redirectToLogin();
        return;
      }
      showToast(res.message);
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleDeleteComment(commentId: number) {
    if (!window.confirm("이 댓글을 삭제할까요?")) return;
    const res = await deleteVintageComment(apiClient, shopId, commentId);
    if (res.ok) {
      if (replyTarget?.commentId === commentId) {
        setReplyTarget(null);
      }
      await loadDetail();
      showToast("댓글이 삭제되었습니다.");
      return;
    }
    if (res.authExpired) {
      redirectToLogin();
      return;
    }
    showToast(res.message);
  }

  async function handleCopyAddress(address: string) {
    try {
      await navigator.clipboard.writeText(address);
      setCopiedAddr(true);
      showToast("주소를 복사했습니다.");
      setTimeout(() => setCopiedAddr(false), 1800);
    } catch {
      showToast("클립보드 복사를 지원하지 않는 환경입니다.");
    }
  }

  async function handleShare() {
    const url = typeof window !== "undefined" ? window.location.href : "";
    try {
      if (navigator.share && detail) {
        await navigator.share({ title: `${detail.name} | Vintly`, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      showToast("매장 링크를 복사했습니다.");
    } catch {
      // 사용자 공유 취소는 무시
    }
  }

  function startReply(comment: VintageShopComment) {
    if (!user) {
      redirectToLogin();
      return;
    }
    setReplyTarget(comment);
    setEditingCommentId(null);
    setTimeout(() => commentInputRef.current?.focus(), 0);
  }

  function renderCommentItem(comment: VintageShopComment, isReply: boolean) {
    const isOwner = Boolean(user && user.memberId === comment.memberId);
    const isEditing = editingCommentId === comment.commentId;

    return (
      <div
        key={comment.commentId}
        className={`${
          isReply
            ? "ml-8 mt-2.5 rounded-2xl bg-[var(--vintly-surface)]/80 px-3.5 py-3"
            : "py-4"
        }`}
      >
        <div className="flex items-start gap-3">
          {isReply ? (
            <CornerDownRight className="mt-1 h-4 w-4 shrink-0 text-[var(--vintly-ink-muted)]" />
          ) : null}

          <UserAvatar
            nickname={comment.nickname}
            profileImgPath={comment.profileImgPath}
            sizeClass="h-8 w-8"
            textClass="text-xs"
          />

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span className="text-sm font-extrabold text-[var(--vintly-ink)]">
                {comment.nickname}
              </span>
              <span className="text-[11px] text-[var(--vintly-ink-muted)]">
                {formatKoreanDateTime(comment.createdAt)}
              </span>
              {comment.edited ? (
                <span className="text-[11px] text-[var(--vintly-ink-muted)]">
                  (수정됨)
                </span>
              ) : null}
            </div>

            {isEditing ? (
              <div className="mt-2 space-y-2">
                <textarea
                  rows={2}
                  maxLength={MAX_COMMENT_LENGTH}
                  value={editingText}
                  onChange={(e) => setEditingText(e.target.value)}
                  className="w-full resize-none rounded-xl border border-[var(--vintly-accent)] bg-white px-3 py-2 text-sm text-[var(--vintly-ink)] outline-none"
                />
                <div className="flex items-center justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCommentId(null);
                      setEditingText("");
                    }}
                    disabled={savingEdit}
                    className="rounded-full border border-[var(--vintly-border)] px-3 py-1 text-xs font-semibold text-[var(--vintly-ink-secondary)]"
                  >
                    취소
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSaveEdit(comment.commentId)}
                    disabled={savingEdit || !editingText.trim()}
                    className="rounded-full bg-[var(--vintly-dark-tag)] px-3.5 py-1 text-xs font-bold text-white disabled:opacity-45"
                  >
                    {savingEdit ? "저장 중..." : "저장"}
                  </button>
                </div>
              </div>
            ) : (
              <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-relaxed text-[var(--vintly-ink)]">
                {comment.content}
              </p>
            )}

            {!isEditing ? (
              <div className="mt-2 flex flex-wrap items-center gap-3 text-[11.5px] font-semibold text-[var(--vintly-ink-muted)]">
                {!isReply ? (
                  <button
                    type="button"
                    onClick={() => startReply(comment)}
                    className="transition hover:text-[var(--vintly-accent)]"
                  >
                    답글
                  </button>
                ) : null}

                {isOwner ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingCommentId(comment.commentId);
                        setEditingText(comment.content);
                        setReplyTarget(null);
                      }}
                      className="inline-flex items-center gap-1 transition hover:text-[var(--vintly-ink)]"
                    >
                      <Pencil className="h-3 w-3" />
                      수정
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteComment(comment.commentId)}
                      className="inline-flex items-center gap-1 text-[var(--vintly-danger)]/85 transition hover:text-[var(--vintly-danger)]"
                    >
                      <Trash2 className="h-3 w-3" />
                      삭제
                    </button>
                  </>
                ) : user ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setReportTargetId(comment.commentId)}
                      className="inline-flex items-center gap-1 transition hover:text-[var(--vintly-danger)]"
                    >
                      <Flag className="h-3 w-3" />
                      신고
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setBlockTarget({
                          memberId: comment.memberId,
                          nickname: comment.nickname,
                        })
                      }
                      className="inline-flex items-center gap-1 transition hover:text-[var(--vintly-danger)]"
                    >
                      <ShieldBan className="h-3 w-3" />
                      차단
                    </button>
                  </>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
      </div>
    );
  }

  if (loading && !detail) {
    return (
      <div className="mx-auto max-w-3xl pb-16">
        <div className="h-[340px] animate-pulse bg-[var(--vintly-surface)] sm:h-[420px]" />
        <div className="space-y-4 px-5 py-6">
          <div className="h-7 w-1/2 animate-pulse rounded-lg bg-[var(--vintly-surface)]" />
          <div className="h-4 w-3/4 animate-pulse rounded-lg bg-[var(--vintly-surface)]" />
        </div>
      </div>
    );
  }

  if (error || !detail) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center px-5 text-center">
        <HangerEmptyState
          message={error || "빈티지 샵 정보를 찾을 수 없습니다."}
        />
        <Link
          href="/"
          className="mt-2 rounded-full bg-[var(--vintly-dark-tag)] px-5 py-2.5 text-xs font-bold text-white"
        >
          빈티지 샵 지도로 돌아가기
        </Link>
      </div>
    );
  }

  const fullAddress = formatFullAddress(detail);
  const imageUrls = detail.imgList.map((img) => img.imgPath);
  const naverMapSearchUrl = buildNaverMapSearchUrl(detail);
  const instagramLink = resolveInstagramLink(detail.instagram);

  return (
    <div className="min-h-screen bg-[var(--vintly-bg)] pb-28">
      {/* 상단 내비게이션 바 */}
      <div className="sticky top-0 z-20 border-b border-[var(--vintly-border)]/70 bg-white/95 backdrop-blur lg:top-16">
        <div className="mx-auto flex h-13 max-w-3xl items-center justify-between px-4">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-full py-1.5 pr-3 pl-1 text-sm font-bold text-[var(--vintly-ink)] transition hover:bg-[var(--vintly-surface)]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>빈티지 샵</span>
          </Link>

          <button
            type="button"
            onClick={handleShare}
            aria-label="매장 링크 공유"
            className="flex h-9 w-9 items-center justify-center rounded-full text-[var(--vintly-ink-secondary)] transition hover:bg-[var(--vintly-surface)] hover:text-[var(--vintly-ink)]"
          >
            <Share2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* 본문 컨테이너 */}
      <article className="mx-auto max-w-3xl">
        {/* 풀블리드 사진 캐러셀 (하단 겹침 없이 원본 비율 보존) */}
        <PhotoCarousel
          images={imageUrls}
          altPrefix={detail.name}
          emptyMessage="등록된 매장 사진이 없습니다."
          className="h-[320px] sm:h-[420px] lg:mt-5 lg:rounded-3xl"
        />

        {/* 매장 기본 정보 */}
        <section className="px-5 pt-6 pb-5 lg:px-1">
          <div className="flex items-start justify-between gap-4">
            <h1 className="text-2xl font-black tracking-[-0.03em] text-[var(--vintly-ink)] sm:text-[26px]">
              {detail.name}
            </h1>

            <button
              type="button"
              onClick={handleToggleLike}
              disabled={liking}
              aria-pressed={detail.liked}
              aria-label={detail.liked ? "좋아요 취소" : "좋아요"}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-2 text-sm font-extrabold tabular-nums transition active:scale-95 ${
                detail.liked
                  ? "border-[var(--vintly-heart)]/30 bg-[#FDF3F2] text-[var(--vintly-heart)]"
                  : "border-[var(--vintly-border)] bg-white text-[var(--vintly-ink)] hover:bg-[var(--vintly-surface)]"
              }`}
            >
              <Heart
                className={`h-4 w-4 ${
                  detail.liked
                    ? "fill-[var(--vintly-heart)] text-[var(--vintly-heart)]"
                    : "text-[var(--vintly-ink-secondary)]"
                }`}
              />
              <span>{detail.likeCount}</span>
            </button>
          </div>

          {detail.genres && detail.genres.length > 0 ? (
            <div className="mt-3 flex flex-wrap items-center gap-1.5" aria-label="매장 장르">
              {detail.genres.map((genre) => (
                <span
                  key={genre.genreId}
                  className="rounded-full bg-[var(--vintly-accent-tint)] px-2.5 py-1 text-xs font-bold text-[var(--vintly-accent)]"
                >
                  {genre.name}
                </span>
              ))}
            </div>
          ) : null}

          <div className="mt-3.5 flex items-start gap-2 text-sm text-[var(--vintly-ink-secondary)]">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[var(--vintly-accent)]" />
            <span className="leading-relaxed">{fullAddress}</span>
          </div>

          <div className="mt-3.5 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleCopyAddress(fullAddress)}
              className="inline-flex items-center gap-1.5 rounded-full bg-[var(--vintly-surface)] px-3.5 py-1.5 text-xs font-bold text-[var(--vintly-ink-secondary)] transition hover:bg-[var(--vintly-surface-muted)]"
            >
              {copiedAddr ? (
                <Check className="h-3.5 w-3.5 text-[var(--vintly-accent)]" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              <span>{copiedAddr ? "복사됨" : "주소 복사"}</span>
            </button>

            <a
              href={naverMapSearchUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full bg-[var(--vintly-accent-tint)] px-3.5 py-1.5 text-xs font-bold text-[var(--vintly-accent)] transition hover:opacity-90"
            >
              <span>네이버 지도에서 보기</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>

            {instagramLink ? (
              <a
                href={instagramLink.url}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`${detail.name} 인스타그램 (${instagramLink.label})`}
                className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-[var(--vintly-border)] bg-white px-3.5 py-1.5 text-xs font-bold text-[var(--vintly-ink)] transition hover:bg-[var(--vintly-surface)]"
              >
                <Instagram className="h-3.5 w-3.5 shrink-0 text-[var(--vintly-accent)]" />
                <span className="truncate">{instagramLink.label}</span>
                <ExternalLink className="h-3 w-3 shrink-0 text-[var(--vintly-ink-muted)]" />
              </a>
            ) : null}
          </div>
        </section>

        <div className="px-5 lg:px-1">
          <DashedDivider />
        </div>

        {/* 댓글 섹션 */}
        <section className="px-5 pt-5 lg:px-1">
          <div className="flex items-center gap-1.5">
            <h2 className="text-base font-extrabold text-[var(--vintly-ink)]">
              댓글
            </h2>
            <span className="text-base font-extrabold tabular-nums text-[var(--vintly-accent)]">
              {detail.comments.length}
            </span>
          </div>

          {commentGroups.length === 0 ? (
            <HangerEmptyState message="아직 댓글이 없습니다. 첫 방문 후기를 남겨보세요." />
          ) : (
            <div className="mt-2 divide-y divide-[var(--vintly-border)]/70">
              {commentGroups.map(({ root, replies }) => (
                <div key={root.commentId} className="pb-2">
                  {renderCommentItem(root, false)}
                  {replies.map((reply) => renderCommentItem(reply, true))}
                </div>
              ))}
            </div>
          )}
        </section>
      </article>

      {/* 하단 고정 댓글 입력 바 */}
      <div className="fixed inset-x-0 bottom-[70px] z-20 border-t border-[var(--vintly-border)] bg-white/95 backdrop-blur lg:bottom-0">
        <div className="mx-auto max-w-3xl px-4 py-3">
          {replyTarget ? (
            <div className="mb-2 flex items-center justify-between rounded-xl bg-[var(--vintly-accent-tint)] px-3 py-1.5 text-xs font-bold text-[var(--vintly-accent)]">
              <span className="truncate">
                @{replyTarget.nickname} 님에게 답글 작성 중
              </span>
              <button
                type="button"
                onClick={() => setReplyTarget(null)}
                aria-label="답글 취소"
                className="ml-2 rounded-full p-0.5 hover:bg-black/5"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : null}

          {user ? (
            <form onSubmit={handleSubmitComment} className="flex items-center gap-2">
              <input
                ref={commentInputRef}
                type="text"
                maxLength={MAX_COMMENT_LENGTH}
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                disabled={submittingComment}
                placeholder={
                  replyTarget
                    ? `@${replyTarget.nickname} 님에게 답글 남기기`
                    : "매장 방문 후기나 댓글을 남겨보세요"
                }
                aria-label="댓글 입력"
                className="h-11 flex-1 rounded-full bg-[var(--vintly-surface)] px-4 text-sm text-[var(--vintly-ink)] placeholder:text-[var(--vintly-ink-muted)] outline-none focus:ring-2 focus:ring-[var(--vintly-accent)]/25"
              />
              <button
                type="submit"
                disabled={submittingComment || !commentText.trim()}
                className="h-11 shrink-0 rounded-full bg-[var(--vintly-dark-tag)] px-5 text-sm font-bold text-white transition hover:opacity-90 disabled:opacity-40"
              >
                {submittingComment ? "..." : "등록"}
              </button>
            </form>
          ) : (
            <div className="flex items-center justify-between gap-3 rounded-full bg-[var(--vintly-surface)] py-2 pr-2 pl-4">
              <p className="truncate text-xs font-semibold text-[var(--vintly-ink-secondary)]">
                로그인하고 이 매장에 댓글을 남겨보세요
              </p>
              <Link
                href={loginUrl}
                className="shrink-0 rounded-full bg-[var(--vintly-dark-tag)] px-4 py-2 text-xs font-bold text-white"
              >
                로그인
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* 토스트 알림 */}
      {toast ? (
        <div
          role="status"
          className="fixed bottom-36 left-1/2 z-50 -translate-x-1/2 rounded-full bg-[var(--vintly-dark-tag)] px-4 py-2 text-xs font-bold text-white shadow-lg lg:bottom-20"
        >
          {toast}
        </div>
      ) : null}

      {/* 신고 / 차단 모달 */}
      <ReportModal
        open={reportTargetId !== null}
        targetType="VINTAGE_COMMENT"
        targetId={reportTargetId ?? 0}
        title="댓글 신고"
        onClose={() => setReportTargetId(null)}
        onSuccess={(msg) => showToast(msg)}
        onAuthExpired={redirectToLogin}
      />

      <BlockConfirmModal
        open={blockTarget !== null}
        memberId={blockTarget?.memberId ?? 0}
        nickname={blockTarget?.nickname ?? ""}
        onClose={() => setBlockTarget(null)}
        onSuccess={async (msg) => {
          showToast(msg);
          await loadDetail();
        }}
        onAuthExpired={redirectToLogin}
      />
    </div>
  );
}
