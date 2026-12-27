import type { Metadata } from "next";
import Link from "next/link";
import { ShopDetailView } from "@/components/shops/ShopDetailView";
import { HangerEmptyState } from "@/components/ui/VintlyPrimitives";
import {
  buildShopJsonLd,
  buildShopMetadata,
  fetchPublicShopForSeo,
} from "@/lib/seo/siteConfig";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const shopId = Number(id);
  if (!Number.isInteger(shopId) || shopId <= 0) {
    return { title: "빈티지 샵", robots: { index: false, follow: false } };
  }
  const shop = await fetchPublicShopForSeo(shopId);
  return buildShopMetadata(shopId, shop);
}

export default async function ShopDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const shopId = Number(id);

  if (!Number.isInteger(shopId) || shopId <= 0) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center px-5 text-center">
        <HangerEmptyState message="올바르지 않은 빈티지 샵 주소입니다." />
        <Link
          href="/"
          className="mt-2 rounded-full bg-[var(--vintly-dark-tag)] px-5 py-2.5 text-xs font-bold text-white"
        >
          빈티지 샵 지도로 돌아가기
        </Link>
      </div>
    );
  }

  const shop = await fetchPublicShopForSeo(shopId);
  const jsonLd = shop ? buildShopJsonLd(shopId, shop) : null;

  return (
    <>
      {jsonLd ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      ) : null}
      <ShopDetailView shopId={shopId} />
    </>
  );
}
