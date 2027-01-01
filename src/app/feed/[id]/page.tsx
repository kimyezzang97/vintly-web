import { notFound } from "next/navigation";
import { FeedDetailView } from "@/components/feed/FeedDetailView";

export default async function FeedDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const feedId = Number(id);
  if (!Number.isInteger(feedId) || feedId <= 0) {
    notFound();
  }
  return <FeedDetailView feedId={feedId} />;
}
