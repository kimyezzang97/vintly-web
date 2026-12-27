import { describe, expect, it, vi } from "vitest";
import { createApiClient } from "@/lib/api/client";
import {
  buildCreateBoardFormData,
  buildUpdateBoardFormData,
  createBoardComment,
  deleteBoard,
  deleteBoardComment,
  fetchBoardDetail,
  fetchBoardList,
  getVisiblePageNumbers,
  groupBoardComments,
  toggleBoardLike,
  updateBoardComment,
} from "@/lib/board/boardService";
import type { BoardComment } from "@/lib/board/types";

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("board pure helpers", () => {
  it("groups board comments by parentId and preserves orphan replies", () => {
    const flat: BoardComment[] = [
      {
        commentId: 1,
        parentId: 0,
        memberId: 10,
        authorNickname: "유저A",
        content: "루트",
        createdAt: "2026-12-27T10:00:00",
        edited: false,
      },
      {
        commentId: 2,
        parentId: 1,
        memberId: 11,
        authorNickname: "유저B",
        content: "대댓글",
        createdAt: "2026-12-27T10:01:00",
        edited: false,
      },
      {
        commentId: 3,
        parentId: 99,
        memberId: 12,
        authorNickname: "유저C",
        content: "고아 대댓글",
        createdAt: "2026-12-27T10:02:00",
        edited: true,
      },
    ];

    const grouped = groupBoardComments(flat);
    expect(grouped).toHaveLength(2);
    expect(grouped[0].root.commentId).toBe(1);
    expect(grouped[0].replies.map((r) => r.commentId)).toEqual([2]);
    expect(grouped[1].root.commentId).toBe(3);
  });

  it("computes sliding pagination windows", () => {
    expect(getVisiblePageNumbers(0, 0)).toEqual([]);
    expect(getVisiblePageNumbers(0, 3)).toEqual([0, 1, 2]);
    expect(getVisiblePageNumbers(4, 10)).toEqual([2, 3, 4, 5, 6]);
    expect(getVisiblePageNumbers(9, 10)).toEqual([5, 6, 7, 8, 9]);
  });

  it("builds create and update FormData matching backend @ModelAttribute contracts", () => {
    const file1 = new File([new Uint8Array([1, 2])], "a.jpg", {
      type: "image/jpeg",
    });
    const file2 = new File([new Uint8Array([3, 4])], "b.png", {
      type: "image/png",
    });

    const createFd = buildCreateBoardFormData({
      title: "  제목  ",
      content: "  본문  ",
      images: [file1, file2],
    });
    expect(createFd.get("title")).toBe("제목");
    expect(createFd.get("content")).toBe("본문");
    expect(createFd.getAll("images")).toHaveLength(2);

    const updateFd = buildUpdateBoardFormData({
      title: "수정 제목",
      content: "수정 본문",
      remainImgIdList: [101, 202],
      newImages: [file1],
    });
    expect(updateFd.getAll("remainImgIdList")).toEqual(["101", "202"]);
    expect(updateFd.getAll("imgList")).toHaveLength(1);

    const emptyRemainFd = buildUpdateBoardFormData({
      title: "수정 제목",
      content: "수정 본문",
      remainImgIdList: [],
      newImages: [],
    });
    expect(emptyRemainFd.getAll("remainImgIdList")).toEqual([]);
    expect(emptyRemainFd.getAll("imgList")).toEqual([]);
  });
});

