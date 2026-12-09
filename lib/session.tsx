"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { api, ApiError } from "./api";
import { logoutKakaoAccount } from "./auth";
import type { Member } from "./types";

interface Session {
  /** undefined: 확인 중, null: 로그인 안 함 */
  member: Member | null | undefined;
  /** 로그인 직후 받은 회원으로 바로 바꾼다 */
  signedIn: (member: Member) => void;
  refresh: () => Promise<void>;
  rename: (nickname: string) => Promise<void>;
  /** kakaoAccount: 브라우저의 카카오 로그인까지 끊는다 (공용 PC). 카카오를 거쳐 첫 화면으로 돌아온다 */
  signOut: (options?: { kakaoAccount?: boolean }) => Promise<void>;
  withdraw: () => Promise<void>;
}

const SessionContext = createContext<Session | null>(null);

/** 로그인 상태: 처음 열 때 /api/v1/me 로 쿠키 세션이 살아 있는지 확인한다 */
export function SessionProvider({ children }: { children: ReactNode }) {
  const [member, setMember] = useState<Member | null | undefined>(undefined);

  const refresh = useCallback(async () => {
    try {
      setMember(await api.get<Member>("/api/v1/me"));
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) setMember(null);
      else setMember((current) => current ?? null);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const value = useMemo<Session>(
    () => ({
      member,
      signedIn: setMember,
      refresh,
      rename: async (nickname) => setMember(await api.patch<Member>("/api/v1/me", { nickname })),
      signOut: async (options) => {
        try {
          await api.post("/api/v1/logout");
        } finally {
          setMember(null);
          window.google?.accounts.id.disableAutoSelect(); // 다음엔 구글 계정 선택부터
        }
        if (options?.kakaoAccount) await logoutKakaoAccount();
      },
      withdraw: async () => {
        await api.delete("/api/v1/me");
        setMember(null);
      },
    }),
    [member, refresh],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): Session {
  const session = useContext(SessionContext);
  if (!session) throw new Error("SessionProvider 안에서만 쓸 수 있어요");
  return session;
}
