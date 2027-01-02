"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronDown,
  ChevronUp,
  ExternalLink,
  ImagePlus,
  Lock,
  ShieldCheck,
  Store,
  X,
} from "lucide-react";
import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import { apiClient, useAuth } from "@/lib/auth/authStore";
import { PRIVACY_POLICY_URL } from "@/lib/legal/legalLinks";
import { validateImageFile } from "@/lib/validation/validators";
import type { VintageGenre } from "@/lib/vintage/types";
import { fetchGenreList } from "@/lib/vintage/vintageService";
import {
  createShopRegisterRequest,
  MAX_CONTACT_LENGTH,
  MAX_OWNER_NAME_LENGTH,
  MAX_SHOP_ADDRESS_LENGTH,
  MAX_SHOP_GENRE_COUNT,
  MAX_SHOP_INSTAGRAM_LENGTH,
  MAX_SHOP_NAME_LENGTH,
  MAX_SHOP_REQUEST_IMAGE_COUNT,
  validateShopRegisterRequest,
  type ShopRegisterRequestErrors,
} from "@/lib/vintage/vintageRequestService";

interface ImagePreviewItem {
  id: string;
  file: File;
  previewUrl: string;
}

interface ShopRegisterRequestModalProps {
  open: boolean;
  genres?: VintageGenre[];
  onClose: () => void;
  onSuccess: (message: string) => void;
}

