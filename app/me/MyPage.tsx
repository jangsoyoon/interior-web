"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useSession } from "@/lib/session";
import { providerLabel } from "@/lib/types";
import { NicknameHint, useNicknameStatus } from "@/components/NicknameField";
import { nicknameProblem } from "@/lib/auth";
import { LoginMethodsSection } from "./LoginMethodsSection";

/** 마이페이지: 닉네임 변경, 로그인 방법 연결, 로그아웃, 탈퇴 */
export function MyPage() {
  const router = useRouter();
  const { member, rename, signOut, withdraw } = useSession();
  const [editing, setEditing] = useState(false);
  const [nickname, setNickname] = useState("");
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  /** 로그아웃·탈퇴로 나가는 중이면 로그인 화면으로 보내지 않는다 (첫 화면으로 간다) */
  const leaving = useRef(false);
  const nicknameStatus = useNicknameStatus(editing ? nickname : "", member?.nickname);
  const [hasKakao, setHasKakao] = useState(false);
  /** 공용 PC: 브라우저의 카카오 로그인까지 끊기 */
  const [kakaoAccountLogout, setKakaoAccountLogout] = useState(false);

  useEffect(() => {
    if (member === null && !leaving.current) router.replace("/login?next=/me");
  }, [member, router]);

  if (!member) return <section className="panel narrow muted center">불러오는 중…</section>;

  const joined = new Date(member.joinedAt);

  async function act(work: () => Promise<void>, ok?: string) {
    setBusy(true);
    setMessage(null);
    try {
      await work();
      if (ok) setMessage({ kind: "ok", text: ok });
    } catch (e) {
      setMessage({ kind: "error", text: e instanceof Error ? e.message : "처리하지 못했어요" });
    } finally {
      setBusy(false);
    }
  }

  function startEdit() {
    setNickname(member!.nickname);
    setEditing(true);
    setMessage(null);
  }

  async function saveNickname() {
    const value = nickname.trim();
    const problem = nicknameProblem(value) ?? (nicknameStatus && !nicknameStatus.ok ? nicknameStatus.text : null);
    if (problem) {
      setMessage({ kind: "error", text: problem });
      return;
    }
    await act(async () => {
      await rename(value);
      setEditing(false);
    }, "닉네임을 바꿨어요");
  }

  return (
    <section className="panel narrow">
      <h1 className="title">마이페이지</h1>

      <div className="profile">
        <div className="avatar" aria-hidden="true">
          {member.nickname.slice(0, 1)}
        </div>
        <div className="profile-body">
          {editing ? (
            <form
              className="inline-form"
              onSubmit={(e) => {
                e.preventDefault();
                void saveNickname();
              }}
            >
              <input
                aria-label="새 닉네임"
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                maxLength={20}
                autoFocus
              />
              <button className="button small" disabled={busy}>
                저장
              </button>
              <button type="button" className="button small ghost" onClick={() => setEditing(false)}>
                취소
              </button>
              <NicknameHint status={nicknameStatus} />
            </form>
          ) : (
            <p className="nickname">
              {member.nickname}
              <button className="link" onClick={startEdit}>
                닉네임 바꾸기
              </button>
            </p>
          )}
          <p className="muted small-text">
            {providerLabel[member.provider] ?? member.provider}로 가입 ·{" "}
            {`${joined.getFullYear()}.${joined.getMonth() + 1}.${joined.getDate()}`} 가입
          </p>
        </div>
      </div>

      {message && <p className={message.kind === "ok" ? "notice" : "error"}>{message.text}</p>}

      <LoginMethodsSection onChange={(methods) => setHasKakao(methods.providers.includes("KAKAO"))} />

      {hasKakao && (
        <label className="check logout-option">
          <input type="checkbox" checked={kakaoAccountLogout} onChange={(e) => setKakaoAccountLogout(e.target.checked)} />
          <span>로그아웃할 때 카카오 계정에서도 로그아웃 (공용 PC라면 체크)</span>
        </label>
      )}

      <ul className="menu">
        <li>
          <button
            disabled={busy}
            onClick={() =>
              act(async () => {
                leaving.current = true;
                await signOut({ kakaoAccount: kakaoAccountLogout });
                router.replace("/");
              })
            }
          >
            로그아웃
          </button>
        </li>
        <li>
          <button
            className="danger"
            disabled={busy}
            onClick={() => {
              if (!confirm("탈퇴할까요? 닉네임과 보드가 사라지고 되돌릴 수 없어요.")) return;
              void act(async () => {
                leaving.current = true;
                await withdraw();
                router.replace("/");
              });
            }}
          >
            탈퇴하기
          </button>
        </li>
      </ul>
    </section>
  );
}
