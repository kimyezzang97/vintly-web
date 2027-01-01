import {
  extractErrorMessage,
  isAuthExpired,
  type createApiClient,
} from "@/lib/api/client";
import { MAX_IMAGE_COUNT, validateImageFile } from "@/lib/validation/validators";
import type { ServiceResult } from "@/lib/vintage/vintageService";

type ApiClient = ReturnType<typeof createApiClient>;

export const MAX_SHOP_NAME_LENGTH = 100;
export const MAX_SHOP_ADDRESS_LENGTH = 255;
export const MAX_SHOP_INSTAGRAM_LENGTH = 255;
export const MAX_OWNER_NAME_LENGTH = 50;
export const MIN_CONTACT_LENGTH = 7;
export const MAX_CONTACT_LENGTH = 30;
export const MAX_SHOP_REQUEST_IMAGE_COUNT = MAX_IMAGE_COUNT;
export const MAX_SHOP_GENRE_COUNT = 3;

export interface CreateShopRegisterRequestPayload {
  shopName: string;
  address: string;
  instagram?: string;
  ownerName: string;
  contact: string;
  privacyAgreed: boolean;
  images: File[];
  ownershipProofImage?: File | null;
  genreIds?: number[];
}

export interface ShopRegisterRequestErrors {
  shopName?: string;
  address?: string;
  instagram?: string;
  genreIds?: string;
  ownerName?: string;
  contact?: string;
  images?: string;
  ownershipProofImage?: string;
  privacyAgreed?: string;
}

const CONTACT_ALLOWED_PATTERN = /^[0-9+\-\s()]+$/;

export function validateShopRegisterRequest(
  payload: CreateShopRegisterRequestPayload,
): ShopRegisterRequestErrors {
  const errors: ShopRegisterRequestErrors = {};

  const shopName = payload.shopName.trim();
  if (!shopName) {
    errors.shopName = "매장명을 입력해 주세요.";
  } else if (shopName.length > MAX_SHOP_NAME_LENGTH) {
    errors.shopName = `매장명은 ${MAX_SHOP_NAME_LENGTH}자 이하로 입력해 주세요.`;
  }

  const address = payload.address.trim();
  if (!address) {
    errors.address = "매장 주소를 입력해 주세요.";
  } else if (address.length > MAX_SHOP_ADDRESS_LENGTH) {
    errors.address = `주소는 ${MAX_SHOP_ADDRESS_LENGTH}자 이하로 입력해 주세요.`;
  }

  const instagram = (payload.instagram ?? "").trim();
  if (instagram.length > MAX_SHOP_INSTAGRAM_LENGTH) {
    errors.instagram = `인스타그램 정보는 ${MAX_SHOP_INSTAGRAM_LENGTH}자 이하로 입력해 주세요.`;
  }

  if (Array.isArray(payload.genreIds) && payload.genreIds.length > 0) {
    const uniqueGenreIds = new Set(
      payload.genreIds.filter((id) => Number.isInteger(id) && id > 0),
    );
    if (uniqueGenreIds.size > MAX_SHOP_GENRE_COUNT) {
      errors.genreIds = `장르는 최대 ${MAX_SHOP_GENRE_COUNT}개까지 선택할 수 있습니다.`;
    }
  }

  const ownerName = payload.ownerName.trim();
  if (!ownerName) {
    errors.ownerName = "대표님 이름을 입력해 주세요.";
  } else if (ownerName.length > MAX_OWNER_NAME_LENGTH) {
    errors.ownerName = `대표님 이름은 ${MAX_OWNER_NAME_LENGTH}자 이하로 입력해 주세요.`;
  }

  const contact = payload.contact.trim();
  const digitCount = (contact.match(/[0-9]/g) ?? []).length;
  if (!contact) {
    errors.contact = "연락처를 입력해 주세요.";
  } else if (
    contact.length < MIN_CONTACT_LENGTH ||
    contact.length > MAX_CONTACT_LENGTH ||
    !CONTACT_ALLOWED_PATTERN.test(contact) ||
    digitCount < 7
  ) {
    errors.contact = "올바른 연락처를 입력해 주세요. (예: 010-1234-5678)";
  }

  if (!payload.images || payload.images.length === 0) {
    errors.images = "매장 사진은 최소 1장 이상 첨부해 주세요.";
  } else if (payload.images.length > MAX_SHOP_REQUEST_IMAGE_COUNT) {
    errors.images = `매장 사진은 최대 ${MAX_SHOP_REQUEST_IMAGE_COUNT}장까지 첨부할 수 있습니다.`;
  } else {
    for (const file of payload.images) {
      const fileErr = validateImageFile(file);
      if (fileErr) {
        errors.images = `${file.name}: ${fileErr}`;
        break;
      }
    }
  }

  if (payload.ownershipProofImage) {
    const proofErr = validateImageFile(payload.ownershipProofImage);
    if (proofErr) {
      errors.ownershipProofImage = `${payload.ownershipProofImage.name}: ${proofErr}`;
    }
  }

  if (!payload.privacyAgreed) {
    errors.privacyAgreed = "개인정보 수집·이용에 동의해 주세요.";
  }

  return errors;
}

export function buildCreateShopRegisterRequestFormData(
  payload: CreateShopRegisterRequestPayload,
): FormData {
  const fd = new FormData();
  fd.append("shopName", payload.shopName.trim());
  fd.append("address", payload.address.trim());
  const trimmedInstagram = (payload.instagram ?? "").trim();
  if (trimmedInstagram) {
    fd.append("instagram", trimmedInstagram);
  }
  fd.append("ownerName", payload.ownerName.trim());
  fd.append("contact", payload.contact.trim());
  fd.append("privacyAgreed", String(Boolean(payload.privacyAgreed)));

  for (const file of payload.images) {
    fd.append("images", file);
  }
  if (payload.ownershipProofImage) {
    fd.append("ownershipProofImage", payload.ownershipProofImage);
  }
  if (Array.isArray(payload.genreIds) && payload.genreIds.length > 0) {
    const seen = new Set<number>();
    for (const id of payload.genreIds) {
      if (Number.isInteger(id) && id > 0 && !seen.has(id)) {
        seen.add(id);
        fd.append("genreIds", String(id));
      }
    }
  }
  return fd;
}

export async function createShopRegisterRequest(
  client: ApiClient,
  payload: CreateShopRegisterRequestPayload,
): Promise<ServiceResult<{ requestId: number }>> {
  try {
    const formData = buildCreateShopRegisterRequestFormData(payload);
    const res = await client.post<{ requestId: number }>(
      "/api/v1/vintage-requests",
      formData,
    );

    if (res.ok && res.envelope?.data) {
      return {
        ok: true,
        data: { requestId: Number(res.envelope.data.requestId) },
        message: res.envelope.msg || "매장 등록 요청이 접수되었습니다.",
      };
    }

    return {
      ok: false,
      message: extractErrorMessage(res, "매장 등록 요청 접수에 실패했습니다."),
      authExpired: isAuthExpired(res),
    };
  } catch {
    return {
      ok: false,
      message: "네트워크 오류로 매장 등록 요청을 접수하지 못했습니다.",
    };
  }
}
