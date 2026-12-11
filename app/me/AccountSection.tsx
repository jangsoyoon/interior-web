"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useSession } from "@/lib/session";
import { providerLabel } from "@/lib/types";
import { NicknameHint, useNicknameStatus } from "@/components/NicknameField";
import { nicknameProblem } from "@/lib/auth";
import { LoginMethodsSection } from "./LoginMethodsSection";

/** 마이페이지 "계정 설정" 탭: 닉네임 변경, 로그인 방법 연결, 로그아웃, 탈퇴 */
export function AccountSection({ onLeaving }: { onLeaving: () => void }) {
  const router = useRouter();
  const { member, rename, signOut, withdraw } = useSession();
  const [editing, setEditing] = useState(false);
  const [nickname, setNickname] = useState("");
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const nicknameStatus = useNicknameStatus(editing ? nickname : "", member?.nickname);

  if (!member) return null;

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
    <section className="account-section">

      <div className={editing ? "profile editing" : "profile"}>
        <div className="avatar" aria-hidden="true">
          {member.nickname.slice(0, 1)}
        </div>
        <div className="profile-body">
          {editing ? (
            // 닉네임 바꾸기: 카드 안에서 입력칸을 한 줄 전체로, 안내는 그 아래, 버튼은 오른쪽 아래 (취소 · 저장)
            <form
              className="nickname-edit"
              onSubmit={(e) => {
                e.preventDefault();
                void saveNickname();
              }}
            >
              <label htmlFor="nickname-input" className="nickname-edit-label">
                새 닉네임
              </label>
              <input
                id="nickname-input"
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                maxLength={20}
                autoFocus
              />
              <NicknameHint status={nicknameStatus} />
              <div className="nickname-edit-actions">
                <button type="button" className="button small ghost" onClick={() => setEditing(false)}>
                  취소
                </button>
                <button className="button small" disabled={busy}>
                  저장
                </button>
              </div>
            </form>
          ) : (
            <p className="nickname">
              {member.nickname}
              <button type="button" className="edit-icon" onClick={startEdit} aria-label="닉네임 바꾸기" title="닉네임 바꾸기">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M4 20h4l10.5-10.5a2.1 2.1 0 0 0-4-4L4 16v4z" />
                  <path d="M13.5 6.5l4 4" />
                </svg>
              </button>
            </p>
          )}
          {!editing && (
            <p className="muted small-text">
              {providerLabel[member.provider] ?? member.provider}로 가입 ·{" "}
              {`${joined.getFullYear()}.${joined.getMonth() + 1}.${joined.getDate()}`} 가입
            </p>
          )}
        </div>
      </div>

      {message && <p className={message.kind === "ok" ? "notice" : "error"}>{message.text}</p>}

      <LoginMethodsSection />

      <div className="account-actions">
        <button
          className="button small outline"
          disabled={busy}
          onClick={() =>
            act(async () => {
              onLeaving(); // 로그아웃·탈퇴로 나가는 중이면 마이페이지가 로그인 화면으로 보내지 않는다 (첫 화면으로 간다)
              await signOut();
              router.replace("/");
            })
          }
        >
          로그아웃
        </button>
        <button
          className="text-button"
          disabled={busy}
          onClick={() => {
            if (!confirm("탈퇴할까요? 닉네임과 보드가 사라지고 되돌릴 수 없어요.")) return;
            void act(async () => {
              onLeaving(); // 로그아웃·탈퇴로 나가는 중이면 마이페이지가 로그인 화면으로 보내지 않는다 (첫 화면으로 간다)
              await withdraw();
              router.replace("/");
            });
          }}
        >
          탈퇴하기
        </button>
      </div>
    </section>
  );
}
