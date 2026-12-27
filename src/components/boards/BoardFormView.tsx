"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ImagePlus, X } from "lucide-react";
import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type FormEvent,
} from "react";
import { apiClient } from "@/lib/auth/authStore";
import { createBoard, updateBoard } from "@/lib/board/boardService";
import type { BoardImage } from "@/lib/board/types";
import {
  MAX_BOARD_TITLE_LENGTH,
  MAX_IMAGE_COUNT,
  validateImageFile,
} from "@/lib/validation/validators";

interface NewFilePreview {
  id: string;
  file: File;
  previewUrl: string;
}

interface BoardFormViewProps {
  mode: "create" | "edit";
  boardId?: number;
  initialTitle?: string;
  initialContent?: string;
  initialImages?: BoardImage[];
}

export function BoardFormView({
  mode,
  boardId,
  initialTitle = "",
  initialContent = "",
  initialImages = [],
}: BoardFormViewProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const previewUrlsRef = useRef<Set<string>>(new Set());

  const [title, setTitle] = useState(initialTitle);
  const [content, setContent] = useState(initialContent);
  const [existingImages, setExistingImages] = useState<BoardImage[]>(initialImages);
  const [newImages, setNewImages] = useState<NewFilePreview[]>([]);
  const [dragging, setDragging] = useState(false);

  const [titleError, setTitleError] = useState<string | null>(null);
  const [contentError, setContentError] = useState<string | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const urls = previewUrlsRef.current;
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
      urls.clear();
    };
  }, []);

  const totalImageCount = existingImages.length + newImages.length;
  const remainingSlots = Math.max(0, MAX_IMAGE_COUNT - totalImageCount);

  function appendFiles(fileList: FileList | File[]) {
    const files = Array.from(fileList);
    if (files.length === 0) return;

    setImageError(null);
    let slots = MAX_IMAGE_COUNT - (existingImages.length + newImages.length);
    if (slots <= 0) {
      setImageError(`이미지는 최대 ${MAX_IMAGE_COUNT}장까지 업로드할 수 있습니다.`);
      return;
    }

    const accepted: NewFilePreview[] = [];
    const errors: string[] = [];

    for (const file of files) {
      if (slots <= 0) {
        errors.push(`최대 ${MAX_IMAGE_COUNT}장까지만 선택되었습니다.`);
        break;
      }
      const err = validateImageFile(file);
      if (err) {
        errors.push(`${file.name}: ${err}`);
        continue;
      }
      const previewUrl = URL.createObjectURL(file);
      previewUrlsRef.current.add(previewUrl);
      accepted.push({
        id: `${file.name}-${file.size}-${Date.now()}-${Math.random()}`,
        file,
        previewUrl,
      });
      slots -= 1;
    }

    if (accepted.length > 0) {
      setNewImages((prev) => [...prev, ...accepted]);
    }
    if (errors.length > 0) {
      setImageError(errors[0]);
    }
  }

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    if (e.target.files) {
      appendFiles(e.target.files);
    }
    e.target.value = "";
  }

  function handleDragOver(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    if (!dragging) setDragging(true);
  }

  function handleDragLeave(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragging(false);
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragging(false);
    if (e.dataTransfer.files) {
      appendFiles(e.dataTransfer.files);
    }
  }

  function removeExistingImage(boardImgId: number) {
    setExistingImages((prev) =>
      prev.filter((img) => img.boardImgId !== boardImgId),
    );
    setImageError(null);
  }

  function removeNewImage(id: string) {
    setNewImages((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target) {
        URL.revokeObjectURL(target.previewUrl);
        previewUrlsRef.current.delete(target.previewUrl);
      }
      return prev.filter((item) => item.id !== id);
    });
    setImageError(null);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;

    const trimmedTitle = title.trim();
    const trimmedContent = content.trim();

    const nextTitleErr = !trimmedTitle
      ? "제목을 입력해 주세요."
      : trimmedTitle.length > MAX_BOARD_TITLE_LENGTH
        ? `제목은 ${MAX_BOARD_TITLE_LENGTH}자 이하로 입력해 주세요.`
        : null;
    const nextContentErr = !trimmedContent ? "내용을 입력해 주세요." : null;

    setTitleError(nextTitleErr);
    setContentError(nextContentErr);
    setSubmitError(null);

    if (nextTitleErr || nextContentErr) return;

    setSubmitting(true);
    try {
      if (mode === "edit" && boardId) {
        const res = await updateBoard(apiClient, boardId, {
          title: trimmedTitle,
          content: trimmedContent,
          remainImgIdList: existingImages.map((img) => img.boardImgId),
          newImages: newImages.map((item) => item.file),
        });
        if (res.ok) {
          router.replace(`/boards/${boardId}`);
          return;
        }
        if (res.authExpired) {
          router.replace(
            `/auth/login?next=${encodeURIComponent(`/boards/${boardId}/edit`)}`,
          );
          return;
        }
        setSubmitError(res.message);
      } else {
        const res = await createBoard(apiClient, {
          title: trimmedTitle,
          content: trimmedContent,
          images: newImages.map((item) => item.file),
        });
        if (res.ok) {
          router.replace("/boards");
          return;
        }
        if (res.authExpired) {
          router.replace("/auth/login?next=%2Fboards%2Fnew");
          return;
        }
        setSubmitError(res.message);
      }
    } finally {
      setSubmitting(false);
    }
  }

  const backHref = mode === "edit" && boardId ? `/boards/${boardId}` : "/boards";

  return (
    <div className="min-h-screen bg-[var(--vintly-bg)] pb-14">
      <div className="sticky top-0 z-20 border-b border-[var(--vintly-border)]/70 bg-white/95 backdrop-blur lg:top-16">
        <div className="mx-auto flex h-13 max-w-3xl items-center justify-between px-4">
          <Link
            href={backHref}
            className="inline-flex items-center gap-1.5 rounded-full py-1.5 pr-3 pl-1 text-sm font-bold text-[var(--vintly-ink)] transition hover:bg-[var(--vintly-surface)]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>{mode === "edit" ? "게시글 수정" : "글쓰기"}</span>
          </Link>

          <button
            type="submit"
            form="board-editor-form"
            disabled={submitting}
            className="rounded-full bg-[var(--vintly-dark-tag)] px-5 py-2 text-xs font-extrabold text-white transition hover:opacity-90 disabled:opacity-45"
          >
            {submitting
              ? mode === "edit"
                ? "수정 중..."
                : "등록 중..."
              : mode === "edit"
                ? "수정 완료"
                : "등록"}
          </button>
        </div>
      </div>

      <form
        id="board-editor-form"
        onSubmit={handleSubmit}
        noValidate
        className="mx-auto max-w-3xl space-y-5 px-5 pt-6 lg:px-1"
      >
        {/* 제목 */}
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label
              htmlFor="board-title"
              className="text-xs font-bold text-[var(--vintly-ink-secondary)]"
            >
              제목
            </label>
            <span className="text-[11px] tabular-nums text-[var(--vintly-ink-muted)]">
              {title.length} / {MAX_BOARD_TITLE_LENGTH}
            </span>
          </div>
          <input
            id="board-title"
            type="text"
            maxLength={MAX_BOARD_TITLE_LENGTH}
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (titleError) setTitleError(null);
            }}
            disabled={submitting}
            placeholder="제목을 입력해 주세요 (최대 100자)"
            className="w-full rounded-2xl border border-[var(--vintly-border)] bg-white px-4 py-3 text-base font-bold text-[var(--vintly-ink)] placeholder:font-normal placeholder:text-[var(--vintly-ink-muted)] transition outline-none focus:border-[var(--vintly-accent)] focus:ring-2 focus:ring-[var(--vintly-accent)]/15"
          />
          {titleError ? (
            <p className="mt-1 text-xs font-medium text-[var(--vintly-danger)]">
              {titleError}
            </p>
          ) : null}
        </div>

        {/* 본문 */}
        <div>
          <label
            htmlFor="board-content"
            className="mb-1.5 block text-xs font-bold text-[var(--vintly-ink-secondary)]"
          >
            내용
          </label>
          <textarea
            id="board-content"
            rows={10}
            value={content}
            onChange={(e) => {
              setContent(e.target.value);
              if (contentError) setContentError(null);
            }}
            disabled={submitting}
            placeholder="다녀온 빈티지 샵 후기, 코디, 아이템 이야기를 자유롭게 공유해 주세요."
            className="w-full resize-y rounded-2xl border border-[var(--vintly-border)] bg-white px-4 py-3.5 text-sm leading-relaxed text-[var(--vintly-ink)] placeholder:text-[var(--vintly-ink-muted)] transition outline-none focus:border-[var(--vintly-accent)] focus:ring-2 focus:ring-[var(--vintly-accent)]/15"
          />
          {contentError ? (
            <p className="mt-1 text-xs font-medium text-[var(--vintly-danger)]">
              {contentError}
            </p>
          ) : null}
        </div>

        {/* 이미지 업로드 (드래그&드롭 + 다중 선택 + 미리보기) */}
        <div>
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-bold text-[var(--vintly-ink-secondary)]">
              사진 첨부 (선택)
            </span>
            <span className="text-xs font-bold tabular-nums text-[var(--vintly-accent)]">
              {totalImageCount} / {MAX_IMAGE_COUNT}
            </span>
          </div>

          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={`rounded-2xl border-2 border-dashed p-5 text-center transition ${
              dragging
                ? "border-[var(--vintly-accent)] bg-[var(--vintly-accent-tint)]/55"
                : "border-[var(--vintly-border)] bg-[var(--vintly-surface)]"
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".jpg,.jpeg,.png,.webp,.gif,image/jpeg,image/png,image/webp,image/gif"
              multiple
              onChange={handleFileChange}
              disabled={submitting || remainingSlots === 0}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={submitting || remainingSlots === 0}
              className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-extrabold text-[var(--vintly-ink)] shadow-xs transition hover:bg-[var(--vintly-accent-tint)] disabled:opacity-45"
            >
              <ImagePlus className="h-4 w-4 text-[var(--vintly-accent)]" />
              <span>
                {remainingSlots === 0
                  ? "최대 10장까지 첨부되었습니다"
                  : "사진 선택 또는 여기로 드래그"}
              </span>
            </button>
            <p className="mt-2 text-[11px] text-[var(--vintly-ink-muted)]">
              jpg, jpeg, png, webp, gif · 최대 {MAX_IMAGE_COUNT}장 · 장당 10MB 이하
            </p>
          </div>

          {imageError ? (
            <p className="mt-1.5 text-xs font-medium text-[var(--vintly-danger)]">
              {imageError}
            </p>
          ) : null}

          {totalImageCount > 0 ? (
            <div className="mt-3 grid grid-cols-3 gap-2.5 sm:grid-cols-5">
              {existingImages.map((img, idx) => (
                <div
                  key={`existing-${img.boardImgId}`}
                  className="group relative aspect-square overflow-hidden rounded-2xl border border-[var(--vintly-border)] bg-[var(--vintly-surface)]"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={img.imgPath}
                    alt={`기존 첨부 이미지 ${idx + 1}`}
                    className="h-full w-full object-cover"
                  />
                  {idx === 0 ? (
                    <span className="absolute bottom-1.5 left-1.5 rounded-full bg-[var(--vintly-dark-tag)]/85 px-2 py-0.5 text-[10px] font-bold text-white">
                      대표
                    </span>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => removeExistingImage(img.boardImgId)}
                    aria-label="기존 이미지 삭제"
                    className="absolute top-1.5 right-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-black/65 text-white transition hover:bg-black/85"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}

              {newImages.map((item, idx) => (
                <div
                  key={item.id}
                  className="group relative aspect-square overflow-hidden rounded-2xl border border-[var(--vintly-accent)]/40 bg-[var(--vintly-surface)]"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.previewUrl}
                    alt={`새 첨부 이미지 ${idx + 1}`}
                    className="h-full w-full object-cover"
                  />
                  {existingImages.length === 0 && idx === 0 ? (
                    <span className="absolute bottom-1.5 left-1.5 rounded-full bg-[var(--vintly-dark-tag)]/85 px-2 py-0.5 text-[10px] font-bold text-white">
                      대표
                    </span>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => removeNewImage(item.id)}
                    aria-label="새 이미지 삭제"
                    className="absolute top-1.5 right-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-black/65 text-white transition hover:bg-black/85"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          ) : null}
        </div>

        {submitError ? (
          <div
            role="alert"
            className="rounded-2xl border border-[var(--vintly-danger)]/25 bg-[#FDF3F2] px-4 py-3 text-xs font-medium text-[var(--vintly-danger)]"
          >
            {submitError}
          </div>
        ) : null}
      </form>
    </div>
  );
}
