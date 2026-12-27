"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CornerDownRight,
  Eye,
  Flag,
  Heart,
  Pencil,
  Share2,
  ShieldBan,
  Trash2,
  X,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { BlockConfirmModal } from "@/components/moderation/BlockConfirmModal";
import { ReportModal } from "@/components/moderation/ReportModal";
import { PhotoCarousel } from "@/components/ui/PhotoCarousel";
import {
  DashedDivider,
  HangerEmptyState,
} from "@/components/ui/VintlyPrimitives";
import { apiClient, useAuth } from "@/lib/auth/authStore";
import {
  createBoardComment,
  deleteBoard,
  deleteBoardComment,
  fetchBoardDetail,
  groupBoardComments,
  toggleBoardLike,
  updateBoardComment,
} from "@/lib/board/boardService";
import type { BoardComment, BoardDetail } from "@/lib/board/types";
import { formatKoreanDateTime } from "@/lib/format/date";
import type { ReportTargetType } from "@/lib/moderation/moderationService";
import { MAX_COMMENT_LENGTH } from "@/lib/validation/validators";

interface BoardDetailViewProps {
  boardId: number;
}

export function BoardDetailView({ boardId }: BoardDetailViewProps) {
  const router = useRouter();
  const { user, ready } = useAuth();
  const commentInputRef = useRef<HTMLInputElement | null>(null);

  const [detail, setDetail] = useState<BoardDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [liking, setLiking] = useState(false);
  const [deletingPost, setDeletingPost] = useState(false);

  const [commentText, setCommentText] = useState("");
  const [replyTarget, setReplyTarget] = useState<BoardComment | null>(null);
  const [submittingComment, setSubmittingComment] = useState(false);

  const [editingCommentId, setEditingCommentId] = useState<number | null>(null);
  const [editingText, setEditingText] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  const [reportTarget, setReportTarget] = useState<{
    targetType: ReportTargetType;
    targetId: number;
    title: string;
  } | null>(null);
  const [blockTarget, setBlockTarget] = useState<{
    memberId: number;
    nickname: string;
    isAuthor: boolean;
  } | null>(null);

  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => setToast(msg), []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(timer);
  }, [toast]);

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchBoardDetail(apiClient, boardId);
      if (res.ok) {
        setDetail(res.data);
      } else {
        setError(res.message);
      }
    } finally {
      setLoading(false);
    }
  }, [boardId]);

  useEffect(() => {
    if (!ready) return;
    void loadDetail();
  }, [loadDetail, ready, user?.memberId]);

  const commentGroups = useMemo(
    () => (detail ? groupBoardComments(detail.comments) : []),
    [detail],
  );

  const loginUrl = `/auth/login?next=${encodeURIComponent(`/boards/${boardId}`)}`;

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
      const res = await toggleBoardLike(apiClient, boardId, detail.liked);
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

  async function handleDeletePost() {
    if (deletingPost) return;
    if (!window.confirm("이 게시글을 삭제할까요? 삭제 후에는 복구할 수 없습니다.")) {
      return;
    }

    setDeletingPost(true);
    try {
      const res = await deleteBoard(apiClient, boardId);
      if (res.ok) {
        router.replace("/boards");
        return;
      }
      if (res.authExpired) {
        redirectToLogin();
        return;
      }
      showToast(res.message);
    } finally {
      setDeletingPost(false);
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
      const res = await createBoardComment(apiClient, boardId, {
        parentId: replyTarget?.commentId ?? 0,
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
      const res = await updateBoardComment(apiClient, boardId, commentId, trimmed);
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
    const res = await deleteBoardComment(apiClient, boardId, commentId);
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

  async function handleShare() {
    const url = typeof window !== "undefined" ? window.location.href : "";
    try {
      if (navigator.share && detail) {
        await navigator.share({ title: `${detail.title} | Vintly`, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      showToast("게시글 링크를 복사했습니다.");
    } catch {
      // 공유 취소 무시
    }
  }

  function startReply(comment: BoardComment) {
    if (!user) {
      redirectToLogin();
      return;
    }
    setReplyTarget(comment);
    setEditingCommentId(null);
    setTimeout(() => commentInputRef.current?.focus(), 0);
  }

  function renderCommentItem(comment: BoardComment, isReply: boolean) {
    const isOwner = Boolean(user && user.memberId === comment.memberId);
    const isEditing = editingCommentId === comment.commentId;
    const initial = (comment.authorNickname || "?").slice(0, 1).toUpperCase();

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

          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--vintly-accent-tint)] text-xs font-extrabold text-[var(--vintly-accent)]">
            {initial}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span className="text-sm font-extrabold text-[var(--vintly-ink)]">
                {comment.authorNickname}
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
                      onClick={() =>
                        setReportTarget({
                          targetType: "BOARD_COMMENT",
                          targetId: comment.commentId,
                          title: "댓글 신고",
                        })
                      }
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
                          nickname: comment.authorNickname,
                          isAuthor: detail?.memberId === comment.memberId,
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
      <div className="mx-auto max-w-3xl px-5 py-6">
        <div className="h-8 w-2/3 animate-pulse rounded-lg bg-[var(--vintly-surface)]" />
        <div className="mt-4 h-64 animate-pulse rounded-2xl bg-[var(--vintly-surface)]" />
      </div>
    );
  }

  if (error || !detail) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center px-5 text-center">
        <HangerEmptyState message={error || "게시글을 찾을 수 없습니다."} />
        <Link
          href="/boards"
          className="mt-2 rounded-full bg-[var(--vintly-dark-tag)] px-5 py-2.5 text-xs font-bold text-white"
        >
          커뮤니티 목록으로 돌아가기
        </Link>
      </div>
    );
  }

  const isPostAuthor = Boolean(user && user.memberId === detail.memberId);
  const canDeletePost = isPostAuthor || user?.role === "ROLE_ADMIN";
  const imageUrls = detail.imgList.map((img) => img.imgPath);

  return (
    <div className="min-h-screen bg-[var(--vintly-bg)] pb-28">
      {/* 상단 내비게이션 바 */}
      <div className="sticky top-0 z-20 border-b border-[var(--vintly-border)]/70 bg-white/95 backdrop-blur lg:top-16">
        <div className="mx-auto flex h-13 max-w-3xl items-center justify-between px-4">
          <Link
            href="/boards"
            className="inline-flex items-center gap-1.5 rounded-full py-1.5 pr-3 pl-1 text-sm font-bold text-[var(--vintly-ink)] transition hover:bg-[var(--vintly-surface)]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>커뮤니티</span>
          </Link>

          <button
            type="button"
            onClick={handleShare}
            aria-label="게시글 링크 공유"
            className="flex h-9 w-9 items-center justify-center rounded-full text-[var(--vintly-ink-secondary)] transition hover:bg-[var(--vintly-surface)] hover:text-[var(--vintly-ink)]"
          >
            <Share2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      <article className="mx-auto max-w-3xl">
        {/* 제목 + 작성자 메타 */}
        <header className="px-5 pt-6 pb-4 lg:px-1">
          <h1 className="text-2xl font-black leading-snug tracking-[-0.03em] text-[var(--vintly-ink)] sm:text-[26px]">
            {detail.title}
          </h1>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--vintly-accent-tint)] text-xs font-extrabold text-[var(--vintly-accent)]">
                {(detail.authorNickname || "?").slice(0, 1).toUpperCase()}
              </div>
              <div>
                <p className="text-sm font-extrabold text-[var(--vintly-ink)]">
                  {detail.authorNickname}
                </p>
                <div className="flex items-center gap-2 text-xs text-[var(--vintly-ink-muted)]">
                  <span>{formatKoreanDateTime(detail.createdAt)}</span>
                  <span className="inline-flex items-center gap-1">
                    <Eye className="h-3.5 w-3.5" />
                    {detail.viewCount}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 text-xs font-semibold">
              {isPostAuthor ? (
                <Link
                  href={`/boards/${boardId}/edit`}
                  className="inline-flex items-center gap-1 rounded-full border border-[var(--vintly-border)] px-3 py-1.5 text-[var(--vintly-ink-secondary)] transition hover:bg-[var(--vintly-surface)]"
                >
                  <Pencil className="h-3 w-3" />
                  수정
                </Link>
              ) : null}

              {canDeletePost ? (
                <button
                  type="button"
                  onClick={handleDeletePost}
                  disabled={deletingPost}
                  className="inline-flex items-center gap-1 rounded-full border border-[var(--vintly-danger)]/30 px-3 py-1.5 text-[var(--vintly-danger)] transition hover:bg-[#FDF3F2] disabled:opacity-50"
                >
                  <Trash2 className="h-3 w-3" />
                  {deletingPost ? "삭제 중..." : "삭제"}
                </button>
              ) : null}

              {user && !isPostAuthor ? (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setReportTarget({
                        targetType: "BOARD",
                        targetId: detail.boardId,
                        title: "게시글 신고",
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-full bg-[var(--vintly-surface)] px-3 py-1.5 text-[var(--vintly-ink-secondary)] transition hover:text-[var(--vintly-danger)]"
                  >
                    <Flag className="h-3 w-3" />
                    신고
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setBlockTarget({
                        memberId: detail.memberId,
                        nickname: detail.authorNickname,
                        isAuthor: true,
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-full bg-[var(--vintly-surface)] px-3 py-1.5 text-[var(--vintly-ink-secondary)] transition hover:text-[var(--vintly-danger)]"
                  >
                    <ShieldBan className="h-3 w-3" />
                    차단
                  </button>
                </>
              ) : null}
            </div>
          </div>
        </header>

        {/* 이미지 캐러셀 (이미지가 있을 때만) */}
        {imageUrls.length > 0 ? (
          <div className="mb-5">
            <PhotoCarousel
              images={imageUrls}
              altPrefix={detail.title}
              className="h-[320px] sm:h-[420px] lg:rounded-3xl"
            />
          </div>
        ) : null}

        {/* 본문 + 좋아요 버튼 */}
        <section className="px-5 pb-6 lg:px-1">
          <div className="whitespace-pre-wrap break-words text-[15px] leading-[1.75] text-[var(--vintly-ink)]">
            {detail.content}
          </div>

          <div className="mt-7 flex items-center justify-between">
            <button
              type="button"
              onClick={handleToggleLike}
              disabled={liking}
              aria-pressed={detail.liked}
              className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-sm font-extrabold tabular-nums transition active:scale-95 ${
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
              <span>좋아요 {detail.likeCount}</span>
            </button>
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
            <HangerEmptyState message="아직 댓글이 없습니다. 첫 댓글을 남겨보세요." />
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
                @{replyTarget.authorNickname} 님에게 답글 작성 중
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
                    ? `@${replyTarget.authorNickname} 님에게 답글 남기기`
                    : "댓글을 입력해 주세요"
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
                로그인하고 이 게시글에 댓글을 남겨보세요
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
        open={reportTarget !== null}
        targetType={reportTarget?.targetType ?? "BOARD"}
        targetId={reportTarget?.targetId ?? 0}
        title={reportTarget?.title ?? "신고하기"}
        onClose={() => setReportTarget(null)}
        onSuccess={(msg) => showToast(msg)}
        onAuthExpired={redirectToLogin}
      />

      <BlockConfirmModal
        open={blockTarget !== null}
        memberId={blockTarget?.memberId ?? 0}
        nickname={blockTarget?.nickname ?? ""}
        onClose={() => setBlockTarget(null)}
        onSuccess={async (msg) => {
          const blockedAuthor = blockTarget?.isAuthor;
          showToast(msg);
          if (blockedAuthor) {
            router.replace("/boards");
            return;
          }
          await loadDetail();
        }}
        onAuthExpired={redirectToLogin}
      />
    </div>
  );
}
