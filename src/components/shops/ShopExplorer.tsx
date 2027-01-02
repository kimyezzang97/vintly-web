"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronRight,
  Heart,
  List,
  Map as MapIcon,
  MapPin,
  Plus,
  RotateCcw,
  Search,
  Store,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { NaverShopMap } from "@/components/map/NaverShopMap";
import { ShopRegisterRequestModal } from "@/components/shops/ShopRegisterRequestModal";
import {
  HangerEmptyState,
  PageHeader,
  StitchedDarkCard,
} from "@/components/ui/VintlyPrimitives";
import { apiClient, useAuth } from "@/lib/auth/authStore";
import {
  extractRegionOptions,
  fetchGenreList,
  fetchMyLikedVintageIds,
  fetchVintageList,
  filterShopsByGenres,
  filterShopsByLiked,
  filterShopsByQuery,
  formatFullAddress,
  searchVintagesByLocation,
} from "@/lib/vintage/vintageService";
import type { VintageGenre, VintageShopSummary } from "@/lib/vintage/types";

const MAX_CARD_GENRE_BADGES = 3;

function ShopGenreBadges({
  genres,
  dark = false,
}: {
  genres?: VintageGenre[];
  dark?: boolean;
}) {
  if (!genres || genres.length === 0) return null;
  const visible = genres.slice(0, MAX_CARD_GENRE_BADGES);
  const overflow = genres.length - visible.length;

  return (
    <div className="mt-1.5 flex flex-wrap items-center gap-1">
      {visible.map((genre) => (
        <span
          key={genre.genreId}
          className={
            dark
              ? "rounded-full bg-white/12 px-2 py-0.5 text-[10.5px] font-bold text-white/90"
              : "rounded-full bg-[var(--vintly-accent-tint)] px-2 py-0.5 text-[10.5px] font-bold text-[var(--vintly-accent)]"
          }
        >
          {genre.name}
        </span>
      ))}
      {overflow > 0 ? (
        <span
          className={
            dark
              ? "text-[10.5px] font-bold text-white/65"
              : "text-[10.5px] font-bold text-[var(--vintly-ink-muted)]"
          }
        >
          +{overflow}
        </span>
      ) : null}
    </div>
  );
}

function ShopThumbnail({
  shop,
  sizeClass = "h-14 w-14",
}: {
  shop: VintageShopSummary;
  sizeClass?: string;
}) {
  if (shop.thumbnailPath) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={shop.thumbnailPath}
        alt={shop.name}
        loading="lazy"
        className={`${sizeClass} shrink-0 rounded-xl object-cover`}
      />
    );
  }
  return (
    <div
      className={`${sizeClass} flex shrink-0 items-center justify-center rounded-xl bg-[var(--vintly-accent-tint)] text-[var(--vintly-accent)]`}
    >
      <Store className="h-5 w-5" />
    </div>
  );
}

function scrollShopItemIntoView(
  container: HTMLElement | null,
  shopId: number,
  mode: "center" | "nearest",
) {
  if (!container || container.clientHeight === 0) return;

  const item = container.querySelector<HTMLElement>(
    `[data-shop-id="${shopId}"]`,
  );
  if (!item) return;

  const containerRect = container.getBoundingClientRect();
  const itemRect = item.getBoundingClientRect();
  const itemTopInContainer =
    itemRect.top - containerRect.top + container.scrollTop;
  const itemBottomInContainer = itemTopInContainer + itemRect.height;

  const scrollToTop = (top: number) => {
    const clampedTop = Math.max(0, top);
    if (typeof container.scrollTo === "function") {
      container.scrollTo({ top: clampedTop, behavior: "smooth" });
    } else {
      container.scrollTop = clampedTop;
    }
  };

  if (mode === "center") {
    const targetTop =
      itemTopInContainer - (container.clientHeight - itemRect.height) / 2;
    scrollToTop(targetTop);
    return;
  }

  const padding = 16;
  if (itemTopInContainer < container.scrollTop + padding) {
    scrollToTop(itemTopInContainer - padding);
  } else if (
    itemBottomInContainer >
    container.scrollTop + container.clientHeight - padding
  ) {
    scrollToTop(itemBottomInContainer - container.clientHeight + padding);
  }
}

