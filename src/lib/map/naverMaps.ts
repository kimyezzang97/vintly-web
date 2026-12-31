import type { VintageShopSummary } from "@/lib/vintage/types";

export interface NaverLatLng {
  lat(): number;
  lng(): number;
}

export interface NaverPoint {
  x: number;
  y: number;
}

export interface NaverLatLngBounds {
  extend(coord: NaverLatLng): void;
}

export interface NaverMapInstance {
  setCenter(coord: NaverLatLng): void;
  panTo(coord: NaverLatLng): void;
  morph?(
    coord: NaverLatLng,
    zoom?: number,
    transitionOptions?: { duration?: number; easing?: string },
  ): void;
  setZoom(zoom: number, effect?: boolean): void;
  getZoom(): number;
  fitBounds(
    bounds: NaverLatLngBounds,
    margin?: { top?: number; right?: number; bottom?: number; left?: number },
  ): void;
  destroy(): void;
}

export interface NaverMarkerInstance {
  setMap(map: NaverMapInstance | null): void;
  setPosition(coord: NaverLatLng): void;
  setIcon(icon: { content: string; anchor: NaverPoint }): void;
  setZIndex(zIndex: number): void;
}

export interface NaverMapsNamespace {
  LatLng: new (lat: number, lng: number) => NaverLatLng;
  Point: new (x: number, y: number) => NaverPoint;
  LatLngBounds: new (sw: NaverLatLng, ne: NaverLatLng) => NaverLatLngBounds;
  Map: new (
    container: HTMLElement,
    options: {
      center: NaverLatLng;
      zoom: number;
      minZoom?: number;
      maxZoom?: number;
      zoomControl?: boolean;
      mapDataControl?: boolean;
      scaleControl?: boolean;
      logoControl?: boolean;
    },
  ) => NaverMapInstance;
  Marker: new (options: {
    position: NaverLatLng;
    map: NaverMapInstance;
    icon: { content: string; anchor: NaverPoint };
    zIndex?: number;
    clickable?: boolean;
  }) => NaverMarkerInstance;
  Event: {
    addListener: (
      target: unknown,
      eventName: string,
      listener: () => void,
    ) => unknown;
    removeListener: (listener: unknown) => void;
  };
}

declare global {
  interface Window {
    naver?: {
      maps?: NaverMapsNamespace;
    };
    navermap_authFailure?: () => void;
  }
}

let cachedLoader: Promise<NaverMapsNamespace> | null = null;
const authFailureListeners = new Set<() => void>();

export function subscribeNaverMapAuthFailure(listener: () => void): () => void {
  authFailureListeners.add(listener);
  return () => {
    authFailureListeners.delete(listener);
  };
}

export function loadNaverMapsScript(
  clientId: string,
): Promise<NaverMapsNamespace> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Naver Maps는 브라우저에서만 로드됩니다."));
  }

  if (window.naver?.maps) {
    return Promise.resolve(window.naver.maps);
  }

  const trimmedId = clientId.trim();
  if (!trimmedId) {
    return Promise.reject(
      new Error("네이버 지도 Client ID(NEXT_PUBLIC_NAVER_MAP_CLIENT_ID)가 설정되지 않았습니다."),
    );
  }

  if (cachedLoader) {
    return cachedLoader;
  }

  window.navermap_authFailure = () => {
    authFailureListeners.forEach((fn) => fn());
  };

  cachedLoader = new Promise<NaverMapsNamespace>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[data-vintly-naver-maps="true"]',
    );

    const onLoad = () => {
      if (window.naver?.maps) {
        resolve(window.naver.maps);
      } else {
        cachedLoader = null;
        reject(new Error("네이버 지도 객체를 초기화하지 못했습니다."));
      }
    };

    const onError = () => {
      cachedLoader = null;
      reject(new Error("네이버 지도 스크립트를 불러오지 못했습니다."));
    };

    if (existing) {
      existing.addEventListener("load", onLoad, { once: true });
      existing.addEventListener("error", onError, { once: true });
      return;
    }

    const script = document.createElement("script");
    script.src = `https://oapi.map.naver.com/openapi/v3/maps.js?ncpKeyId=${encodeURIComponent(
      trimmedId,
    )}`;
    script.async = true;
    script.defer = true;
    script.dataset.vintlyNaverMaps = "true";
    script.addEventListener("load", onLoad, { once: true });
    script.addEventListener("error", onError, { once: true });
    document.head.appendChild(script);
  });

  return cachedLoader;
}

