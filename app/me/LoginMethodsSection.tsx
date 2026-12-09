"use client";

import { useCallback, useEffect, useState } from "react";
import { EmailCodeStep } from "@/components/EmailCodeStep";
import { GoogleButton } from "@/components/GoogleButton";
import {
  addEmailLogin,
  linkGoogle,
  loginMethods,
  passwordProblem,
  startKakaoLogin,
  unlinkProvider,
  type LoginMethods,
} from "@/lib/auth";

/**
 * 로그인 방법 연결 (계정 통합). 연결하면 그 방법으로 로그인해도 같은 회원이에요.
 * 다른 계정에서 쓰는 카카오·구글은 연결할 수 없고, 마지막 남은 방법은 끊을 수 없어요 (서버가 막는다).
 */
export function LoginMethodsSection({ onChange }: { onChange?: (methods: LoginMethods) => void }) {
  const [methods, setMethods] = useState<LoginMethods | null>(null);
  const [addingEmail, setAddingEmail] = useState<{ email: string; verificationId: string } | "code" | null>(null);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const apply = useCallback(
    (next: LoginMethods) => {
      setMethods(next);
      onChange?.(next);
    },
    [onChange],
  );

  useEffect(() => {
    loginMethods().then(apply, () => setMessage({ kind: "error", text: "로그인 방법을 불러오지 못했어요" }));
  }, [apply]);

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

  if (!methods) return <p className="muted small-text">로그인 방법 불러오는 중…</p>;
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
          <GoogleButton text="signin" onCredential={(idToken) => act(() => linkGoogle(idToken), "구글을 연결했어요")} />
        )}
      </div>

      {message && message.text && <p className={message.kind === "ok" ? "notice" : "error"}>{message.text}</p>}
    </div>
  );
}
