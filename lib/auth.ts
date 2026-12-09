import { api, ApiError, query } from "./api";
import type { Member } from "./types";

/**
 * 로그인 (웹). 세션은 서버가 HttpOnly 쿠키로 준다. 응답 본문에는 회원 정보만 온다.
 *
 * 카카오: 카카오 로그인 화면으로 이동 → /auth/kakao/callback?code&state 로 돌아옴 → 서버가 code 를 토큰으로 바꿔 로그인
 * 구글:   구글이 그려 주는 버튼 → ID 토큰 → 서버가 서명·대상 확인 후 로그인
 */

const KAKAO_STATE = "roomate.kakao.state";
const KAKAO_INTENT = "roomate.kakao.intent";
const AFTER_LOGIN = "roomate.afterLogin";

/** login: 카카오로 로그인, link: 로그인한 회원에 카카오 연결, takeover: 다른 계정에 붙은 카카오를 이 계정으로 옮기기 */
export type KakaoIntent = "login" | "link" | "takeover";

const LINK_CONFLICT = "roomate.linkConflict";

/** 계정 연결 충돌: 이 로그인이 다른 회원(otherNickname)에 연결돼 있음 */
export interface LinkConflict {
  provider: "kakao" | "google";
  otherNickname: string;
  /** 옮겨도 그 계정이 남는지 (false 면 그 계정은 탈퇴 처리) */
  otherKeepsAccount: boolean;
  /** 구글은 받은 ID 토큰으로 바로 다시 보낼 수 있다. 카카오는 코드가 일회용이라 다시 로그인 */
  idToken?: string;
}

export const LINK_CONFLICT_CODE = "MEM-409-002";

export function conflictFrom(e: unknown, provider: LinkConflict["provider"], idToken?: string): LinkConflict | null {
  if (!(e instanceof ApiError) || e.code !== LINK_CONFLICT_CODE) return null;
  return {
    provider,
    otherNickname: String(e.details.otherNickname ?? ""),
    otherKeepsAccount: e.details.otherKeepsAccount === true,
    idToken,
  };
}

/** 카카오 콜백에서 난 충돌을 마이페이지로 넘긴다 (주소에 남기지 않게 sessionStorage) */
export function saveLinkConflict(conflict: LinkConflict) {
  sessionStorage.setItem(LINK_CONFLICT, JSON.stringify(conflict));
}

export function takeLinkConflict(): LinkConflict | null {
  const raw = sessionStorage.getItem(LINK_CONFLICT);
  sessionStorage.removeItem(LINK_CONFLICT);
  return raw ? (JSON.parse(raw) as LinkConflict) : null;
}

export const kakaoRedirectUri = () => `${window.location.origin}/auth/kakao/callback`;

/**
 * 카카오 로그인 화면으로 이동. state 는 돌아왔을 때 내가 보낸 요청인지 확인하는 값.
 * forceLogin: 브라우저에 카카오 로그인이 남아 있어도 아이디 입력부터 (다른 카카오 계정, 공용 PC)
 */
export async function startKakaoLogin(next = "/", forceLogin = false, intent: KakaoIntent = "login"): Promise<void> {
  const state = randomState();
  sessionStorage.setItem(KAKAO_STATE, state);
  sessionStorage.setItem(KAKAO_INTENT, intent);
  sessionStorage.setItem(AFTER_LOGIN, safeNext(next));
  const { url } = await api.get<{ url: string }>(
    `/api/v1/auth/kakao/web/authorize-url?${query({
      redirectUri: kakaoRedirectUri(),
      state,
      ...(forceLogin ? { forceLogin: "true" } : {}),
    })}`,
  );
  window.location.assign(url);
}

/**
 * 카카오에서 돌아왔을 때: state 확인 후 서버에 code 를 넘긴다.
 * 로그인이면 회원을, 연결이면 null 을 돌려준다 (세션은 그대로). next 는 끝나고 갈 주소
 */
export async function finishKakao(code: string, state: string | null): Promise<{ member: Member | null; next: string }> {
  const expected = sessionStorage.getItem(KAKAO_STATE);
  const intent = (sessionStorage.getItem(KAKAO_INTENT) as KakaoIntent | null) ?? "login";
  const next = sessionStorage.getItem(AFTER_LOGIN) ?? "/";
  sessionStorage.removeItem(KAKAO_STATE);
  sessionStorage.removeItem(KAKAO_INTENT);
  sessionStorage.removeItem(AFTER_LOGIN);
  if (!expected || state !== expected) {
    throw new Error("로그인 요청을 확인할 수 없어요. 다시 시도해 주세요");
  }
  const body = { code, redirectUri: kakaoRedirectUri() };
  if (intent === "link" || intent === "takeover") {
    try {
      await api.post<LoginMethods>("/api/v1/me/login-methods/kakao", { ...body, takeOver: intent === "takeover" });
    } catch (e) {
      const conflict = conflictFrom(e, "kakao");
      if (!conflict) throw e;
      saveLinkConflict(conflict); // 마이페이지가 "옮길까요?"를 묻는다
    }
    return { member: null, next };
  }
  return { member: await api.post<Member>("/api/v1/auth/web/kakao", body), next };
}