export function ShopExplorer() {
  const router = useRouter();
  const { user, ready } = useAuth();
  const desktopListContainerRef = useRef<HTMLDivElement | null>(null);
  const mobileListContainerRef = useRef<HTMLDivElement | null>(null);
  const selectionSourceRef = useRef<"map" | "list" | null>(null);

  const [allShops, setAllShops] = useState<VintageShopSummary[]>([]);
  const [regionShops, setRegionShops] = useState<VintageShopSummary[]>([]);
  const [allGenres, setAllGenres] = useState<VintageGenre[]>([]);
  const [selectedGenreIds, setSelectedGenreIds] = useState<Set<number>>(
    () => new Set(),
  );
  const [selectedState, setSelectedState] = useState("");
  const [selectedDistrict, setSelectedDistrict] = useState("");
  const [query, setQuery] = useState("");
  const [likedShopIds, setLikedShopIds] = useState<Set<number>>(new Set());
  const [likedOnly, setLikedOnly] = useState(false);
  const [likedLoading, setLikedLoading] = useState(false);
  const [selectedShopId, setSelectedShopId] = useState<number | null>(null);
  const [mobileMode, setMobileMode] = useState<"map" | "list">("map");
  const [requestModalOpen, setRequestModalOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(timer);
  }, [toast]);

  const loadShops = useCallback(
    async (stateFilter: string, districtFilter: string, reloadAll = false) => {
      setLoading(true);
      setError(null);
      try {
        const res =
          stateFilter || districtFilter
            ? await searchVintagesByLocation(apiClient, {
                state: stateFilter || undefined,
                district: districtFilter || undefined,
              })
            : await fetchVintageList(apiClient);

        if (!res.ok) {
          setError(res.message);
          return;
        }

        setRegionShops(res.data);
        if ((!stateFilter && !districtFilter) || reloadAll) {
          setAllShops(res.data);
        }
        setSelectedShopId((prev) => {
          if (prev && res.data.some((s) => s.vintageId === prev)) {
            return prev;
          }
          return res.data[0]?.vintageId ?? null;
        });
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    void loadShops("", "", true);
  }, [loadShops]);

  useEffect(() => {
    let cancelled = false;
    void fetchGenreList(apiClient).then((res) => {
      if (!cancelled && res.ok) {
        setAllGenres(res.data);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const loadLikedShopIds = useCallback(async () => {
    if (!user) {
      setLikedShopIds(new Set());
      setLikedOnly(false);
      return;
    }

    setLikedLoading(true);
    try {
      const res = await fetchMyLikedVintageIds(apiClient);
      if (res.ok) {
        setLikedShopIds(new Set(res.data));
      }
    } finally {
      setLikedLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (!ready) return;
    void loadLikedShopIds();
  }, [loadLikedShopIds, ready]);

  const regionOptions = useMemo(
    () => extractRegionOptions(allShops),
    [allShops],
  );

  const availableDistricts = useMemo(
    () => (selectedState ? regionOptions.districtsByState[selectedState] ?? [] : []),
    [regionOptions, selectedState],
  );

  const visibleShops = useMemo(() => {
    const byQuery = filterShopsByQuery(regionShops, query);
    const byLiked = filterShopsByLiked(
      byQuery,
      likedShopIds,
      Boolean(user) && likedOnly,
    );
    return filterShopsByGenres(byLiked, selectedGenreIds);
  }, [likedOnly, likedShopIds, query, regionShops, selectedGenreIds, user]);

  const selectedShop = useMemo(() => {
    if (visibleShops.length === 0) return null;
    return (
      visibleShops.find((s) => s.vintageId === selectedShopId) ??
      visibleShops[0]
    );
  }, [selectedShopId, visibleShops]);

  const activeSelectedShopId = selectedShop?.vintageId ?? null;

  const handleSelectShop = useCallback(
    (shop: VintageShopSummary, source: "map" | "list") => {
      if (activeSelectedShopId === shop.vintageId) {
        router.push(`/shops/${shop.vintageId}`);
        return;
      }
      selectionSourceRef.current = source;
      setSelectedShopId(shop.vintageId);
    },
    [activeSelectedShopId, router],
  );

  const handleMapSelectShop = useCallback(
    (shop: VintageShopSummary) => handleSelectShop(shop, "map"),
    [handleSelectShop],
  );

  useEffect(() => {
    if (activeSelectedShopId === null) return;

    const source = selectionSourceRef.current;
    selectionSourceRef.current = null;

    const scrollMode = source === "list" ? "nearest" : "center";
    scrollShopItemIntoView(
      desktopListContainerRef.current,
      activeSelectedShopId,
      scrollMode,
    );
    if (mobileMode === "list") {
      scrollShopItemIntoView(
        mobileListContainerRef.current,
        activeSelectedShopId,
        scrollMode,
      );
    }
  }, [activeSelectedShopId, mobileMode]);

  const hasActiveFilter = Boolean(
    selectedState ||
      selectedDistrict ||
      query.trim() ||
      (user && likedOnly) ||
      selectedGenreIds.size > 0,
  );
  const isFetchingFiltered = loading || (Boolean(user) && likedOnly && likedLoading);
  const emptyMessage =
    user &&
    likedOnly &&
    !selectedState &&
    !selectedDistrict &&
    !query.trim() &&
    selectedGenreIds.size === 0
      ? "좋아요한 빈티지 샵이 아직 없습니다."
      : "조건에 맞는 빈티지 샵이 없습니다.";

  function handleStateChange(nextState: string) {
    setSelectedState(nextState);
    setSelectedDistrict("");
    void loadShops(nextState, "");
  }

  function handleDistrictChange(nextDistrict: string) {
    setSelectedDistrict(nextDistrict);
    void loadShops(selectedState, nextDistrict);
  }

  function handleToggleGenre(genreId: number) {
    setSelectedGenreIds((prev) => {
      const next = new Set(prev);
      if (next.has(genreId)) {
        next.delete(genreId);
      } else {
        next.add(genreId);
      }
      return next;
    });
  }

  function handleResetFilters() {
    setSelectedState("");
    setSelectedDistrict("");
    setQuery("");
    setLikedOnly(false);
    setSelectedGenreIds(new Set());
    void loadShops("", "");
  }

  function handleRefresh() {
    void loadShops(selectedState, selectedDistrict, !selectedState && !selectedDistrict);
    if (user) {
      void loadLikedShopIds();
    }
  }

  const filterBar = (
    <div className="space-y-2.5">
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--vintly-ink-muted)]" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="매장명 또는 주소 검색"
          aria-label="빈티지 샵 검색"
          className="h-10 w-full rounded-full border border-[var(--vintly-border)] bg-white pr-9 pl-10 text-sm text-[var(--vintly-ink)] placeholder:text-[var(--vintly-ink-muted)] transition outline-none focus:border-[var(--vintly-accent)]"
        />
        {query ? (
          <button
            type="button"
            onClick={() => setQuery("")}
            aria-label="검색어 지우기"
            className="absolute top-1/2 right-3 -translate-y-1/2 rounded-full p-0.5 text-[var(--vintly-ink-muted)] hover:text-[var(--vintly-ink)]"
          >
            <X className="h-4 w-4" />
          </button>
        ) : null}
      </div>

      <div className="flex items-center gap-1.5">
        <select
          value={selectedState}
          onChange={(e) => handleStateChange(e.target.value)}
          aria-label="시/도 선택"
          className="h-9 min-w-0 flex-1 rounded-full border border-[var(--vintly-border)] bg-[var(--vintly-surface)] px-3 text-xs font-semibold text-[var(--vintly-ink)] outline-none focus:border-[var(--vintly-accent)] focus:bg-white"
        >
          <option value="">시/도 전체</option>
          {regionOptions.states.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>

        <select
          value={selectedDistrict}
          onChange={(e) => handleDistrictChange(e.target.value)}
          disabled={!selectedState}
          aria-label="구/시 선택"
          className="h-9 min-w-0 flex-1 rounded-full border border-[var(--vintly-border)] bg-[var(--vintly-surface)] px-3 text-xs font-semibold text-[var(--vintly-ink)] outline-none focus:border-[var(--vintly-accent)] focus:bg-white disabled:opacity-45"
        >
          <option value="">구/시 전체</option>
          {availableDistricts.map((dist) => (
            <option key={dist} value={dist}>
              {dist}
            </option>
          ))}
        </select>

        {ready && user ? (
          <button
            type="button"
            onClick={() => setLikedOnly((prev) => !prev)}
            aria-pressed={likedOnly}
            aria-label={likedOnly ? "좋아요 필터 해제" : "좋아요한 매장만 보기"}
            className={`inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-xs font-bold transition active:scale-95 ${
              likedOnly
                ? "border-[var(--vintly-heart)]/35 bg-[#FDF3F2] text-[var(--vintly-heart)]"
                : "border-[var(--vintly-border)] bg-[var(--vintly-surface)] text-[var(--vintly-ink-secondary)] hover:bg-[var(--vintly-surface-muted)]"
            }`}
          >
            <Heart
              className={`h-3.5 w-3.5 ${
                likedOnly
                  ? "fill-[var(--vintly-heart)] text-[var(--vintly-heart)]"
                  : "text-[var(--vintly-ink-secondary)]"
              }`}
            />
            <span>좋아요</span>
          </button>
        ) : null}

        {hasActiveFilter ? (
          <button
            type="button"
            onClick={handleResetFilters}
            aria-label="필터 초기화"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--vintly-border)] bg-white text-[var(--vintly-ink-secondary)] transition hover:bg-[var(--vintly-surface)]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        ) : null}
      </div>

      {allGenres.length > 0 ? (
        <div
          role="group"
          aria-label="장르 필터"
          className="-mx-1 flex items-center gap-1.5 overflow-x-auto px-1 pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          <button
            type="button"
            onClick={() => setSelectedGenreIds(new Set())}
            aria-pressed={selectedGenreIds.size === 0}
            className={`shrink-0 cursor-pointer rounded-full border px-2.5 py-1 text-[11.5px] font-bold transition ${
              selectedGenreIds.size === 0
                ? "border-[var(--vintly-dark-tag)] bg-[var(--vintly-dark-tag)] text-white"
                : "border-[var(--vintly-border)] bg-white text-[var(--vintly-ink-secondary)] hover:bg-[var(--vintly-surface)]"
            }`}
          >
            전체 장르
          </button>
          {allGenres.map((genre) => {
            const active = selectedGenreIds.has(genre.genreId);
            return (
              <button
                key={genre.genreId}
                type="button"
                onClick={() => handleToggleGenre(genre.genreId)}
                aria-pressed={active}
                className={`shrink-0 cursor-pointer rounded-full border px-2.5 py-1 text-[11.5px] font-bold transition active:scale-95 ${
                  active
                    ? "border-[var(--vintly-accent)] bg-[var(--vintly-accent)] text-white"
                    : "border-[var(--vintly-border)] bg-white text-[var(--vintly-ink-secondary)] hover:bg-[var(--vintly-surface)]"
                }`}
              >
                {genre.name}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );

  const shopListContent = isFetchingFiltered && visibleShops.length === 0 ? (
    <div className="space-y-3 py-2">
      {[0, 1, 2, 3].map((idx) => (
        <div
          key={idx}
          className="h-[88px] animate-pulse rounded-[20px] bg-[var(--vintly-surface)]"
        />
      ))}
    </div>
  ) : error ? (
    <div className="rounded-[20px] bg-[var(--vintly-surface)] p-6 text-center">
      <p className="text-sm font-bold text-[var(--vintly-ink)]">{error}</p>
      <button
        type="button"
        onClick={handleRefresh}
        className="mt-3 rounded-full bg-[var(--vintly-dark-tag)] px-4 py-2 text-xs font-bold text-white"
      >
        다시 시도
      </button>
    </div>
  ) : visibleShops.length === 0 ? (
    <HangerEmptyState message={emptyMessage} />
  ) : (
    <ul className="space-y-2.5 pb-4">
      {visibleShops.map((shop) => {
        const isSelected = selectedShop?.vintageId === shop.vintageId;
        const isLiked = Boolean(user) && likedShopIds.has(shop.vintageId);
        const address = formatFullAddress(shop);

        if (isSelected) {
          return (
            <li
              key={shop.vintageId}
              data-shop-id={shop.vintageId}
              aria-current="true"
            >
              <StitchedDarkCard
                onClick={() => handleSelectShop(shop, "list")}
              >
                <div className="flex items-center gap-3.5 px-1 py-0.5">
                  <ShopThumbnail shop={shop} sizeClass="h-14 w-14" />
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-1.5 text-[15px] font-extrabold text-white">
                      <span className="truncate">{shop.name}</span>
                      {isLiked ? (
                        <Heart
                          aria-label="좋아요한 매장"
                          className="h-3.5 w-3.5 shrink-0 fill-[var(--vintly-heart)] text-[var(--vintly-heart)]"
                        />
                      ) : null}
                    </p>
                    <p className="mt-1 flex items-center gap-1 truncate text-xs text-[var(--vintly-dark-muted)]">
                      <MapPin className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{address}</span>
                    </p>
                    <ShopGenreBadges genres={shop.genres} dark />
                  </div>
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/12 text-white">
                    <ChevronRight className="h-4 w-4" />
                  </span>
                </div>
              </StitchedDarkCard>
            </li>
          );
        }

        return (
          <li key={shop.vintageId} data-shop-id={shop.vintageId}>
            <div className="flex items-center gap-3.5 rounded-[20px] bg-[var(--vintly-surface)] p-3.5 transition hover:bg-[var(--vintly-surface-muted)]">
              <button
                type="button"
                onClick={() => handleSelectShop(shop, "list")}
                className="flex min-w-0 flex-1 cursor-pointer items-center gap-3.5 text-left"
              >
                <ShopThumbnail shop={shop} sizeClass="h-14 w-14" />
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1.5 text-[15px] font-extrabold text-[var(--vintly-ink)]">
                    <span className="truncate">{shop.name}</span>
                    {isLiked ? (
                      <Heart
                        aria-label="좋아요한 매장"
                        className="h-3.5 w-3.5 shrink-0 fill-[var(--vintly-heart)] text-[var(--vintly-heart)]"
                      />
                    ) : null}
                  </p>
                  <p className="mt-1 flex items-center gap-1 truncate text-xs text-[var(--vintly-ink-secondary)]">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-[var(--vintly-accent)]" />
                    <span className="truncate">{address}</span>
                  </p>
                  <ShopGenreBadges genres={shop.genres} />
                </div>
              </button>
              <Link
                href={`/shops/${shop.vintageId}`}
                aria-label={`${shop.name} 상세 보기`}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-[var(--vintly-ink-secondary)] transition hover:text-[var(--vintly-accent)]"
              >
                <ChevronRight className="h-4 w-4" />
              </Link>
            </div>
          </li>
        );
      })}
    </ul>
  );

  return (
    <>
      {/* 데스크톱(≥ 1024px): 좌측 필터+리스트 패널 / 우측 풀 네이버 지도 */}
      <div className="hidden h-[calc(100vh-64px)] lg:flex">
        <aside className="flex w-[390px] shrink-0 flex-col border-r border-[var(--vintly-border)] bg-[var(--vintly-bg)] xl:w-[420px]">
          <div className="border-b border-[var(--vintly-border)] px-5 pt-5 pb-4">
            <div className="mb-3.5 flex items-end justify-between">
              <div>
                <p className="flex items-baseline gap-1.5">
                  <span className="text-[11px] font-extrabold tracking-[0.2em] text-[var(--vintly-wordmark)]">
                    VINTLY MAP
                  </span>
                  <span className="text-[11px] font-bold tracking-[-0.02em] text-[var(--vintly-ink-muted)]">
                    빈틀리
                  </span>
                </p>
                <h1 className="mt-0.5 text-2xl font-black tracking-[-0.03em] text-[var(--vintly-ink)]">
                  빈티지 샵
                </h1>
              </div>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setRequestModalOpen(true)}
                  className="inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-full bg-[var(--vintly-accent-tint)] px-3 py-1.5 text-xs font-extrabold text-[var(--vintly-accent)] transition hover:opacity-90 active:scale-95"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>매장 등록 요청</span>
                </button>
                <span className="pb-0.5 text-sm font-semibold text-[var(--vintly-ink-muted)]">
                  <strong className="text-[22px] font-extrabold tabular-nums text-[var(--vintly-accent)]">
                    {visibleShops.length}
                  </strong>{" "}
                  곳
                </span>
              </div>
            </div>
            {filterBar}
          </div>

          <div
            ref={desktopListContainerRef}
            className="flex-1 overflow-y-auto px-5 pt-4"
          >
            {shopListContent}
            <p className="py-4 text-center text-[11px] font-medium text-[var(--vintly-ink-muted)]">
              빈틀리 (Vintly) · 전국 빈티지 샵 지도 &amp; 커뮤니티
            </p>
          </div>
        </aside>

        <section className="relative flex-1">
          <NaverShopMap
            shops={visibleShops}
            selectedShopId={activeSelectedShopId}
            onSelectShop={handleMapSelectShop}
            onRefresh={handleRefresh}
            refreshing={loading}
          />
        </section>
      </div>

      {/* 모바일(< 1024px): 앱 시안4 1:1 레이아웃 (헤더 + 풀 지도 + 하단 다크 스티치 프리뷰) */}
      <div className="flex h-[calc(100dvh-70px)] flex-col lg:hidden">
        <PageHeader
          title="빈티지 샵"
          className="pb-3 pt-4"
          trailing={
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setRequestModalOpen(true)}
                aria-label="매장 등록 요청"
                className="inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-full bg-[var(--vintly-accent-tint)] px-2.5 py-1.5 text-xs font-extrabold text-[var(--vintly-accent)] transition hover:opacity-90 active:scale-95"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>등록 요청</span>
              </button>
              <span className="whitespace-nowrap text-sm font-semibold text-[var(--vintly-ink-muted)]">
                <strong className="text-[18px] font-extrabold tabular-nums text-[var(--vintly-accent)]">
                  {visibleShops.length}
                </strong>{" "}
                곳
              </span>
              <button
                type="button"
                onClick={() =>
                  setMobileMode((prev) => (prev === "map" ? "list" : "map"))
                }
                className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-[var(--vintly-surface)] px-3 py-1.5 text-xs font-bold text-[var(--vintly-ink)]"
              >
                {mobileMode === "map" ? (
                  <>
                    <List className="h-3.5 w-3.5 text-[var(--vintly-accent)]" />
                    <span>목록</span>
                  </>
                ) : (
                  <>
                    <MapIcon className="h-3.5 w-3.5 text-[var(--vintly-accent)]" />
                    <span>지도</span>
                  </>
                )}
              </button>
            </div>
          }
        />

        <div className="border-b border-[var(--vintly-border)] bg-white px-5 pb-3">
          {filterBar}
        </div>

        {mobileMode === "map" ? (
          <div className="relative flex-1">
            <NaverShopMap
              shops={visibleShops}
              selectedShopId={activeSelectedShopId}
              onSelectShop={handleMapSelectShop}
              onRefresh={handleRefresh}
              refreshing={loading}
            />

            {selectedShop ? (
              <div className="pointer-events-none absolute inset-x-4 bottom-4 z-20">
                <div className="pointer-events-auto">
                  <StitchedDarkCard
                    onClick={() =>
                      router.push(`/shops/${selectedShop.vintageId}`)
                    }
                  >
                    <div className="flex items-center gap-3.5 px-1 py-0.5">
                      <ShopThumbnail shop={selectedShop} sizeClass="h-14 w-14" />
                      <div className="min-w-0 flex-1">
                        <p className="flex items-center gap-1.5 text-[16px] font-extrabold text-white">
                          <span className="truncate">{selectedShop.name}</span>
                          {user && likedShopIds.has(selectedShop.vintageId) ? (
                            <Heart
                              aria-label="좋아요한 매장"
                              className="h-3.5 w-3.5 shrink-0 fill-[var(--vintly-heart)] text-[var(--vintly-heart)]"
                            />
                          ) : null}
                        </p>
                        <p className="mt-1 flex items-center gap-1 truncate text-xs text-[var(--vintly-dark-muted)]">
                          <MapPin className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">
                            {formatFullAddress(selectedShop)}
                          </span>
                        </p>
                        <ShopGenreBadges genres={selectedShop.genres} dark />
                      </div>
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/12 text-white">
                        <ChevronRight className="h-4 w-4" />
                      </span>
                    </div>
                  </StitchedDarkCard>
                </div>
              </div>
            ) : !isFetchingFiltered && !error ? (
              <div className="pointer-events-none absolute inset-x-4 bottom-4 z-20">
                <div className="rounded-2xl bg-white/95 px-4 py-3 text-center text-xs font-semibold text-[var(--vintly-ink-secondary)] shadow">
                  {emptyMessage}
                </div>
              </div>
            ) : null}
          </div>
        ) : (
          <div
            ref={mobileListContainerRef}
            className="flex-1 overflow-y-auto px-5 pt-4"
          >
            {shopListContent}
          </div>
        )}
      </div>
      <ShopRegisterRequestModal
        open={requestModalOpen}
        genres={allGenres}
        onClose={() => setRequestModalOpen(false)}
        onSuccess={(message) => setToast(message)}
      />

      {toast ? (
        <div
          role="status"
          className="fixed bottom-24 left-1/2 z-50 -translate-x-1/2 whitespace-nowrap rounded-full bg-[var(--vintly-dark-tag)] px-4 py-2 text-xs font-bold text-white shadow-lg lg:bottom-8"
        >
          {toast}
        </div>
      ) : null}
    </>
  );
}
