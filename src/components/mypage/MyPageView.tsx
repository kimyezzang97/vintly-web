"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Camera,
  ChevronRight,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Flag,
  ImagePlus,
  KeyRound,
  Lock,
  MessageSquareText,
  ShieldBan,
  ShieldCheck,
  Trash2,
  UserPen,
  X,
} from "lucide-react";
import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { PageHeader, StitchedDarkCard } from "@/components/ui/VintlyPrimitives";
import { apiClient, useAuth } from "@/lib/auth/authStore";
import { checkNicknameAvailable } from "@/lib/auth/authService";
import {
  PRIVACY_POLICY_URL,
  TERMS_OF_SERVICE_URL,
} from "@/lib/legal/legalLinks";
import {
  deleteMyProfileImage,
  MAX_BIO_LENGTH,
  updateMyBio,
  updateMyNickname,
  updateMyPassword,
  updateMyProfileImage,
  withdrawMyAccount,
} from "@/lib/member/memberService";
import {
  MAX_NICKNAME_LENGTH,
  MAX_PASSWORD_LENGTH,
  validateImageFile,
  validateNickname,
  validatePassword,
} from "@/lib/validation/validators";

type ActiveModal =
  | "profileImage"
  | "bio"
  | "nickname"
  | "password"
  | "withdraw"
  | "inquiryLogin"
  | null;