export function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * 시안4 사진 썸네일 핀 마커 HTML (앱의 2px #261E1B 테두리 원형 썸네일 + 화이트 필 매장명과 1:1 통일).
 */
export function buildShopMarkerHtml(
  shop: Pick<VintageShopSummary, "name" | "thumbnailPath">,
  selected: boolean,
): string {
  const safeName = escapeHtml(shop.name);
  const safeThumb = shop.thumbnailPath ? escapeHtml(shop.thumbnailPath) : "";
  const circleSize = selected ? 54 : 46;
  const borderColor = selected ? "#6D462B" : "#261E1B";
  const ringShadow = selected
    ? "0 0 0 4px rgba(109,70,43,0.22), 0 6px 14px rgba(38,30,27,0.28)"
    : "0 4px 10px rgba(38,30,27,0.22)";

  const innerContent = safeThumb
    ? `<img src="${safeThumb}" alt="${safeName}" style="width:100%;height:100%;object-fit:cover;display:block;" />`
    : `<div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;background:#F2E9E1;color:#6D462B;font-weight:900;font-size:15px;">V</div>`;

  return `
    <div style="display:flex;flex-direction:column;align-items:center;cursor:pointer;transform:translate(-50%,-100%);user-select:none;">
      <div style="width:${circleSize}px;height:${circleSize}px;border-radius:9999px;border:2px solid ${borderColor};background:#FFFFFF;overflow:hidden;box-shadow:${ringShadow};transition:all 150ms ease;">
        ${innerContent}
      </div>
      <div style="width:0;height:0;border-left:5px solid transparent;border-right:5px solid transparent;border-top:6px solid ${borderColor};margin-top:-1px;"></div>
      <div style="margin-top:4px;max-width:128px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;border-radius:9999px;background:${
        selected ? "#261E1B" : "#FFFFFF"
      };color:${
        selected ? "#FFFFFF" : "#1E1A18"
      };border:1px solid ${
        selected ? "#261E1B" : "rgba(38,30,27,0.12)"
      };padding:3px 9px;font-size:11px;font-weight:800;line-height:1.3;box-shadow:0 2px 6px rgba(0,0,0,0.12);">
        ${safeName}
      </div>
    </div>
  `.trim();
}

/**
 * 사용자의 현재 위치를 나타내는 원형 도트 마커 HTML.
 */
export function buildCurrentLocationMarkerHtml(): string {
  return `
    <div style="position:relative;width:32px;height:32px;transform:translate(-50%,-50%);pointer-events:none;user-select:none;">
      <div style="position:absolute;inset:0;border-radius:9999px;background:rgba(37,99,235,0.2);"></div>
      <div style="position:absolute;top:50%;left:50%;width:14px;height:14px;transform:translate(-50%,-50%);border-radius:9999px;border:2.5px solid #FFFFFF;background:#2563EB;box-shadow:0 2px 6px rgba(37,99,235,0.45);"></div>
    </div>
  `.trim();
}

/**
 * GeolocationPositionError 코드에 따른 사용자 안내 메시지를 반환합니다.
 */
export function getGeolocationErrorMessage(code?: number): string {
  switch (code) {
    case 1:
      return "위치 권한이 거부되었습니다. 브라우저 설정에서 위치 접근을 허용해 주세요.";
    case 2:
      return "현재 위치 정보를 가져올 수 없습니다.";
    case 3:
      return "위치 확인 시간이 초과되었습니다. 잠시 후 다시 시도해 주세요.";
    default:
      return "현재 위치를 확인하지 못했습니다.";
  }
}
