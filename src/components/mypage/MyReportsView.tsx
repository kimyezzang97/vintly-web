"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { HangerEmptyState } from "@/components/ui/VintlyPrimitives";
import { apiClient } from "@/lib/auth/authStore";
import { formatKoreanDateTime } from "@/lib/format/date";
import {
  fetchMyReports,
  REPORT_REASON_LABELS,
  REPORT_STATUS_LABELS,
  REPORT_TARGET_LABELS,
  type MyReportItem,
  type ReportStatus,
} from "@/lib/moderation/moderationService";

function statusBadgeClass(status: ReportStatus): string {
  if (status === "ACCEPTED") {
    return "bg-[var(--vintly-dark-tag)] text-white";
  }
  if (status === "REJECTED") {
    return "bg-[var(--vintly-surface-muted)] text-[var(--vintly-ink-muted)]";
  }
  return "bg-[var(--vintly-accent-tint)] text-[var(--vintly-accent)]";
}

export function MyReportsView() {
  const router = useRouter();
  const [items, setItems] = useState<MyReportItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadReports = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchMyReports(apiClient);
      if (res.ok) {
        setItems(res.data);
      } else if (res.authExpired) {
        router.replace("/auth/login?next=%2Fmypage%2Freports");
      } else {
        setError(res.message);
      }
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  return (
    <div className="min-h-screen bg-[var(--vintly-bg)] pb-14">
      <div className="sticky top-0 z-20 border-b border-[var(--vintly-border)]/70 bg-white/95 backdrop-blur lg:top-16">
        <div className="mx-auto flex h-13 max-w-2xl items-center justify-between px-4">
          <Link
            href="/mypage"
            className="inline-flex items-center gap-1.5 rounded-full py-1.5 pr-3 pl-1 text-sm font-bold text-[var(--vintly-ink)] transition hover:bg-[var(--vintly-surface)]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>내 신고 내역</span>
          </Link>
          <span className="text-xs font-bold tabular-nums text-[var(--vintly-accent)]">
            {items.length}건
          </span>
        </div>
      </div>

      <div className="mx-auto max-w-2xl px-5 pt-5 lg:px-1">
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
              onClick={() => void loadReports()}
              className="mt-3 rounded-full bg-[var(--vintly-dark-tag)] px-4 py-2 text-xs font-bold text-white"
            >
              다시 시도
            </button>
          </div>
        ) : items.length === 0 ? (
          <HangerEmptyState message="접수한 신고 내역이 없습니다." />
        ) : (
          <ul className="space-y-3">
            {items.map((item) => (
              <li
                key={item.reportId}
                className="rounded-[20px] bg-[var(--vintly-surface)] p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-[var(--vintly-ink)]">
                      {REPORT_TARGET_LABELS[item.targetType] ?? item.targetType}
                    </span>
                    <span className="text-xs font-extrabold text-[var(--vintly-ink)]">
                      {REPORT_REASON_LABELS[item.reason] ?? item.reason}
                    </span>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${statusBadgeClass(
                      item.status,
                    )}`}
                  >
                    {REPORT_STATUS_LABELS[item.status] ?? item.status}
                  </span>
                </div>

                {item.detail ? (
                  <p className="mt-2.5 whitespace-pre-wrap text-xs leading-relaxed text-[var(--vintly-ink-secondary)]">
                    {item.detail}
                  </p>
                ) : null}

                <p className="mt-2.5 text-[11px] text-[var(--vintly-ink-muted)]">
                  {formatKoreanDateTime(item.createdAt)} · 대상 #{item.targetId}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
