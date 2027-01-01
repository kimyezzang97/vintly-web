"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CornerDownRight,
  Flag,
  Heart,
  MapPin,
  Pencil,
  ShieldBan,
  Trash2,
  UserCheck,
  UserPlus,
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
import { UserAvatar } from "@/components/ui/UserAvatar";
import {
  DashedDivider,
  HangerEmptyState,
} from "@/components/ui/VintlyPrimitives";
import { apiClient, useAuth } from "@/lib/auth/authStore";
import {
  createFeedComment,
  deleteFeed,
  deleteFeedComment,
  fetchFeedDetail,
  groupFeedComments,
  toggleFeedLike,
  updateFeedComment,
  type FeedComment,
  type FeedDetail,
} from "@/lib/feed/feedService";
import { toggleUserFollow } from "@/lib/follow/followService";
import { formatKoreanDateTime } from "@/lib/format/date";
import type { ReportTargetType } from "@/lib/moderation/moderationService";
import { MAX_COMMENT_LENGTH } from "@/lib/validation/validators";

export function FeedDetailView({ feedId }: { feedId: number }) {
  const router = useRouter();
  const { user, ready } = useAuth();
  const commentInputRef = useRef<HTMLInputElement | null>(null);

  const [detail, setDetail] = useState<FeedDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [liking, setLiking] = useState(false);
  const [followingBusy, setFollowingBusy] = useState(false);
  const [commentText, setCommentText] = useState("");
  const [replyTarget, setReplyTarget] = useState<FeedComment | null>(null);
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
  } | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(timer);
  }, [toast]);

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchFeedDetail(apiClient, feedId);
      if (res.ok) {
        setDetail(res.data);
      } else {
        setError(res.message);
      }
    } finally {
      setLoading(false);
    }
  }, [feedId]);

  useEffect(() => {
    if (!ready) return;
    void loadDetail();
  }, [loadDetail, ready, user?.memberId]);

  const commentGroups = useMemo(
    () => (detail ? groupFeedComments(detail.comments) : []),
    [detail],
  );

  const loginUrl = `/auth/login?next=${encodeURIComponent(`/feed/${feedId}`)}`;

  async function handleToggleLike() {
    if (!detail || liking) return;
    if (!user) {
      router.push(loginUrl);
      return;
    }
    setLiking(true);
    try {
      const res = await toggleFeedLike(apiClient, feedId, detail.liked);
      if (res.ok) {
        setDetail((prev) =>
          prev
            ? { ...prev, liked: res.data.liked, likeCount: res.data.likeCount }
            : prev,
        );
      } else if (res.authExpired) {
        router.push(loginUrl);
      } else {
        setToast(res.message);
      }
    } finally {
      setLiking(false);
    }
  }

  async function handleToggleFollow() {
    if (!detail || followingBusy || detail.authorId <= 0) return;
    if (!user) {
      router.push(loginUrl);
      return;
    }
    setFollowingBusy(true);
    try {
      const res = await toggleUserFollow(
        apiClient,
        detail.authorId,
        detail.authorFollowing,
      );
      if (res.ok) {
        setDetail((prev) =>
          prev ? { ...prev, authorFollowing: res.data.following } : prev,
        );
      } else if (res.authExpired) {
        router.push(loginUrl);
      } else {
        setToast(res.message);
      }
    } finally {
      setFollowingBusy(false);
    }
  }

  async function handleDeleteFeed() {
    if (!window.confirm("이 피드를 삭제할까요?")) return;
    const res = await deleteFeed(apiClient, feedId);
    if (res.ok) {
      router.replace("/feed");
    } else if (res.authExpired) {
      router.push(loginUrl);
    } else {
      setToast(res.message);
    }
  }

  async function handleSubmitComment(e: FormEvent) {
    e.preventDefault();
    if (!user) {
      router.push(loginUrl);
      return;
    }
    const trimmed = commentText.trim();
    if (!trimmed || submittingComment) return;
    setSubmittingComment(true);
    try {
      const res = await createFeedComment(apiClient, feedId, {
        parentCommentId: replyTarget?.commentId ?? 0,
        comment: trimmed,
      });
      if (res.ok) {
        setCommentText("");
        setReplyTarget(null);
        await loadDetail();
      } else if (res.authExpired) {
        router.push(loginUrl);
      } else {
        setToast(res.message);
      }
    } finally {
      setSubmittingComment(false);
    }
  }

  async function handleSaveEdit(commentId: number) {
    const trimmed = editingText.trim();
    if (!trimmed || savingEdit) return;
    setSavingEdit(true);
    try {
      const res = await updateFeedComment(apiClient, feedId, commentId, trimmed);
      if (res.ok) {
        setEditingCommentId(null);
        setEditingText("");
        await loadDetail();
        setToast("댓글이 수정되었습니다.");
      } else if (res.authExpired) {
        router.push(loginUrl);
      } else {
        setToast(res.message);
      }
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleDeleteComment(commentId: number) {
    if (!window.confirm("이 댓글을 삭제할까요?")) return;
    const res = await deleteFeedComment(apiClient, feedId, commentId);
    if (res.ok) {
      if (replyTarget?.commentId === commentId) setReplyTarget(null);
      await loadDetail();
      setToast("댓글이 삭제되었습니다.");
    } else if (res.authExpired) {
      router.push(loginUrl);
    } else {
      setToast(res.message);
    }
  }

  function renderCommentItem(comment: FeedComment, isReply: boolean) {
    const isOwner = Boolean(
      user && comment.memberId > 0 && user.memberId === comment.memberId,
    );
    const isEditing = editingCommentId === comment.commentId;

    return (
      <div
        key={comment.commentId}
        className={
          isReply
            ? "ml-8 mt-2.5 rounded-2xl bg-[var(--vintly-surface)]/80 px-3.5 py-3"
            : "py-4"
        }
      >
        <div className="flex items-start gap-3">
          {isReply ? (
            <CornerDownRight className="mt-1 h-4 w-4 shrink-0 text-[var(--vintly-ink-muted)]" />
          ) : null}

          {comment.memberId > 0 ? (
            <Link href={`/users/${comment.memberId}`} className="shrink-0">
              <UserAvatar
                nickname={comment.nickname}
                profileImgPath={comment.profileImgPath}
                sizeClass="h-8 w-8"
                textClass="text-xs"
              />
            </Link>
          ) : (
            <UserAvatar
              nickname={comment.nickname}
              sizeClass="h-8 w-8"
              textClass="text-xs"
            />
          )}

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              {comment.memberId > 0 ? (
                <Link
                  href={`/users/${comment.memberId}`}
                  className="text-sm font-extrabold text-[var(--vintly-ink)] hover:underline"
                >
                  {comment.nickname}
                </Link>
              ) : (
                <span className="text-sm font-extrabold text-[var(--vintly-ink)]">
                  {comment.nickname}
                </span>
              )}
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
                    onClick={() => void handleSaveEdit(comment.commentId)}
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
                    onClick={() => {
                      if (!user) {
                        router.push(loginUrl);
                        return;
                      }
                      setReplyTarget(comment);
                      setEditingCommentId(null);
                      setTimeout(() => commentInputRef.current?.focus(), 0);
                    }}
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
                      className="inline-flex items-center gap-1 hover:text-[var(--vintly-ink)]"
                    >
                      <Pencil className="h-3 w-3" />
                      수정
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteComment(comment.commentId)}
                      className="inline-flex items-center gap-1 text-[var(--vintly-danger)]/85 hover:text-[var(--vintly-danger)]"
                    >
                      <Trash2 className="h-3 w-3" />
                      삭제
                    </button>
                  </>
                ) : user && comment.memberId > 0 ? (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        setReportTarget({
                          targetType: "FEED_COMMENT",
                          targetId: comment.commentId,
                          title: "피드 댓글 신고",
                        })
                      }
                      className="inline-flex items-center gap-1 hover:text-[var(--vintly-danger)]"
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
                      className="inline-flex items-center gap-1 hover:text-[var(--vintly-danger)]"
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
      <div className="mx-auto max-w-2xl pb-16">
        <div className="h-[360px] animate-pulse bg-[var(--vintly-surface)]" />
      </div>
    );
  }

  if (error || !detail) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center px-5 text-center">
        <HangerEmptyState message={error || "피드를 찾을 수 없습니다."} />
        <Link
          href="/feed"
          className="mt-2 rounded-full bg-[var(--vintly-dark-tag)] px-5 py-2.5 text-xs font-bold text-white"
        >
          피드 목록으로 돌아가기
        </Link>
      </div>
    );
  }

  const isOwner = Boolean(
    user && detail.authorId > 0 && user.memberId === detail.authorId,
  );
  const imageUrls = detail.images.map((i) => i.imgPath);

  return (
    <div className="min-h-screen bg-[var(--vintly-bg)] pb-28">
      <div className="sticky top-0 z-20 border-b border-[var(--vintly-border)]/70 bg-white/95 backdrop-blur lg:top-16">
        <div className="mx-auto flex h-13 max-w-2xl items-center justify-between px-4">
          <Link
            href="/feed"
            className="inline-flex items-center gap-1.5 rounded-full py-1.5 pr-3 pl-1 text-sm font-bold text-[var(--vintly-ink)] transition hover:bg-[var(--vintly-surface)]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>피드</span>
          </Link>

          <div className="flex items-center gap-1.5">
            {isOwner ? (
              <button
                type="button"
                onClick={() => void handleDeleteFeed()}
                className="inline-flex cursor-pointer items-center gap-1 rounded-full px-3 py-1.5 text-xs font-bold text-[var(--vintly-danger)] hover:bg-[#FDF3F2]"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>삭제</span>
              </button>
            ) : user && detail.authorId > 0 ? (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setReportTarget({
                      targetType: "FEED",
                      targetId: detail.feedId,
                      title: "피드 신고",
                    })
                  }
                  className="rounded-full p-2 text-[var(--vintly-ink-muted)] hover:bg-[var(--vintly-surface)] hover:text-[var(--vintly-danger)]"
                  aria-label="피드 신고"
                >
                  <Flag className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setBlockTarget({
                      memberId: detail.authorId,
                      nickname: detail.authorNickname,
                    })
                  }
                  className="rounded-full p-2 text-[var(--vintly-ink-muted)] hover:bg-[var(--vintly-surface)] hover:text-[var(--vintly-danger)]"
                  aria-label="작성자 차단"
                >
                  <ShieldBan className="h-4 w-4" />
                </button>
              </>
            ) : null}
          </div>
        </div>
      </div>

      <article className="mx-auto max-w-2xl">
        {/* 작성자 바 */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 lg:px-1">
          {detail.authorId > 0 ? (
            <Link
              href={`/users/${detail.authorId}`}
              className="flex min-w-0 items-center gap-3"
            >
              <UserAvatar
                nickname={detail.authorNickname}
                profileImgPath={detail.authorProfileImgPath}
                sizeClass="h-10 w-10"
                textClass="text-sm"
              />
              <div className="min-w-0">
                <p className="truncate text-sm font-extrabold text-[var(--vintly-ink)]">
                  {detail.authorNickname}
                </p>
                <p className="text-[11px] text-[var(--vintly-ink-muted)]">
                  {formatKoreanDateTime(detail.createdAt)}
                </p>
              </div>
            </Link>
          ) : (
            <div className="flex items-center gap-3">
              <UserAvatar
                nickname={detail.authorNickname}
                sizeClass="h-10 w-10"
                textClass="text-sm"
              />
              <div>
                <p className="text-sm font-extrabold text-[var(--vintly-ink)]">
                  {detail.authorNickname}
                </p>
                <p className="text-[11px] text-[var(--vintly-ink-muted)]">
                  {formatKoreanDateTime(detail.createdAt)}
                </p>
              </div>
            </div>
          )}

          {!isOwner && detail.authorId > 0 ? (
            <button
              type="button"
              onClick={() => void handleToggleFollow()}
              disabled={followingBusy}
              className={`inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full px-3.5 py-1.5 text-xs font-bold transition active:scale-95 disabled:opacity-45 ${
                detail.authorFollowing
                  ? "border border-[var(--vintly-border)] bg-[var(--vintly-surface)] text-[var(--vintly-ink-secondary)]"
                  : "bg-[var(--vintly-dark-tag)] text-white"
              }`}
            >
              {detail.authorFollowing ? (
                <>
                  <UserCheck className="h-3.5 w-3.5" />
                  <span>팔로잉</span>
                </>
              ) : (
                <>
                  <UserPlus className="h-3.5 w-3.5" />
                  <span>팔로우</span>
                </>
              )}
            </button>
          ) : null}
        </div>

        <PhotoCarousel
          images={imageUrls}
          altPrefix={`${detail.authorNickname} 피드`}
          className="h-[360px] sm:h-[460px] lg:rounded-3xl"
        />

        <section className="px-5 pt-4 pb-5 lg:px-1">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => void handleToggleLike()}
              disabled={liking}
              aria-pressed={detail.liked}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-extrabold tabular-nums transition active:scale-95 ${
                detail.liked
                  ? "border-[var(--vintly-heart)]/30 bg-[#FDF3F2] text-[var(--vintly-heart)]"
                  : "border-[var(--vintly-border)] bg-white text-[var(--vintly-ink)]"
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

          {detail.vintage || detail.genres.length > 0 ? (
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              {detail.vintage ? (
                <Link
                  href={`/shops/${detail.vintage.vintageId}`}
                  className="inline-flex items-center gap-1 rounded-full bg-[var(--vintly-dark-tag)] px-3 py-1 text-xs font-bold text-white transition hover:opacity-90"
                >
                  <MapPin className="h-3.5 w-3.5" />
                  <span>{detail.vintage.name}</span>
                </Link>
              ) : null}
              {detail.genres.map((g) => (
                <span
                  key={g.genreId}
                  className="rounded-full bg-[var(--vintly-accent-tint)] px-2.5 py-1 text-xs font-bold text-[var(--vintly-accent)]"
                >
                  {g.name}
                </span>
              ))}
            </div>
          ) : null}

          <p className="mt-4 whitespace-pre-wrap break-words text-[15px] leading-relaxed text-[var(--vintly-ink)]">
            {detail.content}
          </p>
        </section>

        <div className="px-5 lg:px-1">
          <DashedDivider />
        </div>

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
        <div className="mx-auto max-w-2xl px-4 py-3">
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
            <form
              onSubmit={handleSubmitComment}
              className="flex items-center gap-2"
            >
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
                    : "피드에 댓글을 남겨보세요"
                }
                aria-label="댓글 입력"
                className="h-11 flex-1 rounded-full bg-[var(--vintly-surface)] px-4 text-sm text-[var(--vintly-ink)] placeholder:text-[var(--vintly-ink-muted)] outline-none focus:ring-2 focus:ring-[var(--vintly-accent)]/25"
              />
              <button
                type="submit"
                disabled={submittingComment || !commentText.trim()}
                className="h-11 shrink-0 rounded-full bg-[var(--vintly-dark-tag)] px-5 text-sm font-bold text-white disabled:opacity-40"
              >
                {submittingComment ? "..." : "등록"}
              </button>
            </form>
          ) : (
            <div className="flex items-center justify-between gap-3 rounded-full bg-[var(--vintly-surface)] py-2 pr-2 pl-4">
              <p className="truncate text-xs font-semibold text-[var(--vintly-ink-secondary)]">
                로그인하고 댓글을 남겨보세요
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

      {toast ? (
        <div
          role="status"
          className="fixed bottom-36 left-1/2 z-50 -translate-x-1/2 rounded-full bg-[var(--vintly-dark-tag)] px-4 py-2 text-xs font-bold text-white shadow-lg lg:bottom-20"
        >
          {toast}
        </div>
      ) : null}

      <ReportModal
        open={reportTarget !== null}
        targetType={reportTarget?.targetType ?? "FEED"}
        targetId={reportTarget?.targetId ?? 0}
        title={reportTarget?.title ?? "신고"}
        onClose={() => setReportTarget(null)}
        onSuccess={(msg) => setToast(msg)}
        onAuthExpired={() => router.push(loginUrl)}
      />

      <BlockConfirmModal
        open={blockTarget !== null}
        memberId={blockTarget?.memberId ?? 0}
        nickname={blockTarget?.nickname ?? ""}
        onClose={() => setBlockTarget(null)}
        onSuccess={async (msg) => {
          setToast(msg);
          if (detail && blockTarget?.memberId === detail.authorId) {
            router.replace("/feed");
            return;
          }
          await loadDetail();
        }}
        onAuthExpired={() => router.push(loginUrl)}
      />
    </div>
  );
}