/** 브라우저의 카카오 로그인까지 끊는다 (공용 PC). 카카오가 끊고 첫 화면으로 돌려보낸다 */
export async function logoutKakaoAccount(): Promise<void> {
  const { url } = await api.get<{ url: string }>(
    `/api/v1/auth/kakao/web/logout-url?${query({ redirectUri: `${window.location.origin}/` })}`,
  );
  window.location.assign(url);
}

// ── 이메일 ──

export type VerificationPurpose = "SIGN_UP" | "PASSWORD_RESET";

export const requestEmailCode = (email: string, purpose: VerificationPurpose) =>
  api.post<void>("/api/v1/auth/email/code", { email, purpose });

/** @return verificationId (가입·추가·재설정에 쓴다) */
export const verifyEmailCode = async (email: string, purpose: VerificationPurpose, code: string) =>
  (await api.post<{ verificationId: string }>("/api/v1/auth/email/verify", { email, purpose, code })).verificationId;

export const emailSignUp = (body: {
  verificationId: string;
  email: string;
  password: string;
  nickname: string;
  agreePrivacy: boolean;
}) => api.post<Member>("/api/v1/auth/web/email/sign-up", body);

export const emailSignIn = (email: string, password: string) =>
  api.post<Member>("/api/v1/auth/web/email/sign-in", { email, password });

export const resetPassword = (verificationId: string, email: string, newPassword: string) =>
  api.post<void>("/api/v1/auth/email/password-reset", { verificationId, email, newPassword });

/** 비밀번호 규칙 (서버 PasswordPolicy 와 같게): 8~20자, 영문과 숫자 모두 (특수문자는 선택) */
export function passwordProblem(password: string): string | null {
  if (password.length < 8 || password.length > 20) return "비밀번호는 8~20자로 정해 주세요";
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) return "영문과 숫자를 모두 넣어 주세요";
  return null;
}

// ── 닉네임 ──

/** 닉네임 규칙 (서버 Nickname 과 같게): 2~20자, 한글·영문·숫자와 _ - . 만, 공백 없이, 기호만은 안 됨 */
export function nicknameProblem(nickname: string): string | null {
  const value = nickname.trim();
  if (value.length < 2 || value.length > 20) return "닉네임은 2~20자로 정해 주세요";
  if (!/^[가-힣A-Za-z0-9_.-]+$/.test(value)) return "한글·영문·숫자와 _ - . 만 쓸 수 있어요 (공백 불가)";
  if (!/[가-힣A-Za-z0-9]/.test(value)) return "한글·영문·숫자를 한 글자 이상 넣어 주세요";
  return null;
}

/** 서버에 중복 확인. 로그인했으면 자기 닉네임은 쓸 수 있다고 나온다 */
export const checkNickname = (nickname: string) =>
  api.get<{ valid: boolean; available: boolean; reason: string | null }>(
    `/api/v1/auth/nickname-check?${query({ nickname: nickname.trim() })}`,
  );

// ── 로그인 방법 연결 ──

export interface LoginMethods {
  email: string | null;
  providers: ("KAKAO" | "GOOGLE" | "DEV")[];
}

export const loginMethods = () => api.get<LoginMethods>("/api/v1/me/login-methods");
export const linkGoogle = (idToken: string, takeOver = false) =>
  api.post<LoginMethods>("/api/v1/me/login-methods/google", { idToken, takeOver });

/** 방금 충돌한 연결(서버 세션에 5분 보관)을 이 계정으로 옮긴다. 다시 로그인하지 않는다 */
export const takeOverPendingLink = () => api.post<LoginMethods>("/api/v1/me/login-methods/pending/take-over");
export const unlinkProvider = (provider: "kakao" | "google") =>
  api.delete<LoginMethods>(`/api/v1/me/login-methods/${provider}`);
export const addEmailLogin = (verificationId: string, email: string, password: string) =>
  api.post<LoginMethods>("/api/v1/me/login-methods/email", { verificationId, email, password });

export const googleLogin = (idToken: string) => api.post<Member>("/api/v1/auth/web/google", { idToken });

export const devLogin = (name: string) => api.post<Member>("/api/v1/auth/web/dev", { name });

/** 로그인 후 돌아갈 주소는 우리 사이트 안의 경로만 (외부 주소로 튕기는 오픈 리다이렉트 방지) */
export function safeNext(next: string | null | undefined): string {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : "/";
}

function randomState(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
