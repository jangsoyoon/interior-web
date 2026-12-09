"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { EmailCodeStep } from "@/components/EmailCodeStep";
import { Logo } from "@/components/Logo";
import { NicknameHint, useNicknameStatus } from "@/components/NicknameField";
import { emailSignUp, nicknameProblem, passwordProblem, safeNext } from "@/lib/auth";
import { useSession } from "@/lib/session";

/** 이메일 가입: 1) 이메일 인증  2) 닉네임·비밀번호·개인정보 동의 */
export function SignUpForm() {
  const router = useRouter();
  const next = safeNext(useSearchParams().get("next"));
  const { signedIn } = useSession();
  const [verified, setVerified] = useState<{ email: string; verificationId: string } | null>(null);
  const [nickname, setNickname] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const nicknameStatus = useNicknameStatus(nickname);

  async function submit() {
    if (!verified) return;
    const problem =
      nicknameProblem(nickname) ??
      (nicknameStatus && !nicknameStatus.ok ? nicknameStatus.text : null) ??
      passwordProblem(password) ??
      (password !== confirm ? "비밀번호가 서로 달라요" : null) ??
      (!agree ? "개인정보 수집·이용에 동의해 주세요" : null);
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      signedIn(await emailSignUp({ ...verified, password, nickname: nickname.trim(), agreePrivacy: agree }));
      router.replace(next);
    } catch (e) {
      setError(e instanceof Error ? e.message : "가입하지 못했어요");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel narrow">
      <div className="center">
        <Logo size={40} />
      </div>
      <h1 className="title center">회원가입</h1>
      <ol className="steps">
        <li className={verified ? "done" : "current"}>이메일 인증</li>
        <li className={verified ? "current" : ""}>정보 입력</li>
      </ol>

      {!verified ? (
        <EmailCodeStep purpose="SIGN_UP" onVerified={(email, verificationId) => setVerified({ email, verificationId })} />
      ) : (
        <form
          className="form"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <p className="notice">{verified.email} 인증을 마쳤어요</p>
          <label className="field">
            <span>닉네임 (다른 집 구경에서 보여요)</span>
            <input value={nickname} onChange={(e) => setNickname(e.target.value)} maxLength={20} autoComplete="nickname" />
            <NicknameHint status={nicknameStatus} />
          </label>
          <label className="field">
            <span>비밀번호 (8~20자, 영문과 숫자 필수, 특수문자 가능)</span>
            <input type="password" maxLength={20} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />
          </label>
          <label className="field">
            <span>비밀번호 확인</span>
            <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" />
          </label>

          <div className="consent">
            <label className="check">
              <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
              <span>(필수) 개인정보 수집·이용에 동의합니다</span>
            </label>
            <ul>
              <li>수집 항목: 이메일, 비밀번호(암호화해서 저장), 닉네임</li>
              <li>목적: 회원 식별, 로그인, 비밀번호 찾기</li>
              <li>보유 기간: 탈퇴할 때까지 (탈퇴하면 바로 지워요)</li>
            </ul>
          </div>

          <button className="button wide" disabled={busy}>
            가입하기
          </button>
        </form>
      )}

      {error && <p className="error center">{error}</p>}
      <p className="muted small-text center-row">
        이미 계정이 있나요?
        <Link href={`/login?next=${encodeURIComponent(next)}`} className="link">
          로그인
        </Link>
      </p>
    </section>
  );
}
