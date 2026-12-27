import { RequireAuth } from "@/components/auth/RequireAuth";
import { MyBlocksView } from "@/components/mypage/MyBlocksView";

export default function MyBlocksPage() {
  return (
    <RequireAuth>
      <MyBlocksView />
    </RequireAuth>
  );
}
