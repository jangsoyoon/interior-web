"use client";

import Link from "next/link";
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
            <Link href="/me" className="chip">
              {member.nickname}님
            </Link>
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
