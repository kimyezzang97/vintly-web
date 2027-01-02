"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { createApiClient } from "@/lib/api/client";
import {
  loginWithEmail,
  loginWithKakaoCode,
  logoutSession,
  saveLastLoginEmail,
  type LoginActionResult,
} from "@/lib/auth/authService";

export interface CurrentUser {
  memberId: number;
  nickname: string;
  email: string;
  role: string;
  authProvider?: "LOCAL" | "KAKAO";
  profileImgPath?: string | null;
  bio?: string | null;
}

interface AuthContextValue {
  user: CurrentUser | null;
  accessToken: string | null;
  ready: boolean;
  login: (email: string, password: string) => Promise<LoginActionResult>;
  loginWithKakao: (
    code: string,
    redirectUri: string,
  ) => Promise<LoginActionResult>;
  setSession: (accessToken: string, user: CurrentUser) => void;
  refreshUser: () => Promise<boolean>;
  logout: () => Promise<void>;
  clearLocalSession: () => void;
}

let memoryAccessToken: string | null = null;
const sessionListeners = new Set<() => void>();

function notifySessionCleared() {
  sessionListeners.forEach((fn) => fn());
}

function setMemoryAccessToken(token: string | null) {
  memoryAccessToken = token;
}

export const apiClient = createApiClient({
  baseUrl: process.env.NEXT_PUBLIC_API_BASE_URL ?? "",
  getAccessToken: () => memoryAccessToken,
  setAccessToken: setMemoryAccessToken,
  onSessionExpired: () => {
    memoryAccessToken = null;
    notifySessionCleared();
  },
});

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [accessToken, setAccessTokenState] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  const clearLocalSession = useCallback(() => {
    memoryAccessToken = null;
    setAccessTokenState(null);
    setUser(null);
  }, []);

  const refreshUser = useCallback(async (): Promise<boolean> => {
    const res = await apiClient.get<CurrentUser>("/api/v1/members/me");
    if (res.ok && res.envelope?.data) {
      setAccessTokenState(memoryAccessToken);
      setUser(res.envelope.data);
      return true;
    }
    return false;
  }, []);

  const setSession = useCallback((token: string, nextUser: CurrentUser) => {
    memoryAccessToken = token;
    setAccessTokenState(token);
    setUser(nextUser);
  }, []);

  const login = useCallback(
    async (email: string, password: string): Promise<LoginActionResult> => {
      const result = await loginWithEmail(
        apiClient,
        setMemoryAccessToken,
        email,
        password,
      );
      if (result.ok) {
        setSession(result.accessToken, result.user);
        saveLastLoginEmail(email);
      } else {
        clearLocalSession();
      }
      return result;
    },
    [clearLocalSession, setSession],
  );

  const loginWithKakao = useCallback(
    async (code: string, redirectUri: string): Promise<LoginActionResult> => {
      const result = await loginWithKakaoCode(
        apiClient,
        setMemoryAccessToken,
        { code, redirectUri },
      );
      if (result.ok) {
        setSession(result.accessToken, result.user);
      } else {
        clearLocalSession();
      }
      return result;
    },
    [clearLocalSession, setSession],
  );

  const logout = useCallback(async () => {
    await logoutSession(apiClient, clearLocalSession);
  }, [clearLocalSession]);

  useEffect(() => {
    const onExpired = () => {
      setAccessTokenState(null);
      setUser(null);
    };
    sessionListeners.add(onExpired);
    return () => {
      sessionListeners.delete(onExpired);
    };
  }, []);

  // 부팅 시 HttpOnly refresh 쿠키가 있으면 Silent Refresh로 세션 복원
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const ok = await apiClient.reissue();
        if (!active) return;
        if (ok) {
          setAccessTokenState(memoryAccessToken);
          await refreshUser();
        }
      } finally {
        if (active) setReady(true);
      }
    })();
    return () => {
      active = false;
    };
  }, [refreshUser]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      accessToken,
      ready,
      login,
      loginWithKakao,
      setSession,
      refreshUser,
      logout,
      clearLocalSession,
    }),
    [
      user,
      accessToken,
      ready,
      login,
      loginWithKakao,
      setSession,
      refreshUser,
      logout,
      clearLocalSession,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
