"use client";

import { useState } from "react";
import { apiClient } from "@/lib/auth/authStore";
import { blockMember } from "@/lib/moderation/moderationService";

interface BlockConfirmModalProps {
  open: boolean;
  memberId: number;
  nickname: string;
  onClose: () => void;
  onSuccess: (message: string) => void;
  onAuthExpired?: () => void;
}

export function BlockConfirmModal({
  open,
  memberId,
  nickname,
  onClose,
  onSuccess,
  onAuthExpired,
}: BlockConfirmModalProps) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  async function handleConfirm() {
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const result = await blockMember(apiClient, memberId);
      if (result.ok) {
        onSuccess(result.message);
        onClose();
        return;
      }
      if (result.authExpired) {
        onAuthExpired?.();
        return;
      }
      setError(result.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 px-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="block-modal-title"
    >
      <div className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-xl">
        <h2
          id="block-modal-title"
          className="text-lg font-extrabold text-[var(--vintly-ink)]"
        >
          사용자 차단
        </h2>
        <p className="mt-2.5 text-sm leading-relaxed text-[var(--vintly-ink-secondary)]">
          <strong className="font-bold text-[var(--vintly-ink)]">
            {nickname}
          </strong>
          님을 차단할까요?
          <br />
          차단한 사용자의 게시글과 댓글이 보이지 않습니다.
        </p>

        {error ? (
          <p className="mt-3 rounded-xl bg-[#FDF3F2] px-3 py-2 text-xs font-medium text-[var(--vintly-danger)]">
            {error}
          </p>
        ) : null}

        <div className="mt-5 flex gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="flex-1 rounded-xl border border-[var(--vintly-border)] py-2.5 text-sm font-bold text-[var(--vintly-ink-secondary)] transition hover:bg-[var(--vintly-surface)]"
          >
            취소
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={submitting}
            className="flex-1 rounded-xl bg-[var(--vintly-danger)] py-2.5 text-sm font-bold text-white transition hover:opacity-90 disabled:opacity-50"
          >
            {submitting ? "차단 중..." : "차단하기"}
          </button>
        </div>
      </div>
    </div>
  );
}
