import {
  extractErrorMessage,
  isAuthExpired,
  type createApiClient,
} from "@/lib/api/client";
import type { ServiceResult } from "@/lib/vintage/vintageService";

type ApiClient = ReturnType<typeof createApiClient>;

export const MAX_SHOP_NAME_LENGTH = 100;
export const MAX_SHOP_ADDRESS_LENGTH = 255;
export const MAX_SHOP_INSTAGRAM_LENGTH = 255;
export const MAX_OWNER_NAME_LENGTH = 50;
export const MIN_CONTACT_LENGTH = 7;
export const MAX_CONTACT_LENGTH = 30;

export interface CreateShopRegisterRequestPayload {
  shopName: string;
  address: string;
  instagram?: string;
  ownerName: string;
  contact: string;
  privacyAgreed: boolean;
}

export interface ShopRegisterRequestErrors {
  shopName?: string;
  address?: string;
  instagram?: string;
  ownerName?: string;
  contact?: string;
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

  if (!payload.privacyAgreed) {
    errors.privacyAgreed = "개인정보 수집·이용에 동의해 주세요.";
  }

  return errors;
}

export async function createShopRegisterRequest(
  client: ApiClient,
  payload: CreateShopRegisterRequestPayload,
): Promise<ServiceResult<{ requestId: number }>> {
  const trimmedInstagram = (payload.instagram ?? "").trim();

  try {
    const res = await client.post<{ requestId: number }>(
      "/api/v1/vintage-requests",
      {
        shopName: payload.shopName.trim(),
        address: payload.address.trim(),
        instagram: trimmedInstagram || null,
        ownerName: payload.ownerName.trim(),
        contact: payload.contact.trim(),
        privacyAgreed: Boolean(payload.privacyAgreed),
      },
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
