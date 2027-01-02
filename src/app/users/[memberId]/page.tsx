import { notFound } from "next/navigation";
import { UserProfileView } from "@/components/users/UserProfileView";

export default async function UserProfilePage({
  params,
}: {
  params: Promise<{ memberId: string }>;
}) {
  const { memberId } = await params;
  const id = Number(memberId);
  if (!Number.isInteger(id) || id <= 0) {
    notFound();
  }
  return <UserProfileView memberId={id} />;
}
