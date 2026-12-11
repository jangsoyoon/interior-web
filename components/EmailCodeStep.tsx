"use client";

import { useEffect, useState } from "react";
import { ApiError } from "@/lib/api";
import { requestEmailCode, verifyEmailCode, type VerificationPurpose } from "@/lib/auth";
import { Busy } from "./Loading";

/**
 * 이메일 인증 단계: 이메일 → 코드 받기 → 6자리 입력 → onVerified(이메일, verificationId).
 * 가입·이메일 로그인 추가(SIGN_UP)와 비밀번호 재설정(PASSWORD_RESET)이 같이 쓴다.
 *
 * 화면에 보이는 시계는 코드 유효 시간 하나뿐. 다시 보내기는 1분 뒤(서버 제한)부터 작은 링크로만 보이고,
 * 만료되면 "새 코드 받기" 버튼으로 바뀐다. 주소를 잘못 쳤으면 "이메일 변경"으로 처음부터.
 */
export function EmailCodeStep({
  purpose,
  onVerified,
}: {
  purpose: VerificationPurpose;
  onVerified: (email: string, verificationId: string) => void;
}) {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  /** 코드 유효 시간 남은 초 (서버: 10분) */
  const [validFor, setValidFor] = useState(0);
  /** 보낸 뒤 지난 초. 1분이 지나야 다시 보낼 수 있다 (서버: 1분에 한 번) */
  const [elapsed, setElapsed] = useState(0);
  const [busy, setBusy] = useState(false);
  /** 코드를 보내는 중 (버튼 문구를 바꾸고 다시 못 누르게) */
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!sent || validFor <= 0) return;
    const timer = setTimeout(() => {
      setValidFor((s) => Math.max(0, s - 1));
      setElapsed((s) => s + 1);
    }, 1000);
    return () => clearTimeout(timer);
  }, [sent, validFor]);

  const expired = sent && validFor <= 0;
  const canResend = sent && elapsed >= RESEND_SECONDS;

  async function send(again: boolean) {
    if (sending) return; // 두 번 눌러도 한 번만
    setSending(true);
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await requestEmailCode(email.trim(), purpose);
      setSent(true);
      setValidFor(CODE_VALID_SECONDS);
      setElapsed(0);
      setCode("");
      if (again) setNotice("새 코드를 보냈어요. 이전 코드는 쓸 수 없어요.");
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(false);
      setSending(false);
    }
  }

  async function verify() {
    setBusy(true);
    setError(null);
    try {
      onVerified(email.trim(), await verifyEmailCode(email.trim(), purpose, code.trim()));
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  }

  function changeEmail() {
    setSent(false);
    setValidFor(0);
    setElapsed(0);
    setCode("");
    setError(null);
    setNotice(null);
  }

  return (
    <div className="form">
      <label className="field">
        <span>이메일</span>
        <div className="input-row">
          <input
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={sent}
            placeholder="you@example.com"
          />
          {sent ? (
            <button className="button small ghost" type="button" onClick={changeEmail}>
              이메일 변경
            </button>
          ) : (
            <button className="button small outline" type="button" disabled={sending || !email.trim()} onClick={() => send(false)}>
              {sending ? <Busy label="보내는 중" /> : "코드 받기"}
            </button>
          )}
        </div>
      </label>

      {sent && (
        <>
          <p className="muted small-text one-line">
            {purpose === "PASSWORD_RESET" ? "가입된 이메일이라면 재설정 코드를 보냈어요." : "인증 코드를 보냈어요."}
            {canResend && !expired && (
              <>
                {" "}
                <button type="button" className="inline-link" disabled={sending} onClick={() => send(true)}>
                  {sending ? <Busy label="보내는 중" /> : "다시 보내기"}
                </button>
              </>
            )}
          </p>

          <label className="field">
            <span className="field-head">
              인증 코드 6자리
              {!expired && <span className="timer">{formatClock(validFor)} 남음</span>}
            </span>
            <input
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
              disabled={expired}
            />
          </label>

          {expired ? (
            <>
              <p className="error">코드가 만료됐어요.</p>
              <button className="button wide" type="button" disabled={sending} onClick={() => send(true)}>
                {sending ? <Busy label="보내는 중" /> : "새 코드 받기"}
              </button>
            </>
          ) : (
            <button className="button wide" type="button" disabled={busy || code.length !== 6} onClick={verify}>
              확인
            </button>
          )}
        </>
      )}

      {notice && <p className="notice">{notice}</p>}
      {error && <p className="error">{error}</p>}
    </div>
  );
}

const RESEND_SECONDS = 60;
const CODE_VALID_SECONDS = 10 * 60;

/** 595 → "9:55" */
function formatClock(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

function messageOf(e: unknown): string {
  return e instanceof ApiError || e instanceof Error ? e.message : "처리하지 못했어요";
}
