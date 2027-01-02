import {
  extractErrorMessage,
  isAuthExpired,
  type createApiClient,
} from "@/lib/api/client";
import { validateImageFile } from "@/lib/validation/validators";
import type { ServiceResult } from "@/lib/vintage/vintageService";

type ApiClient = ReturnType<typeof createApiClient>;

export type InquiryCategory =
  | "FEATURE_REQUEST"
  | "SHOP_INFO"
  | "BUG_REPORT"
  | "GENERAL"
  | "OTHER";

export type InquiryStatus = "PENDING" | "IN_PROGRESS" | "ANSWERED";

export const MAX_INQUIRY_TITLE_LENGTH = 100;
export const MAX_INQUIRY_CONTENT_LENGTH = 2000;
export const MAX_INQUIRY_IMAGE_COUNT = 3;

export const INQUIRY_CATEGORY_OPTIONS: {
  value: InquiryCategory;
  label: string;
}[] = [
  { value: "FEATURE_REQUEST", label: "기능 제안 / 요청" },
  { value: "SHOP_INFO", label: "매장 정보 수정" },
  { value: "BUG_REPORT", label: "오류 / 버그 제보" },
  { value: "GENERAL", label: "서비스 이용 문의" },
  { value: "OTHER", label: "기타 문의" },
];

export const INQUIRY_CATEGORY_LABELS: Record<InquiryCategory, string> = {
  FEATURE_REQUEST: "기능 제안 / 요청",
  SHOP_INFO: "매장 정보 수정",
  BUG_REPORT: "오류 / 버그 제보",
  GENERAL: "서비스 이용 문의",
  OTHER: "기타 문의",
};

export const INQUIRY_STATUS_LABELS: Record<InquiryStatus, string> = {
  PENDING: "접수됨",
  IN_PROGRESS: "확인 중",
  ANSWERED: "답변 완료",
};

export interface InquiryImage {
  inquiryImgId: number;
  imgPath: string;
  sortOrder: number;
}

export interface MyInquiryItem {
  inquiryId: number;
  category: InquiryCategory;
  title: string;
  content: string;
  status: InquiryStatus;
  adminReply: string | null;
  answeredAt: string | null;
  createdAt: string;
  images: InquiryImage[];
}

export interface CreateInquiryPayload {
  category: InquiryCategory;
  title: string;
  content: string;
  images: File[];
}

export interface InquiryFormErrors {
  category?: string;
  title?: string;
  content?: string;
  images?: string;
}

const VALID_CATEGORIES = new Set<string>(
  INQUIRY_CATEGORY_OPTIONS.map((opt) => opt.value),
);

export function validateInquiryPayload(
  payload: CreateInquiryPayload,
): InquiryFormErrors {
  const errors: InquiryFormErrors = {};

  if (!VALID_CATEGORIES.has(payload.category)) {
    errors.category = "문의 유형을 선택해 주세요.";
  }

  const title = payload.title.trim();
  if (!title) {
    errors.title = "제목을 입력해 주세요.";
  } else if (title.length > MAX_INQUIRY_TITLE_LENGTH) {
    errors.title = `제목은 ${MAX_INQUIRY_TITLE_LENGTH}자 이하로 입력해 주세요.`;
  }

  const content = payload.content.trim();
  if (!content) {
    errors.content = "문의 내용을 입력해 주세요.";
  } else if (content.length > MAX_INQUIRY_CONTENT_LENGTH) {
    errors.content = `문의 내용은 ${MAX_INQUIRY_CONTENT_LENGTH}자 이하로 입력해 주세요.`;
  }

  if (payload.images.length > MAX_INQUIRY_IMAGE_COUNT) {
    errors.images = `첨부 이미지는 최대 ${MAX_INQUIRY_IMAGE_COUNT}장까지 첨부할 수 있습니다.`;
  } else {
    for (const file of payload.images) {
      const err = validateImageFile(file);
      if (err) {
        errors.images = `${file.name}: ${err}`;
        break;
      }
    }
  }

  return errors;
}

export function buildCreateInquiryFormData(
  payload: CreateInquiryPayload,
): FormData {
  const fd = new FormData();
  fd.append("category", payload.category);
  fd.append("title", payload.title.trim());
  fd.append("content", payload.content.trim());
  for (const file of payload.images) {
    fd.append("images", file);
  }
  return fd;
}

function normalizeMyInquiryItem(raw: MyInquiryItem): MyInquiryItem {
  return {
    ...raw,
    inquiryId: Number(raw.inquiryId),
    adminReply:
      typeof raw.adminReply === "string" && raw.adminReply.trim()
        ? raw.adminReply
        : null,
    answeredAt: raw.answeredAt ?? null,
    images: Array.isArray(raw.images)
      ? raw.images.map((img) => ({
          inquiryImgId: Number(img.inquiryImgId),
          imgPath: img.imgPath,
          sortOrder: Number(img.sortOrder ?? 0),
        }))
      : [],
  };
}

export async function createInquiry(
  client: ApiClient,
  payload: CreateInquiryPayload,
): Promise<ServiceResult<{ inquiryId: number }>> {
  try {
    const fd = buildCreateInquiryFormData(payload);
    const res = await client.post<{ inquiryId: number }>(
      "/api/v1/inquiries",
      fd,
    );
    if (res.ok && res.envelope?.data) {
      return {
        ok: true,
        data: { inquiryId: Number(res.envelope.data.inquiryId) },
        message: res.envelope.msg || "문의가 정상적으로 접수되었습니다.",
      };
    }
    return {
      ok: false,
      message: extractErrorMessage(res, "문의 접수에 실패했습니다."),
      authExpired: isAuthExpired(res),
    };
  } catch {
    return {
      ok: false,
      message: "네트워크 오류로 문의를 접수하지 못했습니다.",
    };
  }
}

export async function fetchMyInquiries(
  client: ApiClient,
): Promise<ServiceResult<MyInquiryItem[]>> {
  try {
    const res = await client.get<MyInquiryItem[]>("/api/v1/inquiries/me");
    if (res.ok && Array.isArray(res.envelope?.data)) {
      return {
        ok: true,
        data: res.envelope.data.map(normalizeMyInquiryItem),
      };
    }
    return {
      ok: false,
      message: extractErrorMessage(res, "내 문의 내역을 불러오지 못했습니다."),
      authExpired: isAuthExpired(res),
    };
  } catch {
    return {
      ok: false,
      message: "네트워크 오류로 내 문의 내역을 불러오지 못했습니다.",
    };
  }
}
