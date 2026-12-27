"use client";

import { useState, type FormEvent } from "react";
import { X } from "lucide-react";
import { apiClient } from "@/lib/auth/authStore";
import {
  createReport,
  REPORT_REASON_OPTIONS,
  type ReportReason,
  type ReportTargetType,
} from "@/lib/moderation/moderationService";

interface ReportModalProps {
  open: boolean;
  targetType: ReportTargetType;
  targetId: number;
  title?: string;
  onClose: () => void;
  onSuccess: (message: string) => void;
  onAuthExpired?: () => void;
}

export function ReportModal({
  open,
  targetType,
  targetId,
  title = "신고하기",
  onClose,
  onSuccess,
  onAuthExpired,
}: ReportModalProps) {
  const [reason, setReason] = useState<ReportReason>("ABUSE");
  const [detail, setDetail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const result = await createReport(apiClient, {
        targetType,
        targetId,
        reason,
        detail,
      });
      if (result.ok) {
        setDetail("");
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
      aria-labelledby="report-modal-title"
    >
      <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between">
          <h2
            id="report-modal-title"
            className="text-lg font-extrabold text-[var(--vintly-ink)]"
          >
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="rounded-full p-1.5 text-[var(--vintly-ink-muted)] transition hover:bg-[var(--vintly-surface)] hover:text-[var(--vintly-ink)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <fieldset>
            <legend className="mb-2 text-xs font-bold text-[var(--vintly-ink-secondary)]">
              신고 사유
            </legend>
            <div className="flex flex-wrap gap-2">
              {REPORT_REASON_OPTIONS.map((opt) => {
                const active = reason === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setReason(opt.value)}
                    className={`rounded-full px-3.5 py-2 text-xs font-bold transition ${
                      active
                        ? "bg-[var(--vintly-dark-tag)] text-white"
                        : "bg-[var(--vintly-surface)] text-[var(--vintly-ink-secondary)] hover:bg-[var(--vintly-surface-muted)]"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div>
            <label
              htmlFor="report-detail"
              className="mb-1.5 block text-xs font-bold text-[var(--vintly-ink-secondary)]"
            >
              상세 사유 (선택, 최대 500자)
            </label>
            <textarea
              id="report-detail"
              rows={3}
              maxLength={500}
              value={detail}
              onChange={(e) => setDetail(e.target.value)}
              placeholder="신고 내용을 간단히 적어주세요."
              className="w-full resize-none rounded-2xl border border-[var(--vintly-border)] bg-[var(--vintly-surface)] px-3.5 py-2.5 text-sm text-[var(--vintly-ink)] placeholder:text-[var(--vintly-ink-muted)] outline-none focus:border-[var(--vintly-accent)] focus:bg-white"
            />
            <p className="mt-1 text-right text-[11px] text-[var(--vintly-ink-muted)]">
              {detail.length} / 500
            </p>
          </div>

          {error ? (
            <p className="rounded-xl bg-[#FDF3F2] px-3 py-2 text-xs font-medium text-[var(--vintly-danger)]">
              {error}
            </p>
          ) : null}

          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="flex-1 rounded-xl border border-[var(--vintly-border)] py-2.5 text-sm font-bold text-[var(--vintly-ink-secondary)] transition hover:bg-[var(--vintly-surface)]"
            >
              취소
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 rounded-xl bg-[var(--vintly-danger)] py-2.5 text-sm font-bold text-white transition hover:opacity-90 disabled:opacity-50"
            >
              {submitting ? "접수 중..." : "신고 접수"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
