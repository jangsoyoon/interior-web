"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useSession } from "@/lib/session";
import { Logo } from "./Logo";

export function Header() {
  const { member } = useSession();
  return (
    <header className="header">
      <div className="header-inner">
        <Link href="/" aria-label="룸메이트 처음으로">
          <Logo size={30} />
        </Link>
        <nav className="header-nav">
          {member === undefined ? null : member ? (
            <ProfileMenu nickname={member.nickname} />
          ) : (
            <Link href="/login" className="button small">
              로그인
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}

/** 프로필 버튼 → 드롭다운 (마이페이지, 로그아웃). 바깥을 누르거나 Esc 를 누르면 닫힌다 */
function ProfileMenu({ nickname }: { nickname: string }) {
  const router = useRouter();
  const { signOut } = useSession();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    const escape = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  async function logout() {
    setOpen(false);
    await signOut();
    router.replace("/");
  }

  return (
    <div className="profile-menu" ref={box}>
      <button
        type="button"
        className={open ? "avatar-button open" : "avatar-button"}
        aria-label={`${nickname}님 메뉴`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        {nickname.slice(0, 1)}
      </button>
      {open && (
        <div className="dropdown" role="menu">
          <p className="dropdown-head">{nickname}님</p>
          <Link href="/me" role="menuitem" className="dropdown-item" onClick={() => setOpen(false)}>
            마이페이지
          </Link>
          <button type="button" role="menuitem" className="dropdown-item" onClick={() => void logout()}>
            로그아웃
          </button>
        </div>
      )}
    </div>
  );
}
