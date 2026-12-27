import { RequireAuth } from "@/components/auth/RequireAuth";
import { MyReportsView } from "@/components/mypage/MyReportsView";

export default function MyReportsPage() {
  return (
    <RequireAuth>
      <MyReportsView />
    </RequireAuth>
  );
}
