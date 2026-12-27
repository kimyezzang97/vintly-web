import { RequireAuth } from "@/components/auth/RequireAuth";
import { BoardFormView } from "@/components/boards/BoardFormView";

export default function NewBoardPage() {
  return (
    <RequireAuth>
      <BoardFormView mode="create" />
    </RequireAuth>
  );
}
