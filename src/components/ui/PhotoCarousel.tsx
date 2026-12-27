"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { HangerEmptyState } from "./VintlyPrimitives";

interface PhotoCarouselProps {
  images: string[];
  altPrefix?: string;
  emptyMessage?: string;
  className?: string;
}

/**
 * 시안4 사진 캐러셀: 반투명 좌우 화살표 + 우하단 `1 / N` 카운터.
 * 하단 겹침 없이 이미지 원본 영역을 그대로 보존합니다.
 */
export function PhotoCarousel({
  images,
  altPrefix = "이미지",
  emptyMessage = "등록된 사진이 없습니다.",
  className = "h-[320px] sm:h-[400px]",
}: PhotoCarouselProps) {
  const [index, setIndex] = useState(0);

  if (images.length === 0) {
    return (
      <div
        className={`flex w-full items-center justify-center bg-[var(--vintly-surface)] ${className}`}
      >
        <HangerEmptyState message={emptyMessage} className="py-0" />
      </div>
    );
  }

  const safeIndex = Math.min(index, images.length - 1);
  const canPrev = images.length > 1 && safeIndex > 0;
  const canNext = images.length > 1 && safeIndex < images.length - 1;

  return (
    <div
      className={`relative w-full overflow-hidden bg-[var(--vintly-surface)] ${className}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={images[safeIndex]}
        alt={`${altPrefix} ${safeIndex + 1}`}
        className="h-full w-full object-cover"
      />

      {canPrev ? (
        <button
          type="button"
          aria-label="이전 사진"
          onClick={() => setIndex((prev) => Math.max(0, prev - 1))}
          className="absolute left-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/30 text-white/90 transition hover:bg-black/45"
        >
          <ChevronLeft className="h-6 w-6" />
        </button>
      ) : null}

      {canNext ? (
        <button
          type="button"
          aria-label="다음 사진"
          onClick={() =>
            setIndex((prev) => Math.min(images.length - 1, prev + 1))
          }
          className="absolute right-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/30 text-white/90 transition hover:bg-black/45"
        >
          <ChevronRight className="h-6 w-6" />
        </button>
      ) : null}

      <div className="absolute bottom-3.5 right-4 rounded-full bg-black/60 px-3 py-1 text-xs font-bold tabular-nums text-white">
        {safeIndex + 1} / {images.length}
      </div>
    </div>
  );
}
