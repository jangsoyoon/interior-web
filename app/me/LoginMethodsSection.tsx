"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { EmailCodeStep } from "@/components/EmailCodeStep";
import { GoogleButton } from "@/components/GoogleButton";
import {
  addEmailLogin,
  conflictFrom,
  linkGoogle,
  takeLinkConflict,
  takeOverPendingLink,
  type LinkConflict,
  loginMethods,
  passwordProblem,
  startKakaoLogin,
  unlinkProvider,
  type LoginMethods,
} from "@/lib/auth";
import { Loading } from "@/components/Loading";

/**
 * 로그인 방법 연결 (계정 통합). 연결하면 그 방법으로 로그인해도 같은 회원이에요.
 * 다른 계정에서 쓰는 카카오·구글은 연결할 수 없고, 마지막 남은 방법은 끊을 수 없어요 (서버가 막는다).
 */
export function LoginMethodsSection({ onChange }: { onChange?: (methods: LoginMethods) => void }) {
  const [methods, setMethods] = useState<LoginMethods | null>(null);
  const [addingEmail, setAddingEmail] = useState<{ email: string; verificationId: string } | "code" | null>(null);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  /** 연결하려는 로그인이 다른 계정에 붙어 있을 때: "이 계정으로 옮길까요?" */
  const [conflict, setConflict] = useState<LinkConflict | null>(null);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  // 부모가 그릴 때마다 새 함수를 넘겨도 아래 효과가 다시 돌지 않게 ref 로 잡아 둔다
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const apply = useCallback((next: LoginMethods) => {
    setMethods(next);
    onChangeRef.current?.(next);
  }, []);

  // 처음 한 번만: 로그인 방법 불러오기, 카카오 연결에서 돌아왔는데 충돌이 났으면 "옮길까요?" 띄우기
  useEffect(() => {
    loginMethods().then(apply, () => setMessage({ kind: "error", text: "로그인 방법을 불러오지 못했어요" }));
    const pending = takeLinkConflict();
    if (pending) setConflict(pending);
  }, [apply]);

  async function linkGoogleOrAsk(idToken: string) {
    setBusy(true);
    setMessage(null);
    try {
      apply(await linkGoogle(idToken));
      setMessage({ kind: "ok", text: "구글을 연결했어요" });
    } catch (e) {
      const found = conflictFrom(e, "google", idToken);
      if (found) setConflict(found);
      else setMessage({ kind: "error", text: e instanceof Error ? e.message : "연결하지 못했어요" });
    } finally {
      setBusy(false);
    }
  }

  /** 다른 계정에 붙은 로그인을 이 계정으로 옮긴다. 서버가 방금 확인한 연결을 맡아 두었으므로 다시 로그인하지 않는다 */
  function takeOver(found: LinkConflict) {
    setConflict(null);
    const done = found.provider === "kakao" ? "카카오를 이 계정으로 옮겼어요" : "구글을 이 계정으로 옮겼어요";
    void act(() => takeOverPendingLink(), done);
  }

  async function act(work: () => Promise<LoginMethods | void>, ok: string) {
    setBusy(true);
    setMessage(null);
    try {
      const result = await work();
      if (result) apply(result);
      setMessage({ kind: "ok", text: ok });
    } catch (e) {
      setMessage({ kind: "error", text: e instanceof Error ? e.message : "처리하지 못했어요" });
    } finally {
      setBusy(false);
    }
  }

  if (!methods) return <Loading label="로그인 방법 불러오는 중" className="small-text" />;

  /** 연결 충돌 안내: 해당 로그인 줄 바로 아래에 */
  const conflictBox = (provider: LinkConflict["provider"]) =>
    conflict?.provider === provider && (
      <div className="confirm-box" role="alertdialog" aria-live="polite">
        <p>
          이 {provider === "kakao" ? "카카오" : "구글"} 계정은 다른 룸메이트 계정
          {conflict.otherNickname && <strong> {conflict.otherNickname}</strong>}에 연결돼 있어요. 이 계정으로 옮길까요?
        </p>
        <p className="muted small-text">
          {conflict.otherKeepsAccount
            ? "그 계정은 다른 로그인 방법으로 계속 쓸 수 있어요."
            : "옮기면 그 계정은 로그인할 방법이 없어져 탈퇴 처리되고, 그 계정의 보드도 사라져요."}
        </p>
        <div className="confirm-actions">
          <button className="button small ghost" onClick={() => setConflict(null)}>
            취소
          </button>
          <button className="button small" disabled={busy} onClick={() => takeOver(conflict)}>
            이 계정으로 옮기기
          </button>
        </div>
      </div>
    );
  const has = (p: "KAKAO" | "GOOGLE") => methods.providers.includes(p);

  return (
    <div className="methods">
      <h2 className="section-title">로그인 방법</h2>

      <div className="method">
        <div>
          <strong>이메일</strong>
          <p className="muted small-text">{methods.email ?? "연결 안 됨"}</p>
        </div>
        {!methods.email && !addingEmail && (
          <button className="button small outline" onClick={() => setAddingEmail("code")}>
            추가
          </button>
        )}
      </div>
      {addingEmail === "code" && (
        <EmailCodeStep purpose="SIGN_UP" onVerified={(email, verificationId) => setAddingEmail({ email, verificationId })} />
      )}
      {addingEmail && addingEmail !== "code" && (
        <form
          className="form"
          onSubmit={(e) => {
            e.preventDefault();
            const problem = passwordProblem(password);
            if (problem) {
              setMessage({ kind: "error", text: problem });
              return;
            }
            const { email, verificationId } = addingEmail;
            void act(async () => {
              const result = await addEmailLogin(verificationId, email, password);
              setAddingEmail(null);
              setPassword("");
              return result;
            }, "이메일 로그인을 추가했어요");
          }}
        >
          <label className="field">
            <span>{addingEmail.email} 로그인 비밀번호 (8~20자, 영문과 숫자 필수)</span>
            <input type="password" maxLength={20} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />
          </label>
          <button className="button small" disabled={busy}>
            이메일 로그인 추가
          </button>
        </form>
      )}

      <div className="method">
        <div>
          <strong>카카오</strong>
          <p className="muted small-text">{has("KAKAO") ? "연결됨" : "연결 안 됨"}</p>
        </div>
        {has("KAKAO") ? (
          <button className="button small ghost" disabled={busy} onClick={() => act(() => unlinkProvider("kakao"), "카카오 연결을 끊었어요")}>
            연결 끊기
          </button>
        ) : (
          <button className="button small kakao" disabled={busy} onClick={() => act(() => startKakaoLogin("/me", true, "link"), "")}>
            연결하기
          </button>
        )}
      </div>
      {conflictBox("kakao")}

      <div className="method">
        <div>
          <strong>구글</strong>
          <p className="muted small-text">{has("GOOGLE") ? "연결됨" : "연결 안 됨"}</p>
        </div>
        {has("GOOGLE") ? (
          <button className="button small ghost" disabled={busy} onClick={() => act(() => unlinkProvider("google"), "구글 연결을 끊었어요")}>
            연결 끊기
          </button>
        ) : (
          <GoogleButton text="signin" width={220} onCredential={(idToken) => void linkGoogleOrAsk(idToken)} />
        )}
      </div>
      {conflictBox("google")}

      {message && message.text && <p className={message.kind === "ok" ? "notice" : "error"}>{message.text}</p>}
    </div>
  );
}
