"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  ImagePlus,
  MessageSquarePlus,
  Reply,
  X,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import { HangerEmptyState } from "@/components/ui/VintlyPrimitives";
import { apiClient } from "@/lib/auth/authStore";
import { formatKoreanDateTime } from "@/lib/format/date";
import {
  createInquiry,
  fetchMyInquiries,
  INQUIRY_CATEGORY_LABELS,
  INQUIRY_CATEGORY_OPTIONS,
  INQUIRY_STATUS_LABELS,
  MAX_INQUIRY_CONTENT_LENGTH,
  MAX_INQUIRY_IMAGE_COUNT,
  MAX_INQUIRY_TITLE_LENGTH,
  validateInquiryPayload,
  type InquiryCategory,
  type InquiryFormErrors,
  type InquiryStatus,
  type MyInquiryItem,
} from "@/lib/inquiry/inquiryService";
import { validateImageFile } from "@/lib/validation/validators";

interface ImagePreviewItem {
  id: string;
  file: File;
  previewUrl: string;
}

function statusBadgeClass(status: InquiryStatus): string {
  if (status === "ANSWERED") {
    return "bg-[var(--vintly-dark-tag)] text-white";
  }
  if (status === "IN_PROGRESS") {
    return "bg-[#E8F1FD] text-[#1D5FBF]";
  }
  return "bg-[var(--vintly-accent-tint)] text-[var(--vintly-accent)]";
}