describe("board API service", () => {
  it("fetches board list with keyword/page/size and sorts detail images by sortOrder", async () => {
    const fetchImpl = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url === `/api/v1/boards?keyword=${encodeURIComponent("자켓")}&page=1&size=10`) {
        return jsonResponse({
          success: true,
          code: 200,
          msg: "",
          data: {
            content: [
              {
                boardId: 5,
                memberId: 1,
                authorNickname: "빈티지",
                title: "스웨이드 자켓 후기",
                viewCount: 12,
                likeCount: 3,
                commentCount: 2,
                thumbnailPath: "https://vintly.co.kr/images/board/1.jpg",
                createdAt: "2026-12-27T09:00:00",
                updatedAt: "2026-12-27T09:00:00",
              },
            ],
            page: 1,
            size: 10,
            totalElements: 11,
            totalPages: 2,
            first: false,
            last: true,
          },
        });
      }
      if (url === "/api/v1/boards/5") {
        return jsonResponse({
          success: true,
          code: 200,
          msg: "",
          data: {
            boardId: 5,
            memberId: 1,
            authorNickname: "빈티지",
            title: "스웨이드 자켓 후기",
            content: "좋아요",
            viewCount: 13,
            likeCount: 3,
            liked: false,
            imgList: [
              { boardImgId: 20, imgPath: "/2.jpg", sortOrder: 2 },
              { boardImgId: 10, imgPath: "/1.jpg", sortOrder: 1 },
            ],
            comments: [],
            createdAt: "2026-12-27T09:00:00",
            updatedAt: "2026-12-27T09:00:00",
          },
        });
      }
      throw new Error(`unexpected url: ${url}`);
    }) as unknown as typeof fetch;

    const client = createApiClient({
      fetchImpl,
      getAccessToken: () => null,
      setAccessToken: () => {},
    });

    const listRes = await fetchBoardList(client, {
      keyword: "자켓",
      page: 1,
      size: 10,
    });
    expect(listRes.ok && listRes.data.content).toHaveLength(1);
    expect(listRes.ok && listRes.data.totalElements).toBe(11);

    const detailRes = await fetchBoardDetail(client, 5);
    expect(detailRes.ok).toBe(true);
    if (detailRes.ok) {
      expect(detailRes.data.imgList.map((i) => i.boardImgId)).toEqual([10, 20]);
    }
  });

  it("handles likes, comments (parentId), and deletion", async () => {
    const fetchImpl = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? "GET";

      if (url === "/api/v1/boards/5/likes" && method === "POST") {
        return jsonResponse({
          success: true,
          code: 200,
          msg: "",
          data: { liked: true, likeCount: 4 },
        });
      }
      if (url === "/api/v1/boards/5/comments" && method === "POST") {
        expect(init?.body).toBe(JSON.stringify({ parentId: 10, comment: "답글!" }));
        return jsonResponse({
          success: true,
          code: 200,
          msg: "",
          data: { commentId: 77, parentId: 10 },
        });
      }
      if (url === "/api/v1/boards/5/comments/77" && method === "PUT") {
        return jsonResponse({ success: true, code: 200, msg: "댓글이 수정되었습니다.", data: null });
      }
      if (url === "/api/v1/boards/5/comments/77" && method === "DELETE") {
        return jsonResponse({ success: true, code: 200, msg: "댓글이 삭제되었습니다.", data: null });
      }
      if (url === "/api/v1/boards/5" && method === "DELETE") {
        return jsonResponse({ success: true, code: 200, msg: "게시글이 삭제되었습니다.", data: null });
      }
      throw new Error(`unexpected ${method} ${url}`);
    }) as unknown as typeof fetch;

    const client = createApiClient({
      fetchImpl,
      getAccessToken: () => "tok",
      setAccessToken: () => {},
    });

    const likeRes = await toggleBoardLike(client, 5, false);
    expect(likeRes).toEqual({ ok: true, data: { liked: true, likeCount: 4 } });

    const commentRes = await createBoardComment(client, 5, {
      parentId: 10,
      comment: "답글!",
    });
    expect(commentRes.ok && commentRes.data.commentId).toBe(77);

    expect((await updateBoardComment(client, 5, 77, "수정")).ok).toBe(true);
    expect((await deleteBoardComment(client, 5, 77)).ok).toBe(true);
    expect((await deleteBoard(client, 5)).ok).toBe(true);
  });
});
