import { describe, expect, it, vi } from "vitest";
import { createApiClient } from "@/lib/api/client";
import {
  updateMyNickname,
  updateMyPassword,
  withdrawMyAccount,
} from "@/lib/member/memberService";
import {
  fetchMyBlocks,
  fetchMyReports,
  unblockMember,
} from "@/lib/moderation/moderationService";

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("member & mypage moderation services", () => {
  it("handles nickname, password, and withdraw endpoints", async () => {
    const fetchImpl = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? "GET";

      if (url === "/api/v1/members/me/nickname" && method === "PATCH") {
        expect(init?.body).toBe(JSON.stringify({ nickname: "새닉네임" }));
        return jsonResponse({ success: true, code: 200, msg: "닉네임이 변경되었습니다.", data: null });
      }
      if (url === "/api/v1/members/me/password" && method === "PATCH") {
        return jsonResponse({ success: true, code: 200, msg: "비밀번호가 변경되었습니다.", data: null });
      }
      if (url === "/api/v1/members/me" && method === "DELETE") {
        expect(init?.body).toBe(JSON.stringify({ password: "Current!1" }));
        return jsonResponse({ success: true, code: 200, msg: "회원 탈퇴가 완료되었습니다.", data: null });
      }
      if (url === "/api/v1/reports/me" && method === "GET") {
        return jsonResponse({
          success: true,
          code: 200,
          msg: "",
          data: [
            {
              reportId: 3,
              targetType: "BOARD",
              targetId: 15,
              reason: "SPAM",
              detail: "광고글",
              status: "PENDING",
              createdAt: "2026-12-27T11:00:00",
            },
          ],
        });
      }
      if (url === "/api/v1/blocks" && method === "GET") {
        return jsonResponse({
          success: true,
          code: 200,
          msg: "",
          data: [
            { memberId: 9, nickname: "차단유저", createdAt: "2026-12-27T11:10:00" },
          ],
        });
      }
      if (url === "/api/v1/blocks/9" && method === "DELETE") {
        return jsonResponse({ success: true, code: 200, msg: "차단을 해제했습니다.", data: null });
      }
      throw new Error(`unexpected ${method} ${url}`);
    }) as unknown as typeof fetch;

    const client = createApiClient({
      fetchImpl,
      getAccessToken: () => "tok",
      setAccessToken: () => {},
    });

    expect((await updateMyNickname(client, " 새닉네임 ")).ok).toBe(true);
    expect(
      (
        await updateMyPassword(client, {
          currentPassword: "Current!1",
          newPassword: "NewPass!2",
        })
      ).ok,
    ).toBe(true);
    expect((await withdrawMyAccount(client, "Current!1")).ok).toBe(true);

    const reports = await fetchMyReports(client);
    expect(reports.ok && reports.data).toHaveLength(1);

    const blocks = await fetchMyBlocks(client);
    expect(blocks.ok && blocks.data[0].memberId).toBe(9);

    expect((await unblockMember(client, 9)).ok).toBe(true);
  });
});
