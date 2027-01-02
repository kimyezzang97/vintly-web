import {
  extractErrorMessage,
  isAuthExpired,
  type createApiClient,
} from "@/lib/api/client";

type ApiClient = ReturnType<typeof createApiClient>;

export type ReportTargetType =
  | "BOARD"
  | "BOARD_COMMENT"
  | "VINTAGE_COMMENT"
  | "FEED"
  | "FEED_COMMENT";

export type ReportReason = "OBSCENE" | "ABUSE" | "SPAM" | "FLOOD" | "ETC";

export type ReportStatus = "PENDING" | "ACCEPTED" | "REJECTED";

export interface MyReportItem {
  reportId: number;
  targetType: ReportTargetType;
  targetId: number;
  reason: ReportReason;
  detail: string | null;
  status: ReportStatus;
  createdAt: string;
}

export interface BlockedMemberItem {
  memberId: number;
  nickname: string;
  createdAt: string;
}

export const REPORT_REASON_OPTIONS: Array<{
  value: ReportReason;
  label: string;
}> = [
  { value: "OBSCENE", label: "음란물" },
  { value: "ABUSE", label: "욕설·비방" },
  { value: "SPAM", label: "광고·스팸" },
  { value: "FLOOD", label: "도배" },
  { value: "ETC", label: "기타" },
];

export const REPORT_REASON_LABELS: Record<ReportReason, string> = {
  OBSCENE: "음란물",
  ABUSE: "욕설·비방",
  SPAM: "광고·스팸",
  FLOOD: "도배",
  ETC: "기타",
};

export const REPORT_TARGET_LABELS: Record<ReportTargetType, string> = {
  BOARD: "게시글",
  BOARD_COMMENT: "게시판 댓글",
  VINTAGE_COMMENT: "매장 댓글",
  FEED: "피드",
  FEED_COMMENT: "피드 댓글",
};

export const REPORT_STATUS_LABELS: Record<ReportStatus, string> = {
  PENDING: "접수",
  ACCEPTED: "처리 완료",
  REJECTED: "기각",
};

export type ModerationActionResult =
  | { ok: true; message: string }
  | { ok: false; message: string; authExpired?: boolean };

export type ModerationListResult<T> =
  | { ok: true; data: T[] }
  | { ok: false; message: string; authExpired?: boolean };

export async function createReport(
  client: ApiClient,
  payload: {
    targetType: ReportTargetType;
    targetId: number;
    reason: ReportReason;
    detail?: string;
  },
): Promise<ModerationActionResult> {
  try {
    const trimmedDetail = payload.detail?.trim();
    const res = await client.post("/api/v1/reports", {
      targetType: payload.targetType,
      targetId: payload.targetId,
      reason: payload.reason,
      detail: trimmedDetail ? trimmedDetail : null,
    });
    if (res.ok) {
      return {
        ok: true,
        message: res.envelope?.msg?.trim() || "신고가 접수되었습니다.",
      };
    }
    return {
      ok: false,
      message: extractErrorMessage(res, "신고 접수에 실패했습니다."),
      authExpired: isAuthExpired(res),
    };
  } catch {
    return {
      ok: false,
      message: "네트워크 오류로 신고 접수에 실패했습니다.",
    };
  }
}

export async function fetchMyReports(
  client: ApiClient,
): Promise<ModerationListResult<MyReportItem>> {
  try {
    const res = await client.get<MyReportItem[]>("/api/v1/reports/me");
    if (res.ok && Array.isArray(res.envelope?.data)) {
      return { ok: true, data: res.envelope.data };
    }
    return {
      ok: false,
      message: extractErrorMessage(res, "신고 내역을 불러오지 못했습니다."),
      authExpired: isAuthExpired(res),
    };
  } catch {
    return {
      ok: false,
      message: "네트워크 오류로 신고 내역을 불러오지 못했습니다.",
    };
  }
}

export async function blockMember(
  client: ApiClient,
  memberId: number,
): Promise<ModerationActionResult> {
  try {
    const res = await client.post("/api/v1/blocks", { memberId });
    if (res.ok) {
      return {
        ok: true,
        message: res.envelope?.msg?.trim() || "차단했습니다.",
      };
    }
    return {
      ok: false,
      message: extractErrorMessage(res, "차단 처리에 실패했습니다."),
      authExpired: isAuthExpired(res),
    };
  } catch {
    return {
      ok: false,
      message: "네트워크 오류로 차단 처리에 실패했습니다.",
    };
  }
}

export async function unblockMember(
  client: ApiClient,
  memberId: number,
): Promise<ModerationActionResult> {
  try {
    const res = await client.delete(`/api/v1/blocks/${memberId}`);
    if (res.ok) {
      return {
        ok: true,
        message: res.envelope?.msg?.trim() || "차단을 해제했습니다.",
      };
    }
    return {
      ok: false,
      message: extractErrorMessage(res, "차단 해제에 실패했습니다."),
      authExpired: isAuthExpired(res),
    };
  } catch {
    return {
      ok: false,
      message: "네트워크 오류로 차단 해제에 실패했습니다.",
    };
  }
}

export async function fetchMyBlocks(
  client: ApiClient,
): Promise<ModerationListResult<BlockedMemberItem>> {
  try {
    const res = await client.get<BlockedMemberItem[]>("/api/v1/blocks");
    if (res.ok && Array.isArray(res.envelope?.data)) {
      return { ok: true, data: res.envelope.data };
    }
    return {
      ok: false,
      message: extractErrorMessage(res, "차단 목록을 불러오지 못했습니다."),
      authExpired: isAuthExpired(res),
    };
  } catch {
    return {
      ok: false,
      message: "네트워크 오류로 차단 목록을 불러오지 못했습니다.",
    };
  }
}
