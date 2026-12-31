"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, LocateFixed, Minus, Plus, RefreshCw } from "lucide-react";
import {
  buildCurrentLocationMarkerHtml,
  buildShopMarkerHtml,
  getGeolocationErrorMessage,
  loadNaverMapsScript,
  subscribeNaverMapAuthFailure,
  type NaverMapInstance,
  type NaverMapsNamespace,
  type NaverMarkerInstance,
} from "@/lib/map/naverMaps";
import type { VintageShopSummary } from "@/lib/vintage/types";

const SEOUL_CENTER = { lat: 37.5665, lon: 126.978 };
const CURRENT_LOCATION_MIN_ZOOM = 15;

interface NaverShopMapProps {
  shops: VintageShopSummary[];
  selectedShopId: number | null;
  onSelectShop: (shop: VintageShopSummary) => void;
  onRefresh: () => void;
  refreshing?: boolean;
  className?: string;
}

export function NaverShopMap({
  shops,
  selectedShopId,
  onSelectShop,
  onRefresh,
  refreshing = false,
  className = "h-full w-full",
}: NaverShopMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<NaverMapInstance | null>(null);
  const naverMapsRef = useRef<NaverMapsNamespace | null>(null);
  const markersRef = useRef<
    Array<{
      shop: VintageShopSummary;
      marker: NaverMarkerInstance;
      listener: unknown;
    }>
  >([]);
  const myLocationMarkerRef = useRef<NaverMarkerInstance | null>(null);
  const isMountedRef = useRef(true);
  const onSelectShopRef = useRef(onSelectShop);
  const hasFittedInitialRef = useRef(false);

  const [mapReady, setMapReady] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [hasMyLocation, setHasMyLocation] = useState(false);
  const [locationNotice, setLocationNotice] = useState<string | null>(null);

  useEffect(() => {
    onSelectShopRef.current = onSelectShop;
  }, [onSelectShop]);

  useEffect(() => {
    if (!locationNotice) return;
    const timer = setTimeout(() => setLocationNotice(null), 3500);
    return () => clearTimeout(timer);
  }, [locationNotice]);

  // 네이버 지도 SDK 로드 및 Map 인스턴스 초기화
  useEffect(() => {
    let active = true;
    isMountedRef.current = true;
    const clientId = process.env.NEXT_PUBLIC_NAVER_MAP_CLIENT_ID ?? "";

    const unsubscribeAuth = subscribeNaverMapAuthFailure(() => {
      if (active) {
        setMapError(
          "네이버 지도 인증에 실패했습니다. 콘솔의 Web Dynamic Map 서비스 URL 등록을 확인해 주세요.",
        );
      }
    });

    loadNaverMapsScript(clientId)
      .then((maps) => {
        if (!active || !containerRef.current) return;
        naverMapsRef.current = maps;
        const map = new maps.Map(containerRef.current, {
          center: new maps.LatLng(SEOUL_CENTER.lat, SEOUL_CENTER.lon),
          zoom: 12,
          minZoom: 6,
          maxZoom: 19,
          zoomControl: false,
          mapDataControl: false,
          scaleControl: false,
          logoControl: true,
        });
        mapRef.current = map;
        setMapError(null);
        setMapReady(true);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setMapError(
          err instanceof Error
            ? err.message
            : "네이버 지도를 불러오지 못했습니다.",
        );
      });

    return () => {
      active = false;
      isMountedRef.current = false;
      unsubscribeAuth();
      const maps = naverMapsRef.current;
      markersRef.current.forEach(({ marker, listener }) => {
        if (maps && listener) {
          maps.Event.removeListener(listener);
        }
        marker.setMap(null);
      });
      markersRef.current = [];
      if (myLocationMarkerRef.current) {
        myLocationMarkerRef.current.setMap(null);
        myLocationMarkerRef.current = null;
      }
      if (mapRef.current) {
        mapRef.current.destroy();
        mapRef.current = null;
      }
    };
  }, []);

  // 매장 목록이 바뀔 때 마커 갱신 및 영역 맞춤
  useEffect(() => {
    const maps = naverMapsRef.current;
    const map = mapRef.current;
    if (!mapReady || !maps || !map) return;

    markersRef.current.forEach(({ marker, listener }) => {
      if (listener) maps.Event.removeListener(listener);
      marker.setMap(null);
    });
    markersRef.current = [];

    const validShops = shops.filter(
      (shop) =>
        Number.isFinite(shop.lat) &&
        Number.isFinite(shop.lon) &&
        shop.lat !== 0 &&
        shop.lon !== 0,
    );

    if (validShops.length === 0) return;

    const latLngBounds = new maps.LatLngBounds(
      new maps.LatLng(validShops[0].lat, validShops[0].lon),
      new maps.LatLng(validShops[0].lat, validShops[0].lon),
    );

    for (const shop of validShops) {
      const coord = new maps.LatLng(shop.lat, shop.lon);
      latLngBounds.extend(coord);
      const isSelected = shop.vintageId === selectedShopId;
      const marker = new maps.Marker({
        position: coord,
        map,
        zIndex: isSelected ? 200 : 100,
        icon: {
          content: buildShopMarkerHtml(shop, isSelected),
          anchor: new maps.Point(0, 0),
        },
      });
      const listener = maps.Event.addListener(marker, "click", () => {
        onSelectShopRef.current(shop);
      });
      markersRef.current.push({ shop, marker, listener });
    }

    if (validShops.length === 1) {
      map.setCenter(new maps.LatLng(validShops[0].lat, validShops[0].lon));
      map.setZoom(15, false);
    } else {
      map.fitBounds(latLngBounds, {
        top: 72,
        right: 56,
        bottom: 136,
        left: 56,
      });
    }
    hasFittedInitialRef.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapReady, shops]);

  // 선택된 매장 변경 시 마커 스타일 갱신 + 부드럽게 중심 이동
  useEffect(() => {
    const maps = naverMapsRef.current;
    const map = mapRef.current;
    if (!mapReady || !maps || !map) return;

    for (const entry of markersRef.current) {
      const isSelected = entry.shop.vintageId === selectedShopId;
      entry.marker.setIcon({
        content: buildShopMarkerHtml(entry.shop, isSelected),
        anchor: new maps.Point(0, 0),
      });
      entry.marker.setZIndex(isSelected ? 200 : 100);
      if (isSelected && hasFittedInitialRef.current) {
        map.panTo(new maps.LatLng(entry.shop.lat, entry.shop.lon));
      }
    }
  }, [mapReady, selectedShopId]);

  function handleZoom(delta: number) {
    const map = mapRef.current;
    if (!map) return;
    map.setZoom(map.getZoom() + delta, true);
  }

  function handleMoveToMyLocation() {
    const map = mapRef.current;
    const maps = naverMapsRef.current;
    if (!mapReady || !map || !maps || locating) return;

    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setLocationNotice("이 브라우저에서는 현재 위치 기능을 지원하지 않습니다.");
      return;
    }

    setLocating(true);
    setLocationNotice(null);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (!isMountedRef.current) return;
        setLocating(false);

        const currentMap = mapRef.current;
        const currentMaps = naverMapsRef.current;
        if (!currentMap || !currentMaps) return;

        const coord = new currentMaps.LatLng(
          position.coords.latitude,
          position.coords.longitude,
        );

        if (myLocationMarkerRef.current) {
          myLocationMarkerRef.current.setPosition(coord);
        } else {
          myLocationMarkerRef.current = new currentMaps.Marker({
            position: coord,
            map: currentMap,
            zIndex: 150,
            clickable: false,
            icon: {
              content: buildCurrentLocationMarkerHtml(),
              anchor: new currentMaps.Point(0, 0),
            },
          });
        }

        setHasMyLocation(true);
        const targetZoom = Math.max(
          currentMap.getZoom(),
          CURRENT_LOCATION_MIN_ZOOM,
        );
        if (typeof currentMap.morph === "function") {
          currentMap.morph(coord, targetZoom, {
            duration: 400,
            easing: "easeOutCubic",
          });
        } else {
          currentMap.setCenter(coord);
          currentMap.setZoom(targetZoom, false);
        }
      },
      (err) => {
        if (!isMountedRef.current) return;
        setLocating(false);
        setLocationNotice(getGeolocationErrorMessage(err?.code));
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 60000,
      },
    );
  }

  return (
    <div className={`relative overflow-hidden bg-[#ECECE8] ${className}`}>
      <div ref={containerRef} className="h-full w-full" />

      {/* 좌상단 화이트 필 힌트 (앱 시안4와 1:1) */}
      <div className="pointer-events-none absolute top-4 left-4 z-10 max-w-[calc(100%-80px)] rounded-full border border-black/5 bg-white/95 px-3.5 py-2 text-xs font-semibold text-[var(--vintly-ink-secondary)] shadow-sm backdrop-blur">
        핀을 눌러 매장 정보를 확인하세요
      </div>

      {/* 현재 위치 오류/안내 토스트 */}
      {locationNotice ? (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none absolute top-16 left-4 z-10 max-w-[calc(100%-80px)] rounded-2xl bg-[var(--vintly-dark-tag)]/95 px-3.5 py-2 text-xs font-semibold text-white shadow-md backdrop-blur"
        >
          {locationNotice}
        </div>
      ) : null}

      {/* 우측 새로고침 / 내 위치 / + / - 원형 버튼 (앱 시안4와 1:1) */}
      <div className="absolute top-4 right-4 z-10 flex flex-col gap-2">
        <button
          type="button"
          onClick={onRefresh}
          disabled={refreshing}
          aria-label="빈티지 샵 목록 새로고침"
          className="flex h-10 w-10 items-center justify-center rounded-full border border-black/5 bg-white/95 text-[var(--vintly-ink)] shadow-sm transition hover:bg-white active:scale-95 disabled:opacity-50"
        >
          <RefreshCw
            className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
          />
        </button>
        <button
          type="button"
          onClick={handleMoveToMyLocation}
          disabled={!mapReady || Boolean(mapError) || locating}
          aria-label="내 현재 위치로 이동"
          title="내 현재 위치로 이동"
          className={`flex h-10 w-10 items-center justify-center rounded-full border border-black/5 bg-white/95 shadow-sm transition hover:bg-white active:scale-95 disabled:opacity-50 ${
            hasMyLocation
              ? "text-[var(--vintly-accent)]"
              : "text-[var(--vintly-ink)]"
          }`}
        >
          {locating ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <LocateFixed className="h-4 w-4" />
          )}
        </button>
        <div className="flex flex-col overflow-hidden rounded-full border border-black/5 bg-white/95 shadow-sm">
          <button
            type="button"
            onClick={() => handleZoom(1)}
            aria-label="지도 확대"
            className="flex h-10 w-10 items-center justify-center text-[var(--vintly-ink)] transition hover:bg-[var(--vintly-surface)]"
          >
            <Plus className="h-4 w-4" />
          </button>
          <div className="mx-2 h-px bg-[var(--vintly-border)]" />
          <button
            type="button"
            onClick={() => handleZoom(-1)}
            aria-label="지도 축소"
            className="flex h-10 w-10 items-center justify-center text-[var(--vintly-ink)] transition hover:bg-[var(--vintly-surface)]"
          >
            <Minus className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* 지도 로딩 또는 에러 오버레이 */}
      {!mapReady && !mapError ? (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 bg-[#F5F5F6]/90">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-[var(--vintly-accent-tint)] border-t-[var(--vintly-accent)]" />
          <p className="text-xs font-medium text-[var(--vintly-ink-secondary)]">
            지도를 불러오는 중입니다...
          </p>
        </div>
      ) : null}

      {mapError ? (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#F5F5F6]/95 p-6 text-center">
          <p className="text-sm font-bold text-[var(--vintly-ink)]">
            지도를 표시할 수 없습니다
          </p>
          <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-[var(--vintly-ink-secondary)]">
            {mapError}
          </p>
        </div>
      ) : null}
    </div>
  );
}
