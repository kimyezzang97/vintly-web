import {
  extractErrorMessage,
  isAuthExpired,
  type createApiClient,
} from "@/lib/api/client";

type ApiClient = ReturnType<typeof createApiClient>;

export const MAX_BIO_LENGTH = 150;

export type MemberActionResult =
  | { ok: true; message: string }
  | { ok: false; message: string; authExpired?: boolean };

export type BioActionResult =
  | { ok: true; bio: string | null; message: string }
  | { ok: false; message: string; authExpired?: boolean };

export type ProfileImageActionResult =
  | { ok: true; profileImgPath: string | null; message: string }
  | { ok: false; message: string; authExpired?: boolean };

export async function updateMyProfileImage(
  client: ApiClient,
  image: File,
): Promise<ProfileImageActionResult> {
  const formData = new FormData();
  formData.append("image", image);

  try {
    const res = await client.patch<{ profileImgPath: string | null }>(
      "/api/v1/members/me/profile-image",
      formData,
    );
    if (res.ok) {
      return {
        ok: true,
        profileImgPath: res.envelope?.data?.profileImgPath ?? null,
        message: res.envelope?.msg?.trim() || "프로필 사진이 변경되었습니다.",
      };
    }
    return {
      ok: false,
      message: extractErrorMessage(res, "프로필 사진 변경에 실패했습니다."),
      authExpired: isAuthExpired(res),
    };
  } catch {
    return {
      ok: false,
      message: "네트워크 오류로 프로필 사진 변경에 실패했습니다.",
    };
  }
}

export async function deleteMyProfileImage(
  client: ApiClient,
): Promise<ProfileImageActionResult> {
  try {
    const res = await client.delete<{ profileImgPath: string | null }>(
      "/api/v1/members/me/profile-image",
    );
    if (res.ok) {
      return {
        ok: true,
        profileImgPath: null,
        message: res.envelope?.msg?.trim() || "프로필 사진이 삭제되었습니다.",
      };
    }
    return {
      ok: false,
      message: extractErrorMessage(res, "프로필 사진 삭제에 실패했습니다."),
      authExpired: isAuthExpired(res),
    };
  } catch {
    return {
      ok: false,
      message: "네트워크 오류로 프로필 사진 삭제에 실패했습니다.",
    };
  }
}

export async function updateMyBio(
  client: ApiClient,
  bio: string,
): Promise<BioActionResult> {
  try {
    const res = await client.patch<{ bio: string | null }>(
      "/api/v1/members/me/bio",
      { bio: bio.trim() },
    );
    if (res.ok) {
      return {
        ok: true,
        bio: res.envelope?.data?.bio ?? null,
        message: res.envelope?.msg?.trim() || "한 줄 소개가 저장되었습니다.",
      };
    }
    return {
      ok: false,
      message: extractErrorMessage(res, "한 줄 소개 저장에 실패했습니다."),
      authExpired: isAuthExpired(res),
    };
  } catch {
    return {
      ok: false,
      message: "네트워크 오류로 한 줄 소개 저장에 실패했습니다.",
    };
  }
}

export async function updateMyNickname(
  client: ApiClient,
  nickname: string,
): Promise<MemberActionResult> {
  try {
    const res = await client.patch("/api/v1/members/me/nickname", {
      nickname: nickname.trim(),
    });
    if (res.ok) {
      return {
        ok: true,
        message: res.envelope?.msg?.trim() || "닉네임이 변경되었습니다.",
      };
    }
    return {
      ok: false,
      message: extractErrorMessage(res, "닉네임 변경에 실패했습니다."),
      authExpired: isAuthExpired(res),
    };
  } catch {
    return {
      ok: false,
      message: "네트워크 오류로 닉네임 변경에 실패했습니다.",
    };
  }
}

export async function updateMyPassword(
  client: ApiClient,
  payload: { currentPassword: string; newPassword: string },
): Promise<MemberActionResult> {
  try {
    const res = await client.patch("/api/v1/members/me/password", {
      currentPassword: payload.currentPassword,
      newPassword: payload.newPassword,
    });
    if (res.ok) {
      return {
        ok: true,
        message: res.envelope?.msg?.trim() || "비밀번호가 변경되었습니다.",
      };
    }
    return {
      ok: false,
      message: extractErrorMessage(res, "비밀번호 변경에 실패했습니다."),
      authExpired: isAuthExpired(res),
    };
  } catch {
    return {
      ok: false,
      message: "네트워크 오류로 비밀번호 변경에 실패했습니다.",
    };
  }
}

export async function withdrawMyAccount(
  client: ApiClient,
  password: string,
): Promise<MemberActionResult> {
  try {
    const res = await client.delete("/api/v1/members/me", { password });
    if (res.ok) {
      return {
        ok: true,
        message: res.envelope?.msg?.trim() || "회원 탈퇴가 완료되었습니다.",
      };
    }
    return {
      ok: false,
      message: extractErrorMessage(res, "회원 탈퇴에 실패했습니다."),
      authExpired: isAuthExpired(res),
    };
  } catch {
    return {
      ok: false,
      message: "네트워크 오류로 회원 탈퇴에 실패했습니다.",
    };
  }
}
