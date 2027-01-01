import { RequireAuth } from "@/components/auth/RequireAuth";
import { MyInquiriesView } from "@/components/mypage/MyInquiriesView";

export default function MyInquiriesPage() {
  return (
    <RequireAuth>
      <MyInquiriesView />
    </RequireAuth>
  );
}