export function MyInquiriesView() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const previewUrlsRef = useRef<Set<string>>(new Set());

  const [items, setItems] = useState<MyInquiryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<number | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [category, setCategory] = useState<InquiryCategory>("FEATURE_REQUEST");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [images, setImages] = useState<ImagePreviewItem[]>([]);
  const [fieldErrors, setFieldErrors] = useState<InquiryFormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 2800);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    const urls = previewUrlsRef.current;
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
      urls.clear();
    };
  }, []);

  const loadInquiries = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchMyInquiries(apiClient);
      if (res.ok) {
        setItems(res.data);
        if (res.data.length === 0) {
          setFormOpen(true);
        } else {
          setExpandedId((prev) => prev ?? res.data[0].inquiryId);
        }
      } else if (res.authExpired) {
        router.replace("/auth/login?next=%2Fmypage%2Finquiries");
      } else {
        setError(res.message);
      }
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    void loadInquiries();
  }, [loadInquiries]);

  function revokePreviewUrl(url: string) {
    URL.revokeObjectURL(url);
    previewUrlsRef.current.delete(url);
  }

  function resetForm() {
    images.forEach((item) => revokePreviewUrl(item.previewUrl));
    setCategory("FEATURE_REQUEST");
    setTitle("");
    setContent("");
    setImages([]);
    setFieldErrors({});
    setSubmitError(null);
  }

  function handleImagesChange(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (files.length === 0) return;

    let remaining = MAX_INQUIRY_IMAGE_COUNT - images.length;
    if (remaining <= 0) {
      setFieldErrors((prev) => ({
        ...prev,
        images: `첨부 이미지는 최대 ${MAX_INQUIRY_IMAGE_COUNT}장까지 첨부할 수 있습니다.`,
      }));
      return;
    }

    const accepted: ImagePreviewItem[] = [];
    let firstError: string | undefined;

    for (const file of files) {
      if (remaining <= 0) {
        firstError ??= `최대 ${MAX_INQUIRY_IMAGE_COUNT}장까지만 선택되었습니다.`;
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

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;

    const payload = {
      category,
      title,
      content,
      images: images.map((item) => item.file),
    };
    const errors = validateInquiryPayload(payload);
    setFieldErrors(errors);
    setSubmitError(null);
    if (Object.keys(errors).length > 0) return;

    setSubmitting(true);
    try {
      const res = await createInquiry(apiClient, payload);
      if (res.ok) {
        resetForm();
        setFormOpen(false);
        setExpandedId(res.data.inquiryId);
        setToast(res.message || "문의가 정상적으로 접수되었습니다.");
        await loadInquiries();
        return;
      }
      if (res.authExpired) {
        router.replace("/auth/login?next=%2Fmypage%2Finquiries");
        return;
      }
      setSubmitError(res.message);
    } finally {
      setSubmitting(false);
    }
  }

  const remainingSlots = Math.max(0, MAX_INQUIRY_IMAGE_COUNT - images.length);

  return (
    <div className="min-h-screen bg-[var(--vintly-bg)] pb-14">
      {/* 상단 고정 바 */}
      <div className="sticky top-0 z-20 border-b border-[var(--vintly-border)]/70 bg-white/95 backdrop-blur lg:top-16">
        <div className="mx-auto flex h-13 max-w-2xl items-center justify-between px-4">
          <Link
            href="/mypage"
            className="inline-flex items-center gap-1.5 rounded-full py-1.5 pr-3 pl-1 text-sm font-bold text-[var(--vintly-ink)] transition hover:bg-[var(--vintly-surface)]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>요청 · 문의하기</span>
          </Link>

          <button
            type="button"
            onClick={() => setFormOpen((prev) => !prev)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[var(--vintly-dark-tag)] px-3.5 py-1.5 text-xs font-bold text-white transition hover:opacity-90 active:scale-95"
          >
            <MessageSquarePlus className="h-3.5 w-3.5" />
            <span>{formOpen ? "작성 닫기" : "새 문의 작성"}</span>
          </button>
        </div>
      </div>

      <div className="mx-auto max-w-2xl space-y-5 px-5 pt-5 lg:px-1">
        {/* 새 문의 작성 폼 */}
        {formOpen ? (
          <section className="rounded-[22px] border border-[var(--vintly-border)] bg-white p-5 shadow-xs">
            <h2 className="text-base font-extrabold text-[var(--vintly-ink)]">
              새 요청 · 문의 작성
            </h2>
            <p className="mt-1 text-xs text-[var(--vintly-ink-secondary)]">
              서비스 개선 아이디어, 매장 정보 수정 제보, 오류 신고 등 무엇이든 남겨주세요.
              답변은 아래 내 문의 내역에서 바로 확인하실 수 있습니다.
            </p>

            <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-4">
              {/* 문의 유형 */}
              <div>
                <span className="mb-1.5 block text-xs font-bold text-[var(--vintly-ink-secondary)]">
                  문의 유형 <span className="text-[var(--vintly-danger)]">*</span>
                </span>
                <div
                  role="radiogroup"
                  aria-label="문의 유형 선택"
                  className="flex flex-wrap gap-1.5"
                >
                  {INQUIRY_CATEGORY_OPTIONS.map((opt) => {
                    const active = category === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        disabled={submitting}
                        onClick={() => setCategory(opt.value)}
                        className={`cursor-pointer rounded-full border px-3 py-1.5 text-xs font-bold transition active:scale-95 ${
                          active
                            ? "border-[var(--vintly-accent)] bg-[var(--vintly-accent)] text-white"
                            : "border-[var(--vintly-border)] bg-[var(--vintly-surface)] text-[var(--vintly-ink-secondary)] hover:bg-[var(--vintly-surface-muted)]"
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
                {fieldErrors.category ? (
                  <p className="mt-1 text-xs font-medium text-[var(--vintly-danger)]">
                    {fieldErrors.category}
                  </p>
                ) : null}
              </div>

              {/* 제목 */}
              <div>
                <label
                  htmlFor="inquiry-title"
                  className="mb-1.5 block text-xs font-bold text-[var(--vintly-ink-secondary)]"
                >
                  제목 <span className="text-[var(--vintly-danger)]">*</span>
                </label>
                <input
                  id="inquiry-title"
                  type="text"
                  maxLength={MAX_INQUIRY_TITLE_LENGTH}
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    if (fieldErrors.title) {
                      setFieldErrors((prev) => ({ ...prev, title: undefined }));
                    }
                  }}
                  disabled={submitting}
                  placeholder="요청 또는 문의 제목을 입력해 주세요"
                  className="w-full rounded-xl border border-[var(--vintly-border)] bg-[var(--vintly-surface)] px-3.5 py-2.5 text-sm text-[var(--vintly-ink)] placeholder:text-[var(--vintly-ink-muted)] transition outline-none focus:border-[var(--vintly-accent)] focus:bg-white"
                />
                {fieldErrors.title ? (
                  <p className="mt-1 text-xs font-medium text-[var(--vintly-danger)]">
                    {fieldErrors.title}
                  </p>
                ) : null}
              </div>

              {/* 내용 */}
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label
                    htmlFor="inquiry-content"
                    className="text-xs font-bold text-[var(--vintly-ink-secondary)]"
                  >
                    내용 <span className="text-[var(--vintly-danger)]">*</span>
                  </label>
                  <span className="text-[11px] font-semibold tabular-nums text-[var(--vintly-ink-muted)]">
                    {content.length} / {MAX_INQUIRY_CONTENT_LENGTH}
                  </span>
                </div>
                <textarea
                  id="inquiry-content"
                  rows={5}
                  maxLength={MAX_INQUIRY_CONTENT_LENGTH}
                  value={content}
                  onChange={(e) => {
                    setContent(e.target.value);
                    if (fieldErrors.content) {
                      setFieldErrors((prev) => ({ ...prev, content: undefined }));
                    }
                  }}
                  disabled={submitting}
                  placeholder="자세한 내용을 남겨주시면 빠르게 확인 후 답변드리겠습니다."
                  className="w-full resize-y rounded-xl border border-[var(--vintly-border)] bg-[var(--vintly-surface)] px-3.5 py-2.5 text-sm leading-relaxed text-[var(--vintly-ink)] placeholder:text-[var(--vintly-ink-muted)] transition outline-none focus:border-[var(--vintly-accent)] focus:bg-white"
                />
                {fieldErrors.content ? (
                  <p className="mt-1 text-xs font-medium text-[var(--vintly-danger)]">
                    {fieldErrors.content}
                  </p>
                ) : null}
              </div>

              {/* 첨부 이미지 (선택, 최대 3장) */}
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-xs font-bold text-[var(--vintly-ink-secondary)]">
                    첨부 이미지{" "}
                    <span className="font-medium text-[var(--vintly-ink-muted)]">
                      (선택 · 최대 {MAX_INQUIRY_IMAGE_COUNT}장)
                    </span>
                  </span>
                  <span className="text-xs font-extrabold tabular-nums text-[var(--vintly-accent)]">
                    {images.length} / {MAX_INQUIRY_IMAGE_COUNT}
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
                  className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed border-[var(--vintly-border)] bg-[var(--vintly-surface)] px-4 py-2.5 text-xs font-bold text-[var(--vintly-ink-secondary)] transition hover:border-[var(--vintly-accent)] hover:bg-[var(--vintly-accent-tint)]/50 hover:text-[var(--vintly-ink)] disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <ImagePlus className="h-4 w-4 text-[var(--vintly-accent)]" />
                  <span>
                    {remainingSlots === 0
                      ? `최대 ${MAX_INQUIRY_IMAGE_COUNT}장까지 첨부되었습니다`
                      : `이미지 첨부하기 (${remainingSlots}장 더 가능)`}
                  </span>
                </button>
                <p className="mt-1 text-[11px] text-[var(--vintly-ink-muted)]">
                  오류 화면 캡처, 매장 변경 사진 등 · JPG/PNG/WebP/GIF · 장당 10MB 이하
                </p>

                {fieldErrors.images ? (
                  <p className="mt-1 text-xs font-medium text-[var(--vintly-danger)]">
                    {fieldErrors.images}
                  </p>
                ) : null}

                {images.length > 0 ? (
                  <div className="mt-2.5 grid grid-cols-3 gap-2">
                    {images.map((item, idx) => (
                      <div
                        key={item.id}
                        className="relative aspect-square overflow-hidden rounded-xl border border-[var(--vintly-border)] bg-[var(--vintly-surface)]"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={item.previewUrl}
                          alt={`첨부 이미지 ${idx + 1}`}
                          className="h-full w-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => removeImage(item.id)}
                          aria-label={`첨부 이미지 ${idx + 1} 삭제`}
                          disabled={submitting}
                          className="absolute top-1 right-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/65 text-white transition hover:bg-black/85"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>

              {submitError ? (
                <p
                  role="alert"
                  className="rounded-xl bg-[#FDF3F2] px-3.5 py-2.5 text-xs font-medium text-[var(--vintly-danger)]"
                >
                  {submitError}
                </p>
              ) : null}

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    resetForm();
                    setFormOpen(false);
                  }}
                  disabled={submitting}
                  className="rounded-xl border border-[var(--vintly-border)] px-4 py-2.5 text-xs font-bold text-[var(--vintly-ink-secondary)] transition hover:bg-[var(--vintly-surface)]"
                >
                  취소
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-xl bg-[var(--vintly-dark-tag)] px-5 py-2.5 text-xs font-bold text-white transition hover:opacity-90 disabled:opacity-45"
                >
                  {submitting ? "접수 중..." : "문의 접수하기"}
                </button>
              </div>
            </form>
          </section>
        ) : null}

        {/* 내 문의 내역 */}
        <section>
          <div className="mb-2.5 flex items-center justify-between px-1">
            <h2 className="text-xs font-extrabold tracking-wide text-[var(--vintly-ink-muted)]">
              내 문의 내역
            </h2>
            <span className="text-xs font-bold tabular-nums text-[var(--vintly-accent)]">
              {items.length}건
            </span>
          </div>

          {loading ? (
            <div className="space-y-3">
              {[0, 1, 2].map((idx) => (
                <div
                  key={idx}
                  className="h-24 animate-pulse rounded-[20px] bg-[var(--vintly-surface)]"
                />
              ))}
            </div>
          ) : error ? (
            <div className="rounded-[22px] bg-[var(--vintly-surface)] p-6 text-center">
              <p className="text-sm font-bold text-[var(--vintly-ink)]">{error}</p>
              <button
                type="button"
                onClick={() => void loadInquiries()}
                className="mt-3 rounded-full bg-[var(--vintly-dark-tag)] px-4 py-2 text-xs font-bold text-white"
              >
                다시 시도
              </button>
            </div>
          ) : items.length === 0 ? (
            <HangerEmptyState message="아직 남긴 요청 · 문의 내역이 없습니다." />
          ) : (
            <ul className="space-y-3">
              {items.map((item) => {
                const isExpanded = expandedId === item.inquiryId;
                return (
                  <li
                    key={item.inquiryId}
                    className="overflow-hidden rounded-[20px] bg-[var(--vintly-surface)]"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedId(isExpanded ? null : item.inquiryId)
                      }
                      aria-expanded={isExpanded}
                      className="flex w-full cursor-pointer items-start justify-between gap-3 p-4 text-left transition hover:bg-[var(--vintly-surface-muted)]/60"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${statusBadgeClass(
                              item.status,
                            )}`}
                          >
                            {INQUIRY_STATUS_LABELS[item.status] ?? item.status}
                          </span>
                          <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold text-[var(--vintly-ink-secondary)]">
                            {INQUIRY_CATEGORY_LABELS[item.category] ??
                              item.category}
                          </span>
                        </div>
                        <p className="mt-2 text-sm font-extrabold text-[var(--vintly-ink)]">
                          {item.title}
                        </p>
                        <p className="mt-1 text-[11px] text-[var(--vintly-ink-muted)]">
                          {formatKoreanDateTime(item.createdAt)}
                        </p>
                      </div>
                      <span className="mt-1 shrink-0 text-[var(--vintly-ink-muted)]">
                        {isExpanded ? (
                          <ChevronUp className="h-4 w-4" />
                        ) : (
                          <ChevronDown className="h-4 w-4" />
                        )}
                      </span>
                    </button>

                    {isExpanded ? (
                      <div className="border-t border-[var(--vintly-border)]/70 px-4 pt-3.5 pb-4">
                        <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-[var(--vintly-ink)]">
                          {item.content}
                        </p>

                        {item.images.length > 0 ? (
                          <div className="mt-3 grid grid-cols-3 gap-2">
                            {item.images.map((img, idx) => (
                              <a
                                key={img.inquiryImgId}
                                href={img.imgPath}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="block aspect-square overflow-hidden rounded-xl border border-[var(--vintly-border)] bg-white"
                              >
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={img.imgPath}
                                  alt={`첨부 이미지 ${idx + 1}`}
                                  loading="lazy"
                                  className="h-full w-full object-cover"
                                />
                              </a>
                            ))}
                          </div>
                        ) : null}

                        {item.adminReply ? (
                          <div className="mt-4 rounded-2xl border border-[var(--vintly-accent)]/25 bg-white p-3.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[var(--vintly-accent)]">
                                <Reply className="h-3.5 w-3.5" />
                                빈틀리 운영팀 답변
                              </span>
                              {item.answeredAt ? (
                                <span className="text-[11px] text-[var(--vintly-ink-muted)]">
                                  {formatKoreanDateTime(item.answeredAt)}
                                </span>
                              ) : null}
                            </div>
                            <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed text-[var(--vintly-ink)]">
                              {item.adminReply}
                            </p>
                          </div>
                        ) : (
                          <p className="mt-3.5 rounded-xl bg-white/80 px-3 py-2 text-xs font-medium text-[var(--vintly-ink-muted)]">
                            {item.status === "IN_PROGRESS"
                              ? "운영팀에서 내용을 확인하고 있습니다. 곧 답변드리겠습니다."
                              : "문의가 정상 접수되었습니다. 확인 후 답변드리겠습니다."}
                          </p>
                        )}
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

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
