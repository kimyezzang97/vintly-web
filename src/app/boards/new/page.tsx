import type { Metadata } from "next";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { BoardFormView } from "@/components/boards/BoardFormView";

export const metadata: Metadata = {
  title: "게시글 작성",
  robots: { index: false, follow: false },
};

export default function NewBoardPage() {
  return (
    <RequireAuth>
      <BoardFormView mode="create" />
    </RequireAuth>
  );
}
