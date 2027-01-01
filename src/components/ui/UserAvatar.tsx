"use client";

import { useState } from "react";

interface UserAvatarProps {
  nickname: string;
  profileImgPath?: string | null;
  sizeClass?: string;
  textClass?: string;
  tone?: "accent" | "inverted";
}

export function UserAvatar({
  nickname,
  profileImgPath,
  sizeClass = "h-8 w-8",
  textClass = "text-xs",
  tone = "accent",
}: UserAvatarProps) {
  const normalizedSrc = profileImgPath?.trim() || null;
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const showImage = Boolean(normalizedSrc && failedSrc !== normalizedSrc);
  const initial = (nickname || "?").slice(0, 1).toUpperCase();

  const fallbackToneClass =
    tone === "inverted"
      ? "bg-white text-[var(--vintly-dark-tag)] font-black"
      : "bg-[var(--vintly-accent-tint)] text-[var(--vintly-accent)] font-extrabold";

  if (showImage && normalizedSrc) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={normalizedSrc}
        alt={`${nickname || "회원"} 프로필 사진`}
        onError={() => setFailedSrc(normalizedSrc)}
        className={`${sizeClass} shrink-0 rounded-full object-cover ring-1 ring-black/5`}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className={`${sizeClass} ${textClass} ${fallbackToneClass} flex shrink-0 items-center justify-center rounded-full`}
    >
      {initial}
    </span>
  );
}
