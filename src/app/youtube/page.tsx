import type { Metadata } from "next";
import { YoutubeListView } from "@/components/youtube/YoutubeListView";

export const metadata: Metadata = {
  title: "빈티지 YouTube 추천",
  description:
    "빈틀리(Vintly)가 큐레이션한 빈티지 패션·빈티지 샵 투어 추천 YouTube 영상 모음",
  alternates: { canonical: "/youtube" },
};

export default function YoutubePage() {
  return <YoutubeListView />;
}
