import type { Metadata } from "next";
import { BoardListView } from "@/components/boards/BoardListView";

export const metadata: Metadata = {
  title: "빈티지 커뮤니티",
  description:
    "빈틀리(Vintly) 빈티지 커뮤니티 게시판. 다녀온 빈티지 샵 방문 후기, 득템 아이템, 스타일 이야기를 자유롭게 나눠보세요.",
  alternates: { canonical: "/boards" },
};

export default function BoardsPage() {
  return <BoardListView />;
}
