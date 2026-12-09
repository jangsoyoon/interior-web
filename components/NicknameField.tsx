"use client";

import { useEffect, useState } from "react";
import { checkNickname, nicknameProblem } from "@/lib/auth";

/** 입력을 멈추면(0.4초) 규칙과 중복을 확인해서 아래에 알려 준다. ok 는 쓸 수 있을 때만 true */
export function useNicknameStatus(nickname: string, current?: string) {
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    const value = nickname.trim();
    if (!value || value === current) {
      setStatus(null);
      return;
    }
    const problem = nicknameProblem(value);
    if (problem) {
      setStatus({ ok: false, text: problem });
      return;
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      checkNickname(value)
        .then((r) => !cancelled && setStatus(r.available ? { ok: true, text: "쓸 수 있는 닉네임이에요" } : { ok: false, text: r.reason ?? "쓸 수 없는 닉네임이에요" }))
        .catch(() => !cancelled && setStatus(null));
    }, 400);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [nickname, current]);

  return status;
}

export function NicknameHint({ status }: { status: { ok: boolean; text: string } | null }) {
  if (!status) return <span className="hint">한글·영문·숫자와 _ - . 2~20자 (공백 불가)</span>;
  return <span className={status.ok ? "hint ok" : "hint bad"}>{status.text}</span>;
}