export function ShopRegisterRequestModal({
  open,
  genres,
  onClose,
  onSuccess,
}: ShopRegisterRequestModalProps) {
  const router = useRouter();
  const { user } = useAuth();

  const shopImagesInputRef = useRef<HTMLInputElement | null>(null);
  const proofImageInputRef = useRef<HTMLInputElement | null>(null);
  const previewUrlsRef = useRef<Set<string>>(new Set());

  const [shopName, setShopName] = useState("");
  const [address, setAddress] = useState("");
  const [instagram, setInstagram] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [contact, setContact] = useState("");
  const [fetchedGenres, setFetchedGenres] = useState<VintageGenre[]>([]);
  const [selectedGenreIds, setSelectedGenreIds] = useState<Set<number>>(
    () => new Set(),
  );
  const [shopImages, setShopImages] = useState<ImagePreviewItem[]>([]);
  const [proofImage, setProofImage] = useState<ImagePreviewItem | null>(null);
  const [privacyAgreed, setPrivacyAgreed] = useState(false);
  const [privacyGuideOpen, setPrivacyGuideOpen] = useState(true);

  const [fieldErrors, setFieldErrors] = useState<ShopRegisterRequestErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const availableGenres =
    genres && genres.length > 0 ? genres : fetchedGenres;

  useEffect(() => {
    if (!open || (genres && genres.length > 0) || fetchedGenres.length > 0) {
      return;
    }
    let cancelled = false;
    void fetchGenreList(apiClient).then((res) => {
      if (!cancelled && res.ok) {
        setFetchedGenres(res.data);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [fetchedGenres.length, genres, open]);

  useEffect(() => {
    const urls = previewUrlsRef.current;
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
      urls.clear();
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !submitting) {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose, open, submitting]);

  if (!open) return null;

  function revokePreviewUrl(url: string) {
    URL.revokeObjectURL(url);
    previewUrlsRef.current.delete(url);
  }

  function resetForm() {
    shopImages.forEach((item) => revokePreviewUrl(item.previewUrl));
    if (proofImage) revokePreviewUrl(proofImage.previewUrl);

    setShopName("");
    setAddress("");
    setInstagram("");
    setOwnerName("");
    setContact("");
    setSelectedGenreIds(new Set());
    setShopImages([]);
    setProofImage(null);
    setPrivacyAgreed(false);
    setFieldErrors({});
    setSubmitError(null);
  }

  function toggleGenre(genreId: number) {
    setSelectedGenreIds((prev) => {
      const next = new Set(prev);
      if (next.has(genreId)) {
        next.delete(genreId);
      } else {
        if (next.size >= MAX_SHOP_GENRE_COUNT) {
          return prev;
        }
        next.add(genreId);
      }
      return next;
    });
    if (fieldErrors.genreIds) {
      setFieldErrors((prev) => ({ ...prev, genreIds: undefined }));
    }
  }

  function handleClose() {
    if (submitting) return;
    setSubmitError(null);
    onClose();
  }

  function handleShopImagesChange(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (files.length === 0) return;

    let remaining = MAX_SHOP_REQUEST_IMAGE_COUNT - shopImages.length;
    if (remaining <= 0) {
      setFieldErrors((prev) => ({
        ...prev,
        images: `매장 사진은 최대 ${MAX_SHOP_REQUEST_IMAGE_COUNT}장까지 첨부할 수 있습니다.`,
      }));
      return;
    }

    const accepted: ImagePreviewItem[] = [];
    let firstError: string | undefined;

    for (const file of files) {
      if (remaining <= 0) {
        firstError ??= `최대 ${MAX_SHOP_REQUEST_IMAGE_COUNT}장까지만 선택되었습니다.`;
        break;
      }
      const err = validateImageFile(file);
      if (err) {
        firstError ??= `${file.name}: ${err}`;
        continue;
      }
      const previewUrl = URL.createObjectURL(file);
      previewUrlsRef.current.add(previewUrl);
      accepted.push({
        id: `${file.name}-${file.size}-${Date.now()}-${Math.random()}`,
        file,
        previewUrl,
      });
      remaining -= 1;
    }

    if (accepted.length > 0) {
      setShopImages((prev) => [...prev, ...accepted]);
    }
    setFieldErrors((prev) => ({ ...prev, images: firstError }));
  }

  function removeShopImage(id: string) {
    setShopImages((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target) revokePreviewUrl(target.previewUrl);
      return prev.filter((item) => item.id !== id);
    });
    setFieldErrors((prev) => ({ ...prev, images: undefined }));
  }

  function handleProofImageChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    const err = validateImageFile(file);
    if (err) {
      setFieldErrors((prev) => ({
        ...prev,
        ownershipProofImage: `${file.name}: ${err}`,
      }));
      return;
    }

    if (proofImage) {
      revokePreviewUrl(proofImage.previewUrl);
    }

    const previewUrl = URL.createObjectURL(file);
    previewUrlsRef.current.add(previewUrl);
    setProofImage({
      id: `${file.name}-${file.size}-${Date.now()}`,
      file,
      previewUrl,
    });
    setFieldErrors((prev) => ({ ...prev, ownershipProofImage: undefined }));
  }

  function removeProofImage() {
    if (proofImage) {
      revokePreviewUrl(proofImage.previewUrl);
      setProofImage(null);
    }
    setFieldErrors((prev) => ({ ...prev, ownershipProofImage: undefined }));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;

    const payload = {
      shopName,
      address,
      instagram,
      ownerName,
      contact,
      privacyAgreed,
      images: shopImages.map((item) => item.file),
      ownershipProofImage: proofImage?.file ?? null,
      genreIds: Array.from(selectedGenreIds),
    };

    const errors = validateShopRegisterRequest(payload);
    setFieldErrors(errors);
    setSubmitError(null);

    if (Object.keys(errors).length > 0) {
      return;
    }

    setSubmitting(true);
    try {
      const result = await createShopRegisterRequest(apiClient, payload);
      if (result.ok) {
        resetForm();
        onSuccess(
          result.message ||
            "매장 등록 요청이 접수되었습니다. 검토 후 안내해 드리겠습니다.",
        );
        onClose();
        return;
      }

      if (result.authExpired) {
        onClose();
        router.push(`/auth/login?next=${encodeURIComponent("/")}`);
        return;
      }

      setSubmitError(result.message);
    } finally {
      setSubmitting(false);
    }
  }

  // 비로그인 상태: 로그인 필요 안내 모달
  if (!user) {
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 px-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="shop-request-login-title"
      >
        <div className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-xl">
          <div className="flex items-start justify-between gap-2">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--vintly-accent-tint)] text-[var(--vintly-accent)]">
              <Lock className="h-5 w-5" />
            </div>
            <button
              type="button"
              onClick={handleClose}
              aria-label="닫기"
              className="rounded-full p-1.5 text-[var(--vintly-ink-muted)] transition hover:bg-[var(--vintly-surface)] hover:text-[var(--vintly-ink)]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <h2
            id="shop-request-login-title"
            className="mt-4 text-lg font-extrabold text-[var(--vintly-ink)]"
          >
            로그인이 필요합니다
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[var(--vintly-ink-secondary)]">
            매장 등록 요청은 로그인한 회원만 신청할 수 있습니다. 로그인 후 빈티지
            샵 정보를 남겨주세요.
          </p>

          <div className="mt-6 flex gap-2">
            <button
              type="button"
              onClick={handleClose}
              className="flex-1 rounded-xl border border-[var(--vintly-border)] py-2.5 text-sm font-bold text-[var(--vintly-ink-secondary)] transition hover:bg-[var(--vintly-surface)]"
            >
              닫기
            </button>
            <Link
              href={`/auth/login?next=${encodeURIComponent("/")}`}
              onClick={onClose}
              className="flex flex-1 items-center justify-center rounded-xl bg-[var(--vintly-dark-tag)] py-2.5 text-sm font-bold text-white transition hover:opacity-90"
            >
              로그인하기
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const remainingShopPhotoSlots = Math.max(
    0,
    MAX_SHOP_REQUEST_IMAGE_COUNT - shopImages.length,
  );

  // 로그인 상태: 매장 등록 요청 폼 모달
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 px-4 py-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="shop-request-form-title"
    >
      <div className="flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-3xl bg-white shadow-xl">
        {/* 헤더 */}
        <div className="flex items-start justify-between gap-3 border-b border-[var(--vintly-border)] px-6 py-5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-[var(--vintly-accent-tint)] text-[var(--vintly-accent)]">
              <Store className="h-4 w-4" />
            </span>
            <div>
              <h2
                id="shop-request-form-title"
                className="text-lg font-extrabold text-[var(--vintly-ink)]"
              >
                매장 등록 요청
              </h2>
              <p className="text-xs text-[var(--vintly-ink-secondary)]">
                관리자 확인 후 빈틀리 빈티지 샵 지도에 등록해 드립니다.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="닫기"
            disabled={submitting}
            className="rounded-full p-1.5 text-[var(--vintly-ink-muted)] transition hover:bg-[var(--vintly-surface)] hover:text-[var(--vintly-ink)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* 스크롤 본문 */}
        <form
          onSubmit={handleSubmit}
          noValidate
          className="flex-1 overflow-y-auto px-6 py-5"
        >
          <div className="space-y-4">
            {/* 매장명 */}
            <div>
              <label
                htmlFor="req-shop-name"
                className="mb-1.5 block text-xs font-bold text-[var(--vintly-ink-secondary)]"
              >
                매장명 <span className="text-[var(--vintly-danger)]">*</span>
              </label>
              <input
                id="req-shop-name"
                type="text"
                maxLength={MAX_SHOP_NAME_LENGTH}
                value={shopName}
                onChange={(e) => {
                  setShopName(e.target.value);
                  if (fieldErrors.shopName) {
                    setFieldErrors((prev) => ({ ...prev, shopName: undefined }));
                  }
                }}
                disabled={submitting}
                placeholder="예: 라이저버브"
                aria-invalid={Boolean(fieldErrors.shopName)}
                className="w-full rounded-xl border border-[var(--vintly-border)] bg-[var(--vintly-surface)] px-3.5 py-2.5 text-sm text-[var(--vintly-ink)] placeholder:text-[var(--vintly-ink-muted)] transition outline-none focus:border-[var(--vintly-accent)] focus:bg-white"
              />
              {fieldErrors.shopName ? (
                <p className="mt-1 text-xs font-medium text-[var(--vintly-danger)]">
                  {fieldErrors.shopName}
                </p>
              ) : null}
            </div>

            {/* 주소 */}
            <div>
              <label
                htmlFor="req-shop-address"
                className="mb-1.5 block text-xs font-bold text-[var(--vintly-ink-secondary)]"
              >
                주소 <span className="text-[var(--vintly-danger)]">*</span>
              </label>
              <input
                id="req-shop-address"
                type="text"
                maxLength={MAX_SHOP_ADDRESS_LENGTH}
                value={address}
                onChange={(e) => {
                  setAddress(e.target.value);
                  if (fieldErrors.address) {
                    setFieldErrors((prev) => ({ ...prev, address: undefined }));
                  }
                }}
                disabled={submitting}
                placeholder="예: 서울 마포구 월드컵로11길 44 1층"
                aria-invalid={Boolean(fieldErrors.address)}
                className="w-full rounded-xl border border-[var(--vintly-border)] bg-[var(--vintly-surface)] px-3.5 py-2.5 text-sm text-[var(--vintly-ink)] placeholder:text-[var(--vintly-ink-muted)] transition outline-none focus:border-[var(--vintly-accent)] focus:bg-white"
              />
              {fieldErrors.address ? (
                <p className="mt-1 text-xs font-medium text-[var(--vintly-danger)]">
                  {fieldErrors.address}
                </p>
              ) : null}
            </div>

            {/* 인스타그램 (선택) */}
            <div>
              <label
                htmlFor="req-shop-instagram"
                className="mb-1.5 block text-xs font-bold text-[var(--vintly-ink-secondary)]"
              >
                인스타그램{" "}
                <span className="font-medium text-[var(--vintly-ink-muted)]">
                  (선택)
                </span>
              </label>
              <input
                id="req-shop-instagram"
                type="text"
                maxLength={MAX_SHOP_INSTAGRAM_LENGTH}
                value={instagram}
                onChange={(e) => {
                  setInstagram(e.target.value);
                  if (fieldErrors.instagram) {
                    setFieldErrors((prev) => ({
                      ...prev,
                      instagram: undefined,
                    }));
                  }
                }}
                disabled={submitting}
                placeholder="예: @riseabove_kr 또는 인스타그램 URL"
                aria-invalid={Boolean(fieldErrors.instagram)}
                className="w-full rounded-xl border border-[var(--vintly-border)] bg-[var(--vintly-surface)] px-3.5 py-2.5 text-sm text-[var(--vintly-ink)] placeholder:text-[var(--vintly-ink-muted)] transition outline-none focus:border-[var(--vintly-accent)] focus:bg-white"
              />
              {fieldErrors.instagram ? (
                <p className="mt-1 text-xs font-medium text-[var(--vintly-danger)]">
                  {fieldErrors.instagram}
                </p>
              ) : (
                <p className="mt-1 text-[11.5px] text-[var(--vintly-ink-muted)]">
                  인스타그램 계정이 없으면 비워두고 신청하실 수 있습니다.
                </p>
              )}
            </div>

            {/* 매장 장르 (선택, 최대 3개) */}
            {availableGenres.length > 0 ? (
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-xs font-bold text-[var(--vintly-ink-secondary)]">
                    매장 장르{" "}
                    <span className="font-medium text-[var(--vintly-ink-muted)]">
                      (선택 · 최대 {MAX_SHOP_GENRE_COUNT}개)
                    </span>
                  </span>
                  <span
                    className={`text-xs font-extrabold tabular-nums ${
                      selectedGenreIds.size > 0
                        ? "text-[var(--vintly-accent)]"
                        : "text-[var(--vintly-ink-muted)]"
                    }`}
                  >
                    {selectedGenreIds.size} / {MAX_SHOP_GENRE_COUNT}
                  </span>
                </div>
                <div
                  role="group"
                  aria-label="매장 장르 선택"
                  className="flex flex-wrap gap-1.5"
                >
                  {availableGenres.map((genre) => {
                    const selected = selectedGenreIds.has(genre.genreId);
                    const disabledByLimit =
                      !selected &&
                      selectedGenreIds.size >= MAX_SHOP_GENRE_COUNT;
                    return (
                      <button
                        key={genre.genreId}
                        type="button"
                        onClick={() => toggleGenre(genre.genreId)}
                        disabled={submitting || disabledByLimit}
                        aria-pressed={selected}
                        className={`cursor-pointer rounded-full border px-3 py-1.5 text-xs font-bold transition active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 ${
                          selected
                            ? "border-[var(--vintly-accent)] bg-[var(--vintly-accent)] text-white"
                            : "border-[var(--vintly-border)] bg-[var(--vintly-surface)] text-[var(--vintly-ink-secondary)] hover:bg-[var(--vintly-surface-muted)]"
                        }`}
                      >
                        {genre.name}
                      </button>
                    );
                  })}
                </div>
                {fieldErrors.genreIds ? (
                  <p className="mt-1 text-xs font-medium text-[var(--vintly-danger)]">
                    {fieldErrors.genreIds}
                  </p>
                ) : selectedGenreIds.size >= MAX_SHOP_GENRE_COUNT ? (
                  <p className="mt-1 text-[11px] text-[var(--vintly-ink-muted)]">
                    최대 {MAX_SHOP_GENRE_COUNT}개까지 선택할 수 있습니다. 다른 장르를
                    선택하려면 기존 선택을 해제해 주세요.
                  </p>
                ) : null}
              </div>
            ) : null}

            {/* 대표님 이름 & 연락처 */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="req-owner-name"
                  className="mb-1.5 block text-xs font-bold text-[var(--vintly-ink-secondary)]"
                >
                  대표님 이름{" "}
                  <span className="text-[var(--vintly-danger)]">*</span>
                </label>
                <input
                  id="req-owner-name"
                  type="text"
                  maxLength={MAX_OWNER_NAME_LENGTH}
                  value={ownerName}
                  onChange={(e) => {
                    setOwnerName(e.target.value);
                    if (fieldErrors.ownerName) {
                      setFieldErrors((prev) => ({
                        ...prev,
                        ownerName: undefined,
                      }));
                    }
                  }}
                  disabled={submitting}
                  placeholder="예: 홍길동"
                  aria-invalid={Boolean(fieldErrors.ownerName)}
                  className="w-full rounded-xl border border-[var(--vintly-border)] bg-[var(--vintly-surface)] px-3.5 py-2.5 text-sm text-[var(--vintly-ink)] placeholder:text-[var(--vintly-ink-muted)] transition outline-none focus:border-[var(--vintly-accent)] focus:bg-white"
                />
                {fieldErrors.ownerName ? (
                  <p className="mt-1 text-xs font-medium text-[var(--vintly-danger)]">
                    {fieldErrors.ownerName}
                  </p>
                ) : null}
              </div>

              <div>
                <label
                  htmlFor="req-contact"
                  className="mb-1.5 block text-xs font-bold text-[var(--vintly-ink-secondary)]"
                >
                  연락처 <span className="text-[var(--vintly-danger)]">*</span>
                </label>
                <input
                  id="req-contact"
                  type="tel"
                  maxLength={MAX_CONTACT_LENGTH}
                  value={contact}
                  onChange={(e) => {
                    setContact(e.target.value);
                    if (fieldErrors.contact) {
                      setFieldErrors((prev) => ({
                        ...prev,
                        contact: undefined,
                      }));
                    }
                  }}
                  disabled={submitting}
                  placeholder="예: 010-1234-5678"
                  aria-invalid={Boolean(fieldErrors.contact)}
                  className="w-full rounded-xl border border-[var(--vintly-border)] bg-[var(--vintly-surface)] px-3.5 py-2.5 text-sm text-[var(--vintly-ink)] placeholder:text-[var(--vintly-ink-muted)] transition outline-none focus:border-[var(--vintly-accent)] focus:bg-white"
                />
                {fieldErrors.contact ? (
                  <p className="mt-1 text-xs font-medium text-[var(--vintly-danger)]">
                    {fieldErrors.contact}
                  </p>
                ) : null}
              </div>
            </div>

            {/* 매장 사진 (필수, 1~10장) */}
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-xs font-bold text-[var(--vintly-ink-secondary)]">
                  매장 사진 <span className="text-[var(--vintly-danger)]">*</span>{" "}
                  <span className="font-medium text-[var(--vintly-ink-muted)]">
                    (최소 1장 ~ 최대 {MAX_SHOP_REQUEST_IMAGE_COUNT}장)
                  </span>
                </span>
                <span className="text-xs font-extrabold tabular-nums text-[var(--vintly-accent)]">
                  {shopImages.length} / {MAX_SHOP_REQUEST_IMAGE_COUNT}
                </span>
              </div>

              <input
                ref={shopImagesInputRef}
                type="file"
                accept=".jpg,.jpeg,.png,.webp,.gif,image/jpeg,image/png,image/webp,image/gif"
                multiple
                onChange={handleShopImagesChange}
                disabled={submitting || remainingShopPhotoSlots === 0}
                className="hidden"
              />

              <button
                type="button"
                onClick={() => shopImagesInputRef.current?.click()}
                disabled={submitting || remainingShopPhotoSlots === 0}
                className={`flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed px-4 py-3 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-45 ${
                  fieldErrors.images
                    ? "border-[var(--vintly-danger)] bg-[#FDF3F2]/60 text-[var(--vintly-danger)]"
                    : "border-[var(--vintly-border)] bg-[var(--vintly-surface)] text-[var(--vintly-ink)] hover:border-[var(--vintly-accent)] hover:bg-[var(--vintly-accent-tint)]/50"
                }`}
              >
                <ImagePlus className="h-4 w-4 text-[var(--vintly-accent)]" />
                <span>
                  {remainingShopPhotoSlots === 0
                    ? `최대 ${MAX_SHOP_REQUEST_IMAGE_COUNT}장까지 첨부되었습니다`
                    : `매장 사진 추가하기 (${remainingShopPhotoSlots}장 더 가능)`}
                </span>
              </button>
              <p className="mt-1 text-[11px] text-[var(--vintly-ink-muted)]">
                매장 외관·내부·상품 사진 등 · JPG/PNG/WebP/GIF · 장당 10MB 이하
              </p>

              {fieldErrors.images ? (
                <p className="mt-1 text-xs font-medium text-[var(--vintly-danger)]">
                  {fieldErrors.images}
                </p>
              ) : null}

              {shopImages.length > 0 ? (
                <div className="mt-2.5 grid grid-cols-4 gap-2 sm:grid-cols-5">
                  {shopImages.map((item, idx) => (
                    <div
                      key={item.id}
                      className="relative aspect-square overflow-hidden rounded-xl border border-[var(--vintly-border)] bg-[var(--vintly-surface)]"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={item.previewUrl}
                        alt={`매장 사진 ${idx + 1}`}
                        className="h-full w-full object-cover"
                      />
                      {idx === 0 ? (
                        <span className="absolute bottom-1 left-1 rounded-full bg-[var(--vintly-dark-tag)]/85 px-1.5 py-0.5 text-[10px] font-bold text-white">
                          대표
                        </span>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => removeShopImage(item.id)}
                        aria-label={`매장 사진 ${idx + 1} 삭제`}
                        disabled={submitting}
                        className="absolute top-1 right-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/65 text-white transition hover:bg-black/85"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>

            {/* 대표 소유 확인 사진 (선택, 1장) */}
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-xs font-bold text-[var(--vintly-ink-secondary)]">
                  대표 소유 확인 사진{" "}
                  <span className="font-medium text-[var(--vintly-ink-muted)]">
                    (선택 · 최대 1장)
                  </span>
                </span>
                <span className="text-xs font-semibold tabular-nums text-[var(--vintly-ink-muted)]">
                  {proofImage ? "1 / 1" : "0 / 1"}
                </span>
              </div>

              <input
                ref={proofImageInputRef}
                type="file"
                accept=".jpg,.jpeg,.png,.webp,.gif,image/jpeg,image/png,image/webp,image/gif"
                onChange={handleProofImageChange}
                disabled={submitting}
                className="hidden"
              />

              {proofImage ? (
                <div className="flex items-center gap-3 rounded-2xl border border-[var(--vintly-border)] bg-[var(--vintly-surface)] p-2.5">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={proofImage.previewUrl}
                    alt="대표 소유 확인 사진 미리보기"
                    className="h-14 w-14 shrink-0 rounded-xl object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-bold text-[var(--vintly-ink)]">
                      {proofImage.file.name}
                    </p>
                    <button
                      type="button"
                      onClick={() => proofImageInputRef.current?.click()}
                      disabled={submitting}
                      className="mt-1 text-[11px] font-semibold text-[var(--vintly-accent)] hover:underline"
                    >
                      다른 사진으로 변경
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={removeProofImage}
                    aria-label="대표 소유 확인 사진 삭제"
                    disabled={submitting}
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-[var(--vintly-ink-secondary)] transition hover:text-[var(--vintly-danger)]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => proofImageInputRef.current?.click()}
                  disabled={submitting}
                  className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed border-[var(--vintly-border)] bg-[var(--vintly-surface)] px-4 py-3 text-xs font-bold text-[var(--vintly-ink-secondary)] transition hover:border-[var(--vintly-accent)] hover:bg-[var(--vintly-accent-tint)]/50 hover:text-[var(--vintly-ink)]"
                >
                  <ShieldCheck className="h-4 w-4 text-[var(--vintly-accent)]" />
                  <span>소유 확인 사진 첨부하기 (선택)</span>
                </button>
              )}
              <p className="mt-1 text-[11px] text-[var(--vintly-ink-muted)]">
                사업자등록증, 명함, 매장 인증 사진 등 대표님 소유 확인에 도움이 되는
                사진을 첨부해 주세요. (주민등록번호 등 민감정보는 가려주세요)
              </p>

              {fieldErrors.ownershipProofImage ? (
                <p className="mt-1 text-xs font-medium text-[var(--vintly-danger)]">
                  {fieldErrors.ownershipProofImage}
                </p>
              ) : null}
            </div>

            {/* 개인정보 수집·이용 동의 */}
            <div
              className={`overflow-hidden rounded-2xl border bg-white transition ${
                fieldErrors.privacyAgreed
                  ? "border-[var(--vintly-danger)]"
                  : privacyAgreed
                    ? "border-[var(--vintly-accent)]"
                    : "border-[var(--vintly-border)]"
              }`}
            >
              <div className="flex items-center justify-between gap-2 px-4 py-3">
                <label className="flex flex-1 cursor-pointer items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={privacyAgreed}
                    onChange={(e) => {
                      setPrivacyAgreed(e.target.checked);
                      if (fieldErrors.privacyAgreed) {
                        setFieldErrors((prev) => ({
                          ...prev,
                          privacyAgreed: undefined,
                        }));
                      }
                    }}
                    disabled={submitting}
                    className="h-4 w-4 shrink-0 rounded accent-[var(--vintly-accent)]"
                  />
                  <span className="text-xs font-bold text-[var(--vintly-ink)]">
                    <span className="text-[var(--vintly-accent)]">[필수]</span>{" "}
                    개인정보 수집·이용에 동의합니다.
                  </span>
                </label>
                <button
                  type="button"
                  onClick={() => setPrivacyGuideOpen((prev) => !prev)}
                  aria-expanded={privacyGuideOpen}
                  className="inline-flex shrink-0 items-center gap-0.5 text-[11px] font-semibold text-[var(--vintly-ink-muted)] hover:text-[var(--vintly-ink)]"
                >
                  <span>{privacyGuideOpen ? "접기" : "안내 보기"}</span>
                  {privacyGuideOpen ? (
                    <ChevronUp className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>

              {privacyGuideOpen ? (
                <div className="border-t border-[var(--vintly-border)] bg-[var(--vintly-surface)]/75 px-4 py-3 text-[11.5px] leading-relaxed text-[var(--vintly-ink-secondary)]">
                  <ul className="space-y-1">
                    <li>
                      <strong className="text-[var(--vintly-ink)]">
                        수집 항목:
                      </strong>{" "}
                      대표님 이름, 연락처, (선택) 대표 소유 확인 사진 및 신청 회원
                      식별 정보
                    </li>
                    <li>
                      <strong className="text-[var(--vintly-ink)]">
                        수집·이용 목적:
                      </strong>{" "}
                      빈티지 매장 등록 요청 검토, 대표 소유·사실 확인 및 등록 진행
                      안내 연락
                    </li>
                    <li>
                      <strong className="text-[var(--vintly-ink)]">
                        보유 및 이용 기간:
                      </strong>{" "}
                      요청 처리 완료(승인·반려) 후 3개월 보관 후 지체 없이 파기
                      (관계 법령에 따라 보존이 필요한 경우 해당 기간 보관)
                    </li>
                    <li>
                      <strong className="text-[var(--vintly-ink)]">
                        동의 거부 권리:
                      </strong>{" "}
                      동의를 거부할 권리가 있으나, 미동의 시 매장 등록 요청 접수가
                      제한됩니다.
                    </li>
                  </ul>
                  <a
                    href={PRIVACY_POLICY_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 inline-flex items-center gap-1 font-semibold text-[var(--vintly-accent)] underline underline-offset-2"
                  >
                    <span>개인정보처리방침 전문 보기</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              ) : null}
            </div>
            {fieldErrors.privacyAgreed ? (
              <p className="-mt-2 text-xs font-medium text-[var(--vintly-danger)]">
                {fieldErrors.privacyAgreed}
              </p>
            ) : null}

            {submitError ? (
              <p
                role="alert"
                className="rounded-xl bg-[#FDF3F2] px-3.5 py-2.5 text-xs font-medium text-[var(--vintly-danger)]"
              >
                {submitError}
              </p>
            ) : null}
          </div>

          <div className="mt-5 flex gap-2 pt-1">
            <button
              type="button"
              onClick={handleClose}
              disabled={submitting}
              className="flex-1 rounded-xl border border-[var(--vintly-border)] py-3 text-sm font-bold text-[var(--vintly-ink-secondary)] transition hover:bg-[var(--vintly-surface)]"
            >
              취소
            </button>
            <button
              type="submit"
              disabled={submitting || !privacyAgreed}
              className="flex-1 rounded-xl bg-[var(--vintly-dark-tag)] py-3 text-sm font-bold text-white transition hover:opacity-90 disabled:opacity-40"
            >
              {submitting ? "요청 접수 중..." : "매장 등록 요청하기"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
