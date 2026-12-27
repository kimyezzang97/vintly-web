import type { Metadata } from "next";
import { BoardListView } from "@/components/boards/BoardListView";

export const metadata: Metadata = {
  title: "커뮤니티",
  description:
    "다녀온 빈티지 샵 후기와 스타일 이야기를 나누는 Vintly 커뮤니티 게시판",
  alternates: { canonical: "/boards" },
};

export default function BoardsPage() {
  return <BoardListView />;
}
