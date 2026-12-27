import { describe, expect, it } from "vitest";
import {
  isAllowedImageFilename,
  MAX_IMAGE_FILE_BYTES,
  validateEmail,
  validateImageFile,
  validateNickname,
  validatePassword,
} from "./validators";

describe("validators (백엔드 계약 일치)", () => {
  it("닉네임: 2~10자 허용, del_ 접두사·공백·길이 위반 거부", () => {
    expect(validateNickname("빈티지_1-a")).toBeNull();
    expect(validateNickname("ab")).toBeNull();
    expect(validateNickname("1234567890")).toBeNull();

    expect(validateNickname("")).not.toBeNull();
    expect(validateNickname("a")).not.toBeNull();
    expect(validateNickname("12345678901")).not.toBeNull();
    expect(validateNickname("del_123")).not.toBeNull();
    expect(validateNickname("공 백")).not.toBeNull();
    expect(validateNickname("nick!")).not.toBeNull();
  });

  it("비밀번호: 8~20자 출력 가능 ASCII 영문/숫자/특수문자 조합만 허용", () => {
    expect(validatePassword("p@ssword1")).toBeNull();
    expect(validatePassword("Abc1234-")).toBeNull();

    expect(validatePassword("")).not.toBeNull();
    expect(validatePassword("a1!aaaa")).not.toBeNull();
    expect(validatePassword("a1!aaaaaaaaaaaaaaaaaa")).not.toBeNull();
    expect(validatePassword("abcdefg1")).not.toBeNull();
    expect(validatePassword("abc1234한")).not.toBeNull();
    expect(validatePassword("abc1234😀")).not.toBeNull();
    expect(validatePassword("abc 123!")).not.toBeNull();
  });

  it("이메일: 기본 형식과 5~64자 길이 검증", () => {
    expect(validateEmail("user@vintly.co.kr")).toBeNull();
    expect(validateEmail("")).not.toBeNull();
    expect(validateEmail("a@b")).not.toBeNull();
    expect(validateEmail(`${"a".repeat(56)}@test.com`)).not.toBeNull();
  });

  it("이미지 파일: jpg/jpeg/png/webp/gif 및 10MB 이하만 허용", () => {
    expect(isAllowedImageFilename("shop.JPG")).toBe(true);
    expect(isAllowedImageFilename("shop.webp")).toBe(true);
    expect(isAllowedImageFilename("IMG_001.heic")).toBe(false);
    expect(isAllowedImageFilename("vector.svg")).toBe(false);
    expect(isAllowedImageFilename("noext")).toBe(false);

    expect(validateImageFile({ name: "a.jpg", size: 1024 })).toBeNull();
    expect(validateImageFile({ name: "a.jpg", size: 0 })).not.toBeNull();
    expect(
      validateImageFile({ name: "a.jpg", size: MAX_IMAGE_FILE_BYTES + 1 }),
    ).not.toBeNull();
    expect(validateImageFile({ name: "a.heic", size: 1024 })).not.toBeNull();
  });
});
