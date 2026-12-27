export const MAX_NICKNAME_LENGTH = 10;
export const MAX_EMAIL_LENGTH = 64;
export const MAX_PASSWORD_LENGTH = 20;
export const MAX_BOARD_TITLE_LENGTH = 100;
export const MAX_COMMENT_LENGTH = 500;
export const MAX_IMAGE_COUNT = 10;
export const MAX_IMAGE_FILE_BYTES = 10 * 1024 * 1024; // 10MB

/** 2~10자 한글/영문/숫자/_/-, 탈퇴 익명화 접두사 `del_` 금지 */
export const NICKNAME_REGEX = /^(?!del_)[가-힣A-Za-z0-9_-]{2,10}$/;

/** 8~20자 출력 가능한 ASCII(\x21-\x7E), 영문/숫자/특수문자 각 1개 이상 */
export const PASSWORD_REGEX =
  /^(?=.*[A-Za-z])(?=.*\d)(?=.*[^A-Za-z\d])[\x21-\x7E]{8,20}$/;

export const ALLOWED_IMAGE_EXTENSIONS = new Set([
  ".jpg",
  ".jpeg",
  ".png",
  ".webp",
  ".gif",
]);

export function validateNickname(value: string): string | null {
  const v = value.trim();
  if (!v) return "닉네임을 입력해 주세요.";
  if (v.startsWith("del_")) return "닉네임은 del_로 시작할 수 없습니다.";
  if (!NICKNAME_REGEX.test(v)) {
    return "닉네임은 2~10자(한글/영문/숫자/_/-)만 가능합니다.";
  }
  return null;
}

export function validateEmail(value: string): string | null {
  const v = value.trim();
  if (!v) return "이메일을 입력해 주세요.";
  if (v.length > MAX_EMAIL_LENGTH) {
    return `이메일은 ${MAX_EMAIL_LENGTH}자 이하로 입력해 주세요.`;
  }
  if (v.length < 5 || !v.includes("@") || !v.includes(".")) {
    return "이메일 형식이 올바르지 않습니다.";
  }
  return null;
}

export function validatePassword(value: string): string | null {
  if (!value) return "비밀번호를 입력해 주세요.";
  if (!PASSWORD_REGEX.test(value)) {
    return "비밀번호는 영문/숫자/특수문자를 포함해 8~20자로 입력해 주세요. (공백·한글 제외)";
  }
  return null;
}

export function isAllowedImageFilename(filename: string): boolean {
  const trimmed = filename.trim().toLowerCase();
  const dotIndex = trimmed.lastIndexOf(".");
  if (dotIndex < 0 || dotIndex === trimmed.length - 1) return false;
  return ALLOWED_IMAGE_EXTENSIONS.has(trimmed.slice(dotIndex));
}

export function validateImageFile(file: {
  name: string;
  size: number;
}): string | null {
  if (!isAllowedImageFilename(file.name)) {
    return "지원하지 않는 이미지 형식입니다. (jpg, jpeg, png, webp, gif만 업로드 가능)";
  }
  if (file.size <= 0) {
    return "비어 있는 이미지 파일은 업로드할 수 없습니다.";
  }
  if (file.size > MAX_IMAGE_FILE_BYTES) {
    return "이미지 용량은 장당 10MB 이하만 업로드할 수 있습니다.";
  }
  return null;
}
