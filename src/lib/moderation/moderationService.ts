import {
  extractErrorMessage,
  isAuthExpired,
  type createApiClient,
} from "@/lib/api/client";

type ApiClient = ReturnType<typeof createApiClient>;

export type ReportTargetType = "BOARD" | "BOARD_COMMENT" | "VINTAGE_COMMENT";

export type ReportReason = "OBSCENE" | "ABUSE" | "SPAM" | "FLOOD" | "ETC";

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

export type ModerationActionResult =
  | { ok: true; message: string }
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
