"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { finishKakao } from "@/lib/auth";
import { useSession } from "@/lib/session";
import { Loading } from "@/components/Loading";

/** 인가 코드는 한 번만 쓸 수 있다. 개발 모드(StrictMode)에서 효과가 두 번 돌아도 한 번만 보낸다 */
let handledCode: string | null = null;

/** 카카오 로그인·연결 후 돌아오는 곳: /auth/kakao/callback?code=...&state=... */
export function KakaoCallback() {
  const router = useRouter();
  const params = useSearchParams();
  const { signedIn } = useSession();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const code = params.get("code");
    const failure = params.get("error");
    if (failure) {
      // 동의 화면에서 취소하면 access_denied
      if (failure === "access_denied") router.replace("/login");
      else setError(`카카오 로그인에 실패했어요 (${failure})`);
      return;
    }
    if (!code || handledCode === code) return;
    handledCode = code;

    finishKakao(code, params.get("state"))
      .then(({ member, next }) => {
        if (member) signedIn(member); // 연결이면 세션은 그대로
        router.replace(next);
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : "로그인하지 못했어요"));
  }, [params, router, signedIn]);

  return (
    <section className="panel narrow center">
      {error ? (
        <>
          <p className="error">{error}</p>
          <Link href="/login" className="button">
            다시 로그인
          </Link>
        </>
      ) : (
        <Loading label="카카오 로그인 중이에요" />
      )}
    </section>
  );
}
