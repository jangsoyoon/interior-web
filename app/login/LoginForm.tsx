"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { GoogleButton } from "@/components/GoogleButton";
import { Logo } from "@/components/Logo";
import { devLogin, emailSignIn, googleLogin, safeNext, startKakaoLogin } from "@/lib/auth";
import { useSession } from "@/lib/session";
import type { Member } from "@/lib/types";

const devEnabled = process.env.NEXT_PUBLIC_DEV_LOGIN === "true";

export function LoginForm() {
  const router = useRouter();
  const next = safeNext(useSearchParams().get("next"));
  const { member, signedIn } = useSession();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("테스터");

  // 이미 로그인했으면 바로 보낸다
  useEffect(() => {
    if (member) router.replace(next);
  }, [member, next, router]);

  async function run(login: () => Promise<Member | void>) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const result = await login();
      if (result) signedIn(result); // 카카오는 페이지를 떠나서 여기로 돌아오지 않는다
    } catch (e) {
      setError(e instanceof Error ? e.message : "로그인하지 못했어요");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel narrow">
      <div className="center">
        <Logo size={44} />
      </div>
      <h1 className="title center">로그인</h1>

      <form
        className="form"
        onSubmit={(e) => {
          e.preventDefault();
          if (email.trim() && password) void run(() => emailSignIn(email.trim(), password));
        }}
      >
        <label className="field">
          <span>이메일</span>
          <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="field">
          <span>비밀번호</span>
          <input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        <button className="button wide" disabled={busy || !email.trim() || !password}>
          이메일로 로그인
        </button>
        <p className="muted small-text center-row">
          <Link href={`/signup?next=${encodeURIComponent(next)}`} className="link">
            회원가입
          </Link>
          <span aria-hidden="true">·</span>
          <Link href="/password-reset" className="link">
            비밀번호 찾기
          </Link>
        </p>
      </form>

      {error && <p className="error center">{error}</p>}

      <p className="divider">간편 로그인</p>
      <div className="stack tight">
        <button className="button kakao wide" disabled={busy} onClick={() => run(() => startKakaoLogin(next))}>
          카카오로 시작하기
        </button>
        <div className="center">
          <GoogleButton onCredential={(idToken) => run(() => googleLogin(idToken))} />
        </div>
        <p className="switch-account">
          다른 카카오 계정을 쓰려면{" "}
          <button type="button" disabled={busy} onClick={() => run(() => startKakaoLogin(next, true))}>
            계정 바꾸기
          </button>
        </p>
      </div>

      {devEnabled && (
        <form
          className="dev-login"
          onSubmit={(e) => {
            e.preventDefault();
            if (name.trim()) void run(() => devLogin(name.trim()));
          }}
        >
          <p className="divider">개발용</p>
          <label className="field">
            <span>테스트 이름 (같은 이름이면 같은 회원)</span>
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={20} />
          </label>
          <button className="button outline wide" disabled={busy}>
            테스트 계정으로 시작
          </button>
        </form>
      )}
    </section>
  );
}
