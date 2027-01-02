"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Camera, ImagePlus, Lock, MapPin, Search, X } from "lucide-react";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import { apiClient, useAuth } from "@/lib/auth/authStore";
import {
  createFeed,
  MAX_FEED_CONTENT_LENGTH,
  MAX_FEED_GENRE_COUNT,
  MAX_FEED_IMAGE_COUNT,
  validateCreateFeedPayload,
  type FeedFormErrors,
} from "@/lib/feed/feedService";
import { validateImageFile } from "@/lib/validation/validators";
import type { VintageGenre, VintageShopSummary } from "@/lib/vintage/types";
import { fetchVintageList } from "@/lib/vintage/vintageService";

interface ImagePreviewItem {
  id: string;
  file: File;
  previewUrl: string;
}

interface FeedCreateModalProps {
  open: boolean;
  genres: VintageGenre[];
  onClose: () => void;
  onSuccess: (feedId: number, message: string) => void;
}

export function FeedCreateModal({
  open,
  genres,
  onClose,
  onSuccess,
}: FeedCreateModalProps) {
  const router = useRouter();
  const { user } = useAuth();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const previewUrlsRef = useRef<Set<string>>(new Set());

  const [content, setContent] = useState("");
  const [images, setImages] = useState<ImagePreviewItem[]>([]);
  const [selectedGenreIds, setSelectedGenreIds] = useState<Set<number>>(
    () => new Set(),
  );
  const [shops, setShops] = useState<VintageShopSummary[]>([]);
  const [shopQuery, setShopQuery] = useState("");
  const [selectedShop, setSelectedShop] = useState<VintageShopSummary | null>(
    null,
  );
  const [shopListOpen, setShopListOpen] = useState(false);

  const [fieldErrors, setFieldErrors] = useState<FeedFormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const urls = previewUrlsRef.current;
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
      urls.clear();
    };
  }, []);

  useEffect(() => {
    if (!open || !user || shops.length > 0) return;
    let cancelled = false;
    void fetchVintageList(apiClient).then((res) => {
      if (!cancelled && res.ok) {
        setShops(res.data);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [open, shops.length, user]);

  useEffect(() => {
    if (!open) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !submitting) {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose, open, submitting]);

  const filteredShops = useMemo(() => {
    const q = shopQuery.trim().toLowerCase();
    if (!q) return shops.slice(0, 8);
    return shops
      .filter((s) =>
        `${s.name} ${s.state} ${s.district}`.toLowerCase().includes(q),
      )
      .slice(0, 8);
  }, [shopQuery, shops]);

  if (!open) return null;

  function revokePreviewUrl(url: string) {
    URL.revokeObjectURL(url);
    previewUrlsRef.current.delete(url);
  }

  function resetForm() {
    images.forEach((item) => revokePreviewUrl(item.previewUrl));
    setContent("");
    setImages([]);
    setSelectedGenreIds(new Set());
    setSelectedShop(null);
    setShopQuery("");
    setShopListOpen(false);
    setFieldErrors({});
    setSubmitError(null);
  }

  function handleClose() {
    if (submitting) return;
    setSubmitError(null);
    onClose();
  }

  function handleImagesChange(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (files.length === 0) return;

    let remaining = MAX_FEED_IMAGE_COUNT - images.length;
    if (remaining <= 0) {
      setFieldErrors((prev) => ({
        ...prev,
        images: `피드 사진은 최대 ${MAX_FEED_IMAGE_COUNT}장까지 첨부할 수 있습니다.`,
      }));
      return;
    }

    const accepted: ImagePreviewItem[] = [];
    let firstError: string | undefined;

    for (const file of files) {
      if (remaining <= 0) {
        firstError ??= `최대 ${MAX_FEED_IMAGE_COUNT}장까지만 선택되었습니다.`;
        break;
      }
      const err = validateImageFile(file);
      if (err) {
        firstError ??= `${file.name}: ${err}`;
        continue;
      }
      const previewUrl = URL.createObjectURL(file);
      previewUrlsRef.current.add(previewUrl);
      accepted.push({
        id: `${file.name}-${file.size}-${Date.now()}-${Math.random()}`,
        file,
        previewUrl,
      });
      remaining -= 1;
    }

    if (accepted.length > 0) {
      setImages((prev) => [...prev, ...accepted]);
    }
    setFieldErrors((prev) => ({ ...prev, images: firstError }));
  }

  function removeImage(id: string) {
    setImages((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target) revokePreviewUrl(target.previewUrl);
      return prev.filter((item) => item.id !== id);
    });
    setFieldErrors((prev) => ({ ...prev, images: undefined }));
  }

  function toggleGenre(genreId: number) {
    setSelectedGenreIds((prev) => {
      const next = new Set(prev);
      if (next.has(genreId)) {
        next.delete(genreId);
      } else {
        if (next.size >= MAX_FEED_GENRE_COUNT) return prev;
        next.add(genreId);
      }
      return next;
    });
    if (fieldErrors.genreIds) {
      setFieldErrors((prev) => ({ ...prev, genreIds: undefined }));
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;

    const payload = {
      content,
      images: images.map((i) => i.file),
      vintageId: selectedShop?.vintageId ?? null,
      genreIds: Array.from(selectedGenreIds),
    };
    const errors = validateCreateFeedPayload(payload);
    setFieldErrors(errors);
    setSubmitError(null);
    if (Object.keys(errors).length > 0) return;

    setSubmitting(true);
    try {
      const res = await createFeed(apiClient, payload);
      if (res.ok) {
        resetForm();
        onSuccess(res.data.feedId, res.message || "피드가 등록되었습니다.");
        onClose();
        return;
      }
      if (res.authExpired) {
        onClose();
        router.push(`/auth/login?next=${encodeURIComponent("/feed")}`);
        return;
      }
      setSubmitError(res.message);
    } finally {
      setSubmitting(false);
    }
  }

  if (!user) {
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 px-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="feed-login-modal-title"
      >
        <div className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-xl">
          <div className="flex items-start justify-between gap-2">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--vintly-accent-tint)] text-[var(--vintly-accent)]">
              <Lock className="h-5 w-5" />
            </div>
            <button
              type="button"
              onClick={handleClose}
              aria-label="닫기"
              className="rounded-full p-1.5 text-[var(--vintly-ink-muted)] hover:bg-[var(--vintly-surface)]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <h2
            id="feed-login-modal-title"
            className="mt-4 text-lg font-extrabold text-[var(--vintly-ink)]"
          >
            로그인이 필요합니다
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[var(--vintly-ink-secondary)]">
            피드 작성과 팔로우 기능은 로그인한 회원만 이용할 수 있습니다.
          </p>
          <div className="mt-6 flex gap-2">
            <button
              type="button"
              onClick={handleClose}
              className="flex-1 rounded-xl border border-[var(--vintly-border)] py-2.5 text-sm font-bold text-[var(--vintly-ink-secondary)]"
            >
              닫기
            </button>
            <Link
              href={`/auth/login?next=${encodeURIComponent("/feed")}`}
              onClick={onClose}
              className="flex flex-1 items-center justify-center rounded-xl bg-[var(--vintly-dark-tag)] py-2.5 text-sm font-bold text-white"
            >
              로그인하기
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const remainingSlots = Math.max(0, MAX_FEED_IMAGE_COUNT - images.length);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 px-4 py-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="feed-create-modal-title"
    >
      <div className="flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-3xl bg-white shadow-xl">
        <div className="flex items-start justify-between gap-3 border-b border-[var(--vintly-border)] px-6 py-5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-[var(--vintly-accent-tint)] text-[var(--vintly-accent)]">
              <Camera className="h-4 w-4" />
            </span>
            <div>
              <h2
                id="feed-create-modal-title"
                className="text-lg font-extrabold text-[var(--vintly-ink)]"
              >
                새 피드 올리기
              </h2>
              <p className="text-xs text-[var(--vintly-ink-secondary)]">
                오늘의 빈티지 코디나 득템 기록을 공유해 보세요.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="닫기"
            disabled={submitting}
            className="rounded-full p-1.5 text-[var(--vintly-ink-muted)] hover:bg-[var(--vintly-surface)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          noValidate
          className="flex-1 overflow-y-auto px-6 py-5"
        >
          <div className="space-y-4">
            {/* 사진 (필수 1~5장) */}
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-xs font-bold text-[var(--vintly-ink-secondary)]">
                  사진 <span className="text-[var(--vintly-danger)]">*</span>{" "}
                  <span className="font-medium text-[var(--vintly-ink-muted)]">
                    (1 ~ {MAX_FEED_IMAGE_COUNT}장)
                  </span>
                </span>
                <span className="text-xs font-extrabold tabular-nums text-[var(--vintly-accent)]">
                  {images.length} / {MAX_FEED_IMAGE_COUNT}
                </span>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept=".jpg,.jpeg,.png,.webp,.gif,image/jpeg,image/png,image/webp,image/gif"
                multiple
                onChange={handleImagesChange}
                disabled={submitting || remainingSlots === 0}
                className="hidden"
              />

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={submitting || remainingSlots === 0}
                className={`flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed px-4 py-3 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-45 ${
                  fieldErrors.images
                    ? "border-[var(--vintly-danger)] bg-[#FDF3F2]/60 text-[var(--vintly-danger)]"
                    : "border-[var(--vintly-border)] bg-[var(--vintly-surface)] text-[var(--vintly-ink)] hover:border-[var(--vintly-accent)] hover:bg-[var(--vintly-accent-tint)]/50"
                }`}
              >
                <ImagePlus className="h-4 w-4 text-[var(--vintly-accent)]" />
                <span>
                  {remainingSlots === 0
                    ? `최대 ${MAX_FEED_IMAGE_COUNT}장까지 선택되었습니다`
                    : `사진 추가하기 (${remainingSlots}장 더 가능)`}
                </span>
              </button>

              {fieldErrors.images ? (
                <p className="mt-1 text-xs font-medium text-[var(--vintly-danger)]">
                  {fieldErrors.images}
                </p>
              ) : null}

              {images.length > 0 ? (
                <div className="mt-2.5 grid grid-cols-5 gap-2">
                  {images.map((item, idx) => (
                    <div
                      key={item.id}
                      className="relative aspect-square overflow-hidden rounded-xl border border-[var(--vintly-border)] bg-[var(--vintly-surface)]"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={item.previewUrl}
                        alt={`피드 사진 ${idx + 1}`}
                        className="h-full w-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => removeImage(item.id)}
                        aria-label={`피드 사진 ${idx + 1} 삭제`}
                        disabled={submitting}
                        className="absolute top-1 right-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/65 text-white"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>

            {/* 캡션 */}
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label
                  htmlFor="feed-content"
                  className="text-xs font-bold text-[var(--vintly-ink-secondary)]"
                >
                  내용 <span className="text-[var(--vintly-danger)]">*</span>
                </label>
                <span className="text-[11px] font-semibold tabular-nums text-[var(--vintly-ink-muted)]">
                  {content.length} / {MAX_FEED_CONTENT_LENGTH}
                </span>
              </div>
              <textarea
                id="feed-content"
                rows={4}
                maxLength={MAX_FEED_CONTENT_LENGTH}
                value={content}
                onChange={(e) => {
                  setContent(e.target.value);
                  if (fieldErrors.content) {
                    setFieldErrors((prev) => ({ ...prev, content: undefined }));
                  }
                }}
                disabled={submitting}
                placeholder="착장 포인트, 구매한 아이템, 방문 후기 등을 자유롭게 적어보세요"
                className="w-full resize-none rounded-xl border border-[var(--vintly-border)] bg-[var(--vintly-surface)] px-3.5 py-2.5 text-sm leading-relaxed text-[var(--vintly-ink)] placeholder:text-[var(--vintly-ink-muted)] transition outline-none focus:border-[var(--vintly-accent)] focus:bg-white"
              />
              {fieldErrors.content ? (
                <p className="mt-1 text-xs font-medium text-[var(--vintly-danger)]">
                  {fieldErrors.content}
                </p>
              ) : null}
            </div>

            {/* 방문 빈티지 매장 태그 (선택 0~1곳) */}
            <div>
              <span className="mb-1.5 block text-xs font-bold text-[var(--vintly-ink-secondary)]">
                방문 매장 태그{" "}
                <span className="font-medium text-[var(--vintly-ink-muted)]">
                  (선택)
                </span>
              </span>

              {selectedShop ? (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--vintly-accent)]/35 bg-[var(--vintly-accent-tint)]/60 px-3.5 py-2.5">
                  <div className="flex min-w-0 items-center gap-2">
                    <MapPin className="h-4 w-4 shrink-0 text-[var(--vintly-accent)]" />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-extrabold text-[var(--vintly-ink)]">
                        {selectedShop.name}
                      </p>
                      <p className="truncate text-[11px] text-[var(--vintly-ink-secondary)]">
                        {selectedShop.state} {selectedShop.district}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedShop(null)}
                    disabled={submitting}
                    aria-label="방문 매장 태그 해제"
                    className="rounded-full p-1 text-[var(--vintly-ink-muted)] hover:bg-white/60 hover:text-[var(--vintly-ink)]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--vintly-ink-muted)]" />
                  <input
                    type="text"
                    value={shopQuery}
                    onFocus={() => setShopListOpen(true)}
                    onChange={(e) => {
                      setShopQuery(e.target.value);
                      setShopListOpen(true);
                    }}
                    disabled={submitting}
                    placeholder="방문한 빈티지 매장 이름 또는 지역 검색"
                    className="w-full rounded-xl border border-[var(--vintly-border)] bg-[var(--vintly-surface)] py-2.5 pr-3.5 pl-9 text-xs text-[var(--vintly-ink)] placeholder:text-[var(--vintly-ink-muted)] transition outline-none focus:border-[var(--vintly-accent)] focus:bg-white"
                  />
                  {shopListOpen && filteredShops.length > 0 ? (
                    <ul className="mt-1.5 max-h-40 overflow-y-auto rounded-xl border border-[var(--vintly-border)] bg-white py-1 shadow-sm">
                      {filteredShops.map((shop) => (
                        <li key={shop.vintageId}>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedShop(shop);
                              setShopQuery("");
                              setShopListOpen(false);
                            }}
                            className="flex w-full cursor-pointer items-center justify-between gap-2 px-3 py-2 text-left text-xs transition hover:bg-[var(--vintly-surface)]"
                          >
                            <span className="truncate font-bold text-[var(--vintly-ink)]">
                              {shop.name}
                            </span>
                            <span className="shrink-0 text-[11px] text-[var(--vintly-ink-muted)]">
                              {shop.state} {shop.district}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              )}
            </div>

            {/* 장르 태그 (선택, 최대 3개) */}
            {genres.length > 0 ? (
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-xs font-bold text-[var(--vintly-ink-secondary)]">
                    스타일 장르{" "}
                    <span className="font-medium text-[var(--vintly-ink-muted)]">
                      (선택 · 최대 {MAX_FEED_GENRE_COUNT}개)
                    </span>
                  </span>
                  <span className="text-xs font-extrabold tabular-nums text-[var(--vintly-accent)]">
                    {selectedGenreIds.size} / {MAX_FEED_GENRE_COUNT}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {genres.map((genre) => {
                    const active = selectedGenreIds.has(genre.genreId);
                    const disabledByLimit =
                      !active && selectedGenreIds.size >= MAX_FEED_GENRE_COUNT;
                    return (
                      <button
                        key={genre.genreId}
                        type="button"
                        onClick={() => toggleGenre(genre.genreId)}
                        disabled={submitting || disabledByLimit}
                        aria-pressed={active}
                        className={`cursor-pointer rounded-full border px-3 py-1 text-xs font-bold transition active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 ${
                          active
                            ? "border-[var(--vintly-accent)] bg-[var(--vintly-accent)] text-white"
                            : "border-[var(--vintly-border)] bg-[var(--vintly-surface)] text-[var(--vintly-ink-secondary)] hover:bg-[var(--vintly-surface-muted)]"
                        }`}
                      >
                        {genre.name}
                      </button>
                    );
                  })}
                </div>
                {fieldErrors.genreIds ? (
                  <p className="mt-1 text-xs font-medium text-[var(--vintly-danger)]">
                    {fieldErrors.genreIds}
                  </p>
                ) : null}
              </div>
            ) : null}

            {submitError ? (
              <p
                role="alert"
                className="rounded-xl bg-[#FDF3F2] px-3.5 py-2.5 text-xs font-medium text-[var(--vintly-danger)]"
              >
                {submitError}
              </p>
            ) : null}
          </div>

          <div className="mt-5 flex gap-2 pt-1">
            <button
              type="button"
              onClick={handleClose}
              disabled={submitting}
              className="flex-1 rounded-xl border border-[var(--vintly-border)] py-3 text-sm font-bold text-[var(--vintly-ink-secondary)]"
            >
              취소
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 rounded-xl bg-[var(--vintly-dark-tag)] py-3 text-sm font-bold text-white transition hover:opacity-90 disabled:opacity-45"
            >
              {submitting ? "올리는 중..." : "피드 올리기"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
