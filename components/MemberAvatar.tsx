"use client";

import { useEffect, useRef, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { useSession } from "@/lib/session";
import type { Member } from "@/lib/types";
import { Logo } from "./Logo";

/** 동그란 프로필 얼굴: 올린 사진이 있으면 사진, 없으면 우리 버섯집 아이콘 */
export function AvatarFace({ url, size }: { url?: string | null; size: number }) {
  const [broken, setBroken] = useState(false);
  useEffect(() => setBroken(false), [url]);
  return (
    <span className="avatar-face" style={{ width: size, height: size }} aria-hidden="true">
      {url && !broken ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="" onError={() => setBroken(true)} />
      ) : (
        <Logo size={Math.round(size * 0.52)} wordmark={false} />
      )}
    </span>
  );
}

/**
 * 내 프로필 얼굴 + 바꾸기 (마이페이지·계정 설정). 오른쪽 아래 카메라를 누르면
 * 사진 올리기 / 기본 아이콘으로 를 고른다
 */
export function EditableAvatar({ size }: { size: number }) {
  const { member, signedIn } = useSession();
  const file = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const escape = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  if (!member) return null;

  async function run(work: () => Promise<Member>) {
    setBusy(true);
    setError(null);
    setOpen(false);
    try {
      signedIn(await work());
    } catch (e) {
      // 404: 서버가 아직 이 기능을 모름 (백엔드를 다시 실행하기 전). 서버 문장을 그대로 띄우지 않는다
      setError(
        e instanceof ApiError && e.status === 404
          ? "지금은 프로필 사진을 바꿀 수 없어요. 잠시 후 다시 시도해 주세요"
          : e instanceof ApiError && e.status === 400
            ? e.message
            : "프로필 사진을 바꾸지 못했어요",
      );
    } finally {
      setBusy(false);
      if (file.current) file.current.value = "";
    }
  }

  function upload(f: File) {
    const form = new FormData();
    form.append("photo", f);
    void run(() => api.upload<Member>("/api/v1/me/avatar", form));
  }

  return (
    <div className="avatar-edit" ref={box} style={{ width: size, height: size }}>
      <AvatarFace url={member.avatarUrl} size={size} />
      {busy && <span className="avatar-busy" aria-hidden="true" />}
      <button
        type="button"
        className="avatar-edit-button"
        aria-label="프로필 사진 바꾸기"
        title="프로필 사진 바꾸기"
        aria-haspopup="menu"
        aria-expanded={open}
        disabled={busy}
        onClick={() => setOpen((v) => !v)}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 8h3l2-3h6l2 3h3v11H4z" />
          <circle cx="12" cy="13" r="3.5" />
        </svg>
      </button>
      <input
        ref={file}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) upload(f);
        }}
      />
      {open && (
        <div className="avatar-menu" role="menu">
          <button type="button" role="menuitem" onClick={() => file.current?.click()}>
            사진 올리기
          </button>
          {member.avatarUrl && (
            <button type="button" role="menuitem" onClick={() => void run(() => api.delete<Member>("/api/v1/me/avatar"))}>
              기본 아이콘으로
            </button>
          )}
        </div>
      )}
      {error && (
        <p className="avatar-error" role="alert">
          {error}
          <button type="button" aria-label="닫기" onClick={() => setError(null)}>
            ×
          </button>
        </p>
      )}
    </div>
  );
}