export function MyPageView() {
  const router = useRouter();
  const { user, ready, refreshUser, logout, clearLocalSession } = useAuth();

  const [activeModal, setActiveModal] = useState<ActiveModal>(null);
  const [loggingOut, setLoggingOut] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // 프로필 사진 변경 상태
  const profileFileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedProfileFile, setSelectedProfileFile] = useState<File | null>(
    null,
  );
  const [profilePreviewUrl, setProfilePreviewUrl] = useState<string | null>(
    null,
  );
  const [profileImageError, setProfileImageError] = useState<string | null>(
    null,
  );
  const [savingProfileImage, setSavingProfileImage] = useState(false);

  // 한 줄 소개 변경 상태
  const [nextBio, setNextBio] = useState("");
  const [bioError, setBioError] = useState<string | null>(null);
  const [savingBio, setSavingBio] = useState(false);

  // 닉네임 변경 상태
  const [nextNickname, setNextNickname] = useState("");
  const [nicknameError, setNicknameError] = useState<string | null>(null);
  const [savingNickname, setSavingNickname] = useState(false);

  // 비밀번호 변경 상태
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [savingPassword, setSavingPassword] = useState(false);

  // 회원탈퇴 상태
  const [withdrawPassword, setWithdrawPassword] = useState("");
  const [withdrawConfirmText, setWithdrawConfirmText] = useState("");
  const [withdrawError, setWithdrawError] = useState<string | null>(null);
  const [withdrawing, setWithdrawing] = useState(false);

  const isKakaoOnly = user?.authProvider === "KAKAO";
  const displayEmail = user?.email?.endsWith("@vintly.social")
    ? "카카오 계정"
    : user?.email ?? "";

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    return () => {
      if (profilePreviewUrl) {
        URL.revokeObjectURL(profilePreviewUrl);
      }
    };
  }, [profilePreviewUrl]);

  function clearSelectedProfileFile() {
    if (profilePreviewUrl) {
      URL.revokeObjectURL(profilePreviewUrl);
    }
    setSelectedProfileFile(null);
    setProfilePreviewUrl(null);
    setProfileImageError(null);
  }

  function openProfileImageModal() {
    clearSelectedProfileFile();
    setActiveModal("profileImage");
  }

  function closeProfileImageModal() {
    if (savingProfileImage) return;
    clearSelectedProfileFile();
    setActiveModal(null);
  }

  function handleProfileFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    const err = validateImageFile(file);
    if (err) {
      setProfileImageError(err);
      return;
    }

    if (profilePreviewUrl) {
      URL.revokeObjectURL(profilePreviewUrl);
    }
    setSelectedProfileFile(file);
    setProfilePreviewUrl(URL.createObjectURL(file));
    setProfileImageError(null);
  }

  async function handleSaveProfileImage() {
    if (!selectedProfileFile || savingProfileImage) return;
    setSavingProfileImage(true);
    setProfileImageError(null);
    try {
      const res = await updateMyProfileImage(apiClient, selectedProfileFile);
      if (res.ok) {
        await refreshUser();
        clearSelectedProfileFile();
        setActiveModal(null);
        setToast(res.message);
        return;
      }
      if (res.authExpired) {
        router.replace("/auth/login?next=%2Fmypage");
        return;
      }
      setProfileImageError(res.message);
    } finally {
      setSavingProfileImage(false);
    }
  }

  async function handleDeleteProfileImage() {
    if (savingProfileImage) return;
    setSavingProfileImage(true);
    setProfileImageError(null);
    try {
      const res = await deleteMyProfileImage(apiClient);
      if (res.ok) {
        await refreshUser();
        clearSelectedProfileFile();
        setActiveModal(null);
        setToast(res.message);
        return;
      }
      if (res.authExpired) {
        router.replace("/auth/login?next=%2Fmypage");
        return;
      }
      setProfileImageError(res.message);
    } finally {
      setSavingProfileImage(false);
    }
  }

  function openBioModal() {
    setNextBio(user?.bio ?? "");
    setBioError(null);
    setActiveModal("bio");
  }

  function openNicknameModal() {
    setNextNickname(user?.nickname ?? "");
    setNicknameError(null);
    setActiveModal("nickname");
  }

  function openPasswordModal() {
    setCurrentPassword("");
    setNewPassword("");
    setConfirmNewPassword("");
    setShowCurrentPw(false);
    setShowNewPw(false);
    setPasswordError(null);
    setActiveModal("password");
  }

  function openWithdrawModal() {
    setWithdrawPassword("");
    setWithdrawConfirmText("");
    setWithdrawError(null);
    setActiveModal("withdraw");
  }

  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await logout();
      router.push("/");
    } finally {
      setLoggingOut(false);
    }
  }

  async function handleBioSubmit(e: FormEvent) {
    e.preventDefault();
    if (savingBio) return;
    const trimmed = nextBio.trim();
    if (trimmed.length > MAX_BIO_LENGTH) {
      setBioError(`한 줄 소개는 ${MAX_BIO_LENGTH}자 이하로 입력해 주세요.`);
      return;
    }
    setSavingBio(true);
    setBioError(null);
    try {
      const res = await updateMyBio(apiClient, trimmed);
      if (res.ok) {
        await refreshUser();
        setActiveModal(null);
        setToast(res.message);
        return;
      }
      if (res.authExpired) {
        router.replace("/auth/login?next=%2Fmypage");
        return;
      }
      setBioError(res.message);
    } finally {
      setSavingBio(false);
    }
  }

  async function handleNicknameSubmit(e: FormEvent) {
    e.preventDefault();
    if (savingNickname) return;

    const trimmed = nextNickname.trim();
    if (user && trimmed === user.nickname) {
      setNicknameError("현재와 동일한 닉네임입니다.");
      return;
    }

    const err = validateNickname(trimmed);
    if (err) {
      setNicknameError(err);
      return;
    }

    setSavingNickname(true);
    setNicknameError(null);
    try {
      const check = await checkNicknameAvailable(apiClient, trimmed);
      if (check.status !== "available") {
        setNicknameError(check.message);
        return;
      }

      const res = await updateMyNickname(apiClient, trimmed);
      if (res.ok) {
        await refreshUser();
        setActiveModal(null);
        setToast(res.message);
        return;
      }
      if (res.authExpired) {
        router.replace("/auth/login?next=%2Fmypage");
        return;
      }
      setNicknameError(res.message);
    } finally {
      setSavingNickname(false);
    }
  }

  async function handlePasswordSubmit(e: FormEvent) {
    e.preventDefault();
    if (savingPassword) return;

    if (!currentPassword) {
      setPasswordError("현재 비밀번호를 입력해 주세요.");
      return;
    }
    const newPwErr = validatePassword(newPassword);
    if (newPwErr) {
      setPasswordError(newPwErr);
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPasswordError("새 비밀번호가 일치하지 않습니다.");
      return;
    }
    if (newPassword === currentPassword) {
      setPasswordError("현재 비밀번호와 다른 새 비밀번호를 입력해 주세요.");
      return;
    }

    setSavingPassword(true);
    setPasswordError(null);
    try {
      const res = await updateMyPassword(apiClient, {
        currentPassword,
        newPassword,
      });
      if (res.ok) {
        // 백엔드가 기존 refresh 토큰을 폐기하므로 로컬 세션 정리 후 재로그인 안내
        clearLocalSession();
        setActiveModal(null);
        router.replace("/auth/login");
        return;
      }
      if (res.authExpired) {
        clearLocalSession();
        router.replace("/auth/login?next=%2Fmypage");
        return;
      }
      setPasswordError(res.message);
    } finally {
      setSavingPassword(false);
    }
  }

  async function handleWithdrawSubmit(e: FormEvent) {
    e.preventDefault();
    if (withdrawing) return;

    if (isKakaoOnly) {
      if (withdrawConfirmText.trim() !== "탈퇴") {
        setWithdrawError("확인을 위해 '탈퇴'를 정확히 입력해 주세요.");
        return;
      }
    } else if (!withdrawPassword) {
      setWithdrawError("현재 비밀번호를 입력해 주세요.");
      return;
    }

    setWithdrawing(true);
    setWithdrawError(null);
    try {
      const res = await withdrawMyAccount(
        apiClient,
        isKakaoOnly ? "" : withdrawPassword,
      );
      if (res.ok) {
        clearLocalSession();
        setActiveModal(null);
        router.replace("/");
        return;
      }
      if (res.authExpired) {
        clearLocalSession();
        router.replace("/auth/login?next=%2Fmypage");
        return;
      }
      setWithdrawError(res.message);
    } finally {
      setWithdrawing(false);
    }
  }

  const supportCard = (
    <section>
      <h2 className="mb-2 px-1 text-xs font-extrabold tracking-wide text-[var(--vintly-ink-muted)]">
        고객 지원
      </h2>
      <div className="overflow-hidden rounded-[22px] bg-[var(--vintly-surface)] divide-y divide-[var(--vintly-border)]/70">
        {user ? (
          <Link
            href="/mypage/inquiries"
            className="flex items-center justify-between px-4 py-3.5 text-sm font-bold text-[var(--vintly-ink)] transition hover:bg-[var(--vintly-surface-muted)]/70"
          >
            <span className="flex items-center gap-3">
              <MessageSquareText className="h-4 w-4 text-[var(--vintly-accent)]" />
              요청 · 문의하기
            </span>
            <ChevronRight className="h-4 w-4 text-[var(--vintly-ink-muted)]" />
          </Link>
        ) : (
          <button
            type="button"
            onClick={() => setActiveModal("inquiryLogin")}
            className="flex w-full cursor-pointer items-center justify-between px-4 py-3.5 text-left text-sm font-bold text-[var(--vintly-ink)] transition hover:bg-[var(--vintly-surface-muted)]/70"
          >
            <span className="flex items-center gap-3">
              <MessageSquareText className="h-4 w-4 text-[var(--vintly-accent)]" />
              요청 · 문의하기
            </span>
            <ChevronRight className="h-4 w-4 text-[var(--vintly-ink-muted)]" />
          </button>
        )}
      </div>
    </section>
  );

  const legalCard = (
    <section>
      <h2 className="mb-2 px-1 text-xs font-extrabold tracking-wide text-[var(--vintly-ink-muted)]">
        약관 및 정책
      </h2>
      <div className="overflow-hidden rounded-[22px] bg-[var(--vintly-surface)] divide-y divide-[var(--vintly-border)]/70">
        <a
          href={TERMS_OF_SERVICE_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-between px-4 py-3.5 text-sm font-bold text-[var(--vintly-ink)] transition hover:bg-[var(--vintly-surface-muted)]/70"
        >
          <span className="flex items-center gap-3">
            <FileText className="h-4 w-4 text-[var(--vintly-accent)]" />
            이용약관
          </span>
          <ExternalLink className="h-4 w-4 text-[var(--vintly-ink-muted)]" />
        </a>
        <a
          href={PRIVACY_POLICY_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-between px-4 py-3.5 text-sm font-bold text-[var(--vintly-ink)] transition hover:bg-[var(--vintly-surface-muted)]/70"
        >
          <span className="flex items-center gap-3">
            <ShieldCheck className="h-4 w-4 text-[var(--vintly-accent)]" />
            개인정보처리방침
          </span>
          <ExternalLink className="h-4 w-4 text-[var(--vintly-ink-muted)]" />
        </a>
      </div>
    </section>
  );

  return (
    <div className="mx-auto max-w-2xl pb-14 lg:px-6">
      <PageHeader title="마이" showWordmark={false} />

      <div className="space-y-6 px-5 lg:px-0">
        {!ready ? (
          <div className="space-y-4">
            <div className="h-[108px] animate-pulse rounded-[22px] bg-[var(--vintly-surface)]" />
            <div className="h-[112px] animate-pulse rounded-[22px] bg-[var(--vintly-surface)]" />
          </div>
        ) : user ? (
          <>
            {/* 시안4 다크 스티치 프로필 카드 */}
            <StitchedDarkCard>
              <div className="flex items-center gap-4 px-2 py-2">
                <button
                  type="button"
                  onClick={openProfileImageModal}
                  aria-label="프로필 사진 변경"
                  className="group relative shrink-0 cursor-pointer rounded-full focus:outline-none focus:ring-2 focus:ring-white/60"
                >
                  <UserAvatar
                    nickname={user.nickname}
                    profileImgPath={user.profileImgPath}
                    sizeClass="h-14 w-14"
                    textClass="text-xl"
                    tone="inverted"
                  />
                  <span className="absolute -right-0.5 -bottom-0.5 flex h-6 w-6 items-center justify-center rounded-full border-2 border-[var(--vintly-dark-tag)] bg-[var(--vintly-accent)] text-white transition group-hover:scale-105">
                    <Camera className="h-3 w-3" />
                  </span>
                </button>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="truncate text-lg font-extrabold">{user.nickname}</p>
                    {isKakaoOnly ? (
                      <span className="shrink-0 rounded-full bg-[#FEE500] px-2 py-0.5 text-[10px] font-extrabold text-[#191919]">
                        카카오
                      </span>
                    ) : null}
                  </div>
                  <p className="truncate text-xs text-[var(--vintly-dark-muted)]">
                    {displayEmail}
                  </p>
                  {user.bio ? (
                    <p className="mt-1 line-clamp-2 text-xs text-white/80">
                      {user.bio}
                    </p>
                  ) : null}
                </div>
                <Link
                  href={`/users/${user.memberId}`}
                  className="shrink-0 rounded-full bg-white/15 px-3 py-1.5 text-[11px] font-bold text-white transition hover:bg-white/25"
                >
                  내 피드
                </Link>
              </div>
            </StitchedDarkCard>

            {/* 그룹 1: 계정 설정 */}
            <section>
              <h2 className="mb-2 px-1 text-xs font-extrabold tracking-wide text-[var(--vintly-ink-muted)]">
                계정 설정
              </h2>
              <div className="overflow-hidden rounded-[22px] bg-[var(--vintly-surface)] divide-y divide-[var(--vintly-border)]/70">
                <button
                  type="button"
                  onClick={openProfileImageModal}
                  className="flex w-full items-center justify-between px-4 py-3.5 text-left text-sm font-bold text-[var(--vintly-ink)] transition hover:bg-[var(--vintly-surface-muted)]/70"
                >
                  <span className="flex items-center gap-3">
                    <Camera className="h-4 w-4 text-[var(--vintly-accent)]" />
                    프로필 사진 변경
                  </span>
                  <ChevronRight className="h-4 w-4 text-[var(--vintly-ink-muted)]" />
                </button>
                <button
                  type="button"
                  onClick={openBioModal}
                  className="flex w-full items-center justify-between px-4 py-3.5 text-left text-sm font-bold text-[var(--vintly-ink)] transition hover:bg-[var(--vintly-surface-muted)]/70"
                >
                  <span className="flex items-center gap-3">
                    <FileText className="h-4 w-4 text-[var(--vintly-accent)]" />
                    한 줄 소개 변경
                  </span>
                  <ChevronRight className="h-4 w-4 text-[var(--vintly-ink-muted)]" />
                </button>
                <button
                  type="button"
                  onClick={openNicknameModal}
                  className="flex w-full items-center justify-between px-4 py-3.5 text-left text-sm font-bold text-[var(--vintly-ink)] transition hover:bg-[var(--vintly-surface-muted)]/70"
                >
                  <span className="flex items-center gap-3">
                    <UserPen className="h-4 w-4 text-[var(--vintly-accent)]" />
                    닉네임 변경
                  </span>
                  <ChevronRight className="h-4 w-4 text-[var(--vintly-ink-muted)]" />
                </button>
                {!isKakaoOnly ? (
                  <button
                    type="button"
                    onClick={openPasswordModal}
                    className="flex w-full items-center justify-between px-4 py-3.5 text-left text-sm font-bold text-[var(--vintly-ink)] transition hover:bg-[var(--vintly-surface-muted)]/70"
                  >
                    <span className="flex items-center gap-3">
                      <KeyRound className="h-4 w-4 text-[var(--vintly-accent)]" />
                      비밀번호 변경
                    </span>
                    <ChevronRight className="h-4 w-4 text-[var(--vintly-ink-muted)]" />
                  </button>
                ) : null}
              </div>
            </section>

            {/* 그룹 2: 신고 및 차단 */}
            <section>
              <h2 className="mb-2 px-1 text-xs font-extrabold tracking-wide text-[var(--vintly-ink-muted)]">
                신고 및 차단
              </h2>
              <div className="overflow-hidden rounded-[22px] bg-[var(--vintly-surface)] divide-y divide-[var(--vintly-border)]/70">
                <Link
                  href="/mypage/reports"
                  className="flex items-center justify-between px-4 py-3.5 text-sm font-bold text-[var(--vintly-ink)] transition hover:bg-[var(--vintly-surface-muted)]/70"
                >
                  <span className="flex items-center gap-3">
                    <Flag className="h-4 w-4 text-[var(--vintly-accent)]" />
                    내 신고 내역
                  </span>
                  <ChevronRight className="h-4 w-4 text-[var(--vintly-ink-muted)]" />
                </Link>
                <Link
                  href="/mypage/blocks"
                  className="flex items-center justify-between px-4 py-3.5 text-sm font-bold text-[var(--vintly-ink)] transition hover:bg-[var(--vintly-surface-muted)]/70"
                >
                  <span className="flex items-center gap-3">
                    <ShieldBan className="h-4 w-4 text-[var(--vintly-accent)]" />
                    차단 관리
                  </span>
                  <ChevronRight className="h-4 w-4 text-[var(--vintly-ink-muted)]" />
                </Link>
              </div>
            </section>

            {/* 그룹 3: 고객 지원 */}
            {supportCard}

            {/* 그룹 4: 약관 및 정책 */}
            {legalCard}

            {/* 하단 로그아웃 | 회원탈퇴 */}
            <div className="flex items-center justify-center gap-4 pt-2 text-xs font-bold">
              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
                className="text-[var(--vintly-ink-secondary)] transition hover:text-[var(--vintly-ink)] disabled:opacity-50"
              >
                {loggingOut ? "로그아웃 중..." : "로그아웃"}
              </button>
              <span className="text-[var(--vintly-border)]" aria-hidden="true">
                |
              </span>
              <button
                type="button"
                onClick={openWithdrawModal}
                className="text-[var(--vintly-danger)] transition hover:opacity-80"
              >
                회원탈퇴
              </button>
            </div>
          </>
        ) : (
          <>
            <StitchedDarkCard>
              <div className="flex flex-col gap-4 px-2 py-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-4">
                  <div className="flex h-13 w-13 shrink-0 items-center justify-center rounded-full bg-white text-xl font-black text-[var(--vintly-dark-tag)]">
                    V
                  </div>
                  <div>
                    <p className="text-lg font-extrabold">로그인이 필요합니다</p>
                    <p className="text-xs text-[var(--vintly-dark-muted)]">
                      로그인하고 좋아요, 댓글, 커뮤니티 기능을 이용해 보세요.
                    </p>
                  </div>
                </div>
                <Link
                  href="/auth/login?next=/mypage"
                  className="inline-flex h-10 shrink-0 items-center justify-center rounded-full bg-white px-5 text-xs font-extrabold text-[var(--vintly-dark-tag)] transition hover:opacity-90"
                >
                  로그인하기
                </Link>
              </div>
            </StitchedDarkCard>

            {supportCard}

            {legalCard}
          </>
        )}
      </div>

      {/* 비로그인 요청·문의 로그인 안내 모달 */}
      {activeModal === "inquiryLogin" ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 px-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="inquiry-login-modal-title"
        >
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-2">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--vintly-accent-tint)] text-[var(--vintly-accent)]">
                <Lock className="h-5 w-5" />
              </div>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                aria-label="닫기"
                className="rounded-full p-1.5 text-[var(--vintly-ink-muted)] transition hover:bg-[var(--vintly-surface)] hover:text-[var(--vintly-ink)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <h2
              id="inquiry-login-modal-title"
              className="mt-4 text-lg font-extrabold text-[var(--vintly-ink)]"
            >
              로그인이 필요합니다
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[var(--vintly-ink-secondary)]">
              요청 · 문의하기 및 답변 확인은 로그인한 회원만 이용할 수 있습니다.
            </p>

            <div className="mt-6 flex gap-2">
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="flex-1 rounded-xl border border-[var(--vintly-border)] py-2.5 text-sm font-bold text-[var(--vintly-ink-secondary)] transition hover:bg-[var(--vintly-surface)]"
              >
                닫기
              </button>
              <Link
                href="/auth/login?next=%2Fmypage%2Finquiries"
                onClick={() => setActiveModal(null)}
                className="flex flex-1 items-center justify-center rounded-xl bg-[var(--vintly-dark-tag)] py-2.5 text-sm font-bold text-white transition hover:opacity-90"
              >
                로그인하기
              </Link>
            </div>
          </div>
        </div>
      ) : null}

      {/* 한 줄 소개 변경 모달 */}
      {activeModal === "bio" && user ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 px-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="bio-modal-title"
        >
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2
                id="bio-modal-title"
                className="text-lg font-extrabold text-[var(--vintly-ink)]"
              >
                한 줄 소개
              </h2>
              <button
                type="button"
                onClick={() => !savingBio && setActiveModal(null)}
                aria-label="닫기"
                className="rounded-full p-1 text-[var(--vintly-ink-muted)] hover:bg-[var(--vintly-surface)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mt-1 text-xs text-[var(--vintly-ink-secondary)]">
              피드 프로필에 표시되는 소개 문구입니다. 비워두고 저장하면 삭제됩니다.
            </p>
            <form onSubmit={handleBioSubmit} className="mt-4 space-y-3">
              <div>
                <textarea
                  rows={3}
                  maxLength={MAX_BIO_LENGTH}
                  value={nextBio}
                  onChange={(e) => setNextBio(e.target.value)}
                  disabled={savingBio}
                  placeholder="예: 아메카지와 워크웨어를 좋아하는 서울 빈티지 러버"
                  className="w-full resize-none rounded-xl border border-[var(--vintly-border)] bg-[var(--vintly-surface)] px-3.5 py-2.5 text-sm text-[var(--vintly-ink)] outline-none focus:border-[var(--vintly-accent)] focus:bg-white"
                />
                <p className="mt-1 text-right text-[11px] font-semibold tabular-nums text-[var(--vintly-ink-muted)]">
                  {nextBio.length} / {MAX_BIO_LENGTH}
                </p>
              </div>
              {bioError ? (
                <p className="text-xs font-medium text-[var(--vintly-danger)]">
                  {bioError}
                </p>
              ) : null}
              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  disabled={savingBio}
                  className="flex-1 rounded-xl border border-[var(--vintly-border)] py-2.5 text-sm font-bold text-[var(--vintly-ink-secondary)]"
                >
                  취소
                </button>
                <button
                  type="submit"
                  disabled={savingBio}
                  className="flex-1 rounded-xl bg-[var(--vintly-dark-tag)] py-2.5 text-sm font-bold text-white disabled:opacity-45"
                >
                  {savingBio ? "저장 중..." : "저장"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* 프로필 사진 변경 모달 */}
      {activeModal === "profileImage" && user ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 px-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="profile-image-modal-title"
        >
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2
                id="profile-image-modal-title"
                className="text-lg font-extrabold text-[var(--vintly-ink)]"
              >
                프로필 사진
              </h2>
              <button
                type="button"
                onClick={closeProfileImageModal}
                disabled={savingProfileImage}
                aria-label="닫기"
                className="rounded-full p-1 text-[var(--vintly-ink-muted)] hover:bg-[var(--vintly-surface)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 flex flex-col items-center">
              <UserAvatar
                nickname={user.nickname}
                profileImgPath={profilePreviewUrl ?? user.profileImgPath}
                sizeClass="h-28 w-28"
                textClass="text-3xl"
              />

              <input
                ref={profileFileInputRef}
                type="file"
                accept=".jpg,.jpeg,.png,.webp,.gif,image/jpeg,image/png,image/webp,image/gif"
                onChange={handleProfileFileChange}
                disabled={savingProfileImage}
                className="hidden"
              />

              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => profileFileInputRef.current?.click()}
                  disabled={savingProfileImage}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[var(--vintly-accent-tint)] px-4 py-2 text-xs font-extrabold text-[var(--vintly-accent)] transition hover:opacity-90 disabled:opacity-45"
                >
                  <ImagePlus className="h-3.5 w-3.5" />
                  <span>{selectedProfileFile ? "다른 사진 선택" : "사진 선택"}</span>
                </button>

                {user.profileImgPath ? (
                  <button
                    type="button"
                    onClick={handleDeleteProfileImage}
                    disabled={savingProfileImage}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--vintly-border)] px-3.5 py-2 text-xs font-bold text-[var(--vintly-danger)] transition hover:bg-[#FDF3F2] disabled:opacity-45"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>기본 이미지로 변경</span>
                  </button>
                ) : null}
              </div>

              <p className="mt-2.5 text-center text-[11.5px] text-[var(--vintly-ink-muted)]">
                JPG, PNG, WebP, GIF · 최대 10MB
              </p>
            </div>

            {profileImageError ? (
              <p className="mt-3 rounded-xl bg-[#FDF3F2] px-3 py-2 text-xs font-medium text-[var(--vintly-danger)]">
                {profileImageError}
              </p>
            ) : null}

            <div className="mt-5 flex gap-2">
              <button
                type="button"
                onClick={closeProfileImageModal}
                disabled={savingProfileImage}
                className="flex-1 rounded-xl border border-[var(--vintly-border)] py-2.5 text-sm font-bold text-[var(--vintly-ink-secondary)]"
              >
                취소
              </button>
              <button
                type="button"
                onClick={handleSaveProfileImage}
                disabled={savingProfileImage || !selectedProfileFile}
                className="flex-1 rounded-xl bg-[var(--vintly-dark-tag)] py-2.5 text-sm font-bold text-white disabled:opacity-40"
              >
                {savingProfileImage ? "저장 중..." : "저장"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* 닉네임 변경 모달 */}
      {activeModal === "nickname" ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 px-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="nickname-modal-title"
        >
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2
                id="nickname-modal-title"
                className="text-lg font-extrabold text-[var(--vintly-ink)]"
              >
                닉네임 변경
              </h2>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                aria-label="닫기"
                className="rounded-full p-1 text-[var(--vintly-ink-muted)] hover:bg-[var(--vintly-surface)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <p className="mt-2 rounded-xl bg-[var(--vintly-accent-tint)]/70 px-3 py-2 text-xs font-medium text-[var(--vintly-accent)]">
              닉네임은 변경 후 14일 동안 다시 변경할 수 없습니다.
            </p>

            <form onSubmit={handleNicknameSubmit} className="mt-4 space-y-3">
              <div>
                <label
                  htmlFor="mypage-nickname"
                  className="mb-1.5 block text-xs font-bold text-[var(--vintly-ink-secondary)]"
                >
                  새 닉네임
                </label>
                <input
                  id="mypage-nickname"
                  type="text"
                  maxLength={MAX_NICKNAME_LENGTH}
                  value={nextNickname}
                  onChange={(e) => {
                    setNextNickname(e.target.value.replace(/\s+/g, ""));
                    if (nicknameError) setNicknameError(null);
                  }}
                  placeholder="2~10자 한글/영문/숫자/_/-"
                  className="w-full rounded-xl border border-[var(--vintly-border)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--vintly-accent)]"
                />
              </div>

              {nicknameError ? (
                <p className="text-xs font-medium text-[var(--vintly-danger)]">
                  {nicknameError}
                </p>
              ) : null}

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  disabled={savingNickname}
                  className="flex-1 rounded-xl border border-[var(--vintly-border)] py-2.5 text-sm font-bold text-[var(--vintly-ink-secondary)]"
                >
                  취소
                </button>
                <button
                  type="submit"
                  disabled={savingNickname}
                  className="flex-1 rounded-xl bg-[var(--vintly-dark-tag)] py-2.5 text-sm font-bold text-white disabled:opacity-50"
                >
                  {savingNickname ? "변경 중..." : "변경하기"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* 비밀번호 변경 모달 */}
      {activeModal === "password" ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 px-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="password-modal-title"
        >
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2
                id="password-modal-title"
                className="text-lg font-extrabold text-[var(--vintly-ink)]"
              >
                비밀번호 변경
              </h2>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                aria-label="닫기"
                className="rounded-full p-1 text-[var(--vintly-ink-muted)] hover:bg-[var(--vintly-surface)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <p className="mt-2 text-xs leading-relaxed text-[var(--vintly-ink-secondary)]">
              보안을 위해 비밀번호 변경 후 모든 기기에서 로그아웃되며 다시 로그인해야 합니다.
            </p>

            <form onSubmit={handlePasswordSubmit} className="mt-4 space-y-3">
              <div>
                <label
                  htmlFor="mypage-current-pw"
                  className="mb-1 block text-xs font-bold text-[var(--vintly-ink-secondary)]"
                >
                  현재 비밀번호
                </label>
                <div className="relative">
                  <input
                    id="mypage-current-pw"
                    type={showCurrentPw ? "text" : "password"}
                    value={currentPassword}
                    onChange={(e) => {
                      setCurrentPassword(e.target.value);
                      if (passwordError) setPasswordError(null);
                    }}
                    className="w-full rounded-xl border border-[var(--vintly-border)] py-2.5 pr-10 pl-3.5 text-sm outline-none focus:border-[var(--vintly-accent)]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrentPw((v) => !v)}
                    aria-label="현재 비밀번호 보기 전환"
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 p-1 text-[var(--vintly-ink-muted)]"
                  >
                    {showCurrentPw ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="mypage-new-pw"
                  className="mb-1 block text-xs font-bold text-[var(--vintly-ink-secondary)]"
                >
                  새 비밀번호
                </label>
                <div className="relative">
                  <input
                    id="mypage-new-pw"
                    type={showNewPw ? "text" : "password"}
                    maxLength={MAX_PASSWORD_LENGTH}
                    value={newPassword}
                    onChange={(e) => {
                      setNewPassword(e.target.value.replace(/\s+/g, ""));
                      if (passwordError) setPasswordError(null);
                    }}
                    placeholder="영문/숫자/특수문자 포함 8~20자"
                    className="w-full rounded-xl border border-[var(--vintly-border)] py-2.5 pr-10 pl-3.5 text-sm outline-none focus:border-[var(--vintly-accent)]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPw((v) => !v)}
                    aria-label="새 비밀번호 보기 전환"
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 p-1 text-[var(--vintly-ink-muted)]"
                  >
                    {showNewPw ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="mypage-confirm-pw"
                  className="mb-1 block text-xs font-bold text-[var(--vintly-ink-secondary)]"
                >
                  새 비밀번호 확인
                </label>
                <input
                  id="mypage-confirm-pw"
                  type={showNewPw ? "text" : "password"}
                  maxLength={MAX_PASSWORD_LENGTH}
                  value={confirmNewPassword}
                  onChange={(e) => {
                    setConfirmNewPassword(e.target.value.replace(/\s+/g, ""));
                    if (passwordError) setPasswordError(null);
                  }}
                  className="w-full rounded-xl border border-[var(--vintly-border)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--vintly-accent)]"
                />
              </div>

              {passwordError ? (
                <p className="text-xs font-medium text-[var(--vintly-danger)]">
                  {passwordError}
                </p>
              ) : null}

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  disabled={savingPassword}
                  className="flex-1 rounded-xl border border-[var(--vintly-border)] py-2.5 text-sm font-bold text-[var(--vintly-ink-secondary)]"
                >
                  취소
                </button>
                <button
                  type="submit"
                  disabled={savingPassword}
                  className="flex-1 rounded-xl bg-[var(--vintly-dark-tag)] py-2.5 text-sm font-bold text-white disabled:opacity-50"
                >
                  {savingPassword ? "변경 중..." : "변경하기"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* 회원탈퇴 모달 */}
      {activeModal === "withdraw" ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 px-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="withdraw-modal-title"
        >
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2
                id="withdraw-modal-title"
                className="text-lg font-extrabold text-[var(--vintly-danger)]"
              >
                회원탈퇴
              </h2>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                aria-label="닫기"
                className="rounded-full p-1 text-[var(--vintly-ink-muted)] hover:bg-[var(--vintly-surface)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <p className="mt-2.5 text-xs leading-relaxed text-[var(--vintly-ink-secondary)]">
              {isKakaoOnly
                ? "탈퇴하면 계정 정보와 좋아요 기록이 영구적으로 삭제되며 복구할 수 없습니다. 계속하려면 아래에 '탈퇴'를 입력해 주세요."
                : "탈퇴하면 계정 정보와 작성한 게시글·댓글·좋아요 기록이 영구적으로 삭제되며 복구할 수 없습니다. 계속하려면 비밀번호를 입력해 주세요."}
            </p>

            <form onSubmit={handleWithdrawSubmit} className="mt-4 space-y-3">
              {isKakaoOnly ? (
                <input
                  type="text"
                  value={withdrawConfirmText}
                  onChange={(e) => {
                    setWithdrawConfirmText(e.target.value);
                    if (withdrawError) setWithdrawError(null);
                  }}
                  placeholder="탈퇴"
                  aria-label="탈퇴 확인 문구 입력"
                  className="w-full rounded-xl border border-[var(--vintly-border)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--vintly-danger)]"
                />
              ) : (
                <input
                  type="password"
                  value={withdrawPassword}
                  onChange={(e) => {
                    setWithdrawPassword(e.target.value);
                    if (withdrawError) setWithdrawError(null);
                  }}
                  placeholder="현재 비밀번호 입력"
                  aria-label="탈퇴 확인 비밀번호"
                  className="w-full rounded-xl border border-[var(--vintly-border)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--vintly-danger)]"
                />
              )}

              {withdrawError ? (
                <p className="text-xs font-medium text-[var(--vintly-danger)]">
                  {withdrawError}
                </p>
              ) : null}

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  disabled={withdrawing}
                  className="flex-1 rounded-xl border border-[var(--vintly-border)] py-2.5 text-sm font-bold text-[var(--vintly-ink-secondary)]"
                >
                  취소
                </button>
                <button
                  type="submit"
                  disabled={withdrawing}
                  className="flex-1 rounded-xl bg-[var(--vintly-danger)] py-2.5 text-sm font-bold text-white disabled:opacity-50"
                >
                  {withdrawing ? "처리 중..." : "탈퇴하기"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {toast ? (
        <div
          role="status"
          className="fixed bottom-24 left-1/2 z-50 -translate-x-1/2 rounded-full bg-[var(--vintly-dark-tag)] px-4 py-2 text-xs font-bold text-white shadow-lg lg:bottom-8"
        >
          {toast}
        </div>
      ) : null}
    </div>
  );
}
