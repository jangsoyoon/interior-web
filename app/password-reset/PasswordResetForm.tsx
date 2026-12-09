"use client";

import Link from "next/link";
import { useState } from "react";
import { EmailCodeStep } from "@/components/EmailCodeStep";
import { passwordProblem, resetPassword } from "@/lib/auth";

/** 비밀번호 찾기: 메일 인증 → 새 비밀번호 */
export function PasswordResetForm() {
  const [verified, setVerified] = useState<{ email: string; verificationId: string } | null>(null);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (!verified) return;
    const problem = passwordProblem(password) ?? (password !== confirm ? "비밀번호가 서로 달라요" : null);
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await resetPassword(verified.verificationId, verified.email, password);
      setDone(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "바꾸지 못했어요");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel narrow">
      <h1 className="title">비밀번호 찾기</h1>
      {done ? (
        <>
          <p className="notice">비밀번호를 바꿨어요. 새 비밀번호로 로그인해 주세요.</p>
          <Link href="/login" className="button wide">
            로그인
          </Link>
        </>
      ) : !verified ? (
        <>
          <p className="muted small-text">가입한 이메일로 재설정 코드를 보내 드려요.</p>
          <EmailCodeStep purpose="PASSWORD_RESET" onVerified={(email, verificationId) => setVerified({ email, verificationId })} />
        </>
      ) : (
        <form
          className="form"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <label className="field">
            <span>새 비밀번호 (8~20자, 영문과 숫자 필수, 특수문자 가능)</span>
            <input type="password" maxLength={20} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />
          </label>
          <label className="field">
            <span>새 비밀번호 확인</span>
            <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" />
          </label>
          <button className="button wide" disabled={busy}>
            비밀번호 바꾸기
          </button>
        </form>
      )}
      {error && <p className="error">{error}</p>}
    </section>
  );
}
