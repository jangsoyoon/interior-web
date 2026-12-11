"use client";

import { TrendingTicker } from "./TrendingTicker";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { useEffect, useRef, useState } from "react";
import { anchorCategories, categoryName, searchCategories } from "@/lib/room";
import { useSession } from "@/lib/session";
import { AvatarFace } from "./MemberAvatar";
import { resetShopping, useCartCount } from "@/lib/shopping";
import { AnimatedLogo } from "./AnimatedLogo";

/** 위쪽 탭: 쇼핑(전체 상품) · 집 구경(공개 사진) · 내 집 꾸미기(사진으로 추천받기). 내 보드는 어느 탭에도 속하지 않는다 (모델 실험 화면 /reviewers 는 주소로만 연다) */
const TABS = [
  { href: "/", label: "쇼핑", match: (p: string) => p === "/" || p.startsWith("/products") || p.startsWith("/category") },
  { href: "/homes", label: "집 구경", match: (p: string) => (p.startsWith("/homes") && !p.startsWith("/homes/looks")) || p.startsWith("/pins") || p.startsWith("/members") },
  {
    href: "/start",
    label: "내 집 꾸미기",
    match: (p: string) => p.startsWith("/start") || p.startsWith("/rooms") || p.startsWith("/homes/looks"),
  },
];

export function Header() {
  const { member } = useSession();
  const pathname = usePathname() ?? "/";
  const cartCount = useCartCount(!!member);
  return (
    <header className="header">
      <div className="header-inner">
        <div className="header-left">
          {/* 이미 첫 화면이면 링크가 아무것도 안 해서, 맨 위로 올린 뒤 새로 고친다 (추천·인기 상품을 다시 받는다) */}
          <Link
            href="/"
            aria-label="룸메이트 처음으로"
            onClick={(e) => {
              if (pathname !== "/") return;
              e.preventDefault();
              // 새로 고친 뒤 브라우저가 예전 스크롤 위치로 돌아가지 않게
              if ("scrollRestoration" in history) history.scrollRestoration = "manual";
              window.scrollTo(0, 0);
              window.location.reload();
            }}
          >
            <AnimatedLogo size={34} />
          </Link>
          <nav className="header-tabs" aria-label="주 메뉴">
            {TABS.map((tab) => {
              const on = tab.match(pathname);
              return (
                <Link key={tab.href} href={tab.href} className={on ? "header-tab on" : "header-tab"} aria-current={on ? "page" : undefined}>
                  {tab.label}
                </Link>
              );
            })}
          </nav>
        </div>
        <HeaderSearch />
        <TrendingTicker />
        <nav className="header-nav">
          <Link href="/me?tab=bookmarks" className="icon-link" aria-label="북마크">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 20.6 4.7 13.5C2.9 11.7 2.2 10.3 2.2 8.6 2.2 5.7 4.4 3.5 7.2 3.5c1.9 0 3.6.9 4.8 2.6 1.2-1.7 2.9-2.6 4.8-2.6 2.8 0 5 2.2 5 5.1 0 1.7-.7 3.1-2.5 4.9z" />
            </svg>
          </Link>
          <Link href="/cart" className="icon-link" aria-label={cartCount ? `장바구니 ${cartCount}개` : "장바구니"}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M3 4h2.5l2.2 11h10.6l2-8H7" />
              <circle cx="9.5" cy="19.5" r="1.4" />
              <circle cx="17" cy="19.5" r="1.4" />
            </svg>
            {!!cartCount && <span className="badge">{cartCount > 99 ? "99+" : cartCount}</span>}
          </Link>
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

/**
 * 쇼핑 검색 (오늘의집처럼 머리 가운데).
 * 품목 이름(한글 별칭 포함: 침대, 러그…)과 똑같으면 그 품목 목록으로, 아니면 상품 이름 검색으로 첫 화면에 보낸다
 */
function HeaderSearch() {
  return (
    <Suspense fallback={<div className="header-search" />}>
      <SearchBox />
    </Suspense>
  );
}

function SearchBox() {
  const router = useRouter();
  const params = useSearchParams();
  const pathname = usePathname();
  const current = pathname === "/" ? (params.get("q") ?? (params.get("category") ? categoryName(params.get("category")!) : "")) : "";
  const [value, setValue] = useState(current);
  const [categories, setCategories] = useState<string[]>([]);

  useEffect(() => setValue(current), [current]);
  useEffect(() => {
    anchorCategories()
      .then(setCategories)
      .catch(() => setCategories([]));
  }, []);

  function submit() {
    const text = value.trim();
    if (!text) return router.push("/");
    const matched = searchCategories(text, categories)[0];
    if (matched && categoryName(matched) === text) return router.push(`/?cats=${encodeURIComponent(matched)}`);
    router.push(`/?q=${encodeURIComponent(text)}`);
  }

  return (
    <form
      className="header-search"
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="11" cy="11" r="6.5" />
        <path d="M16 16l4.5 4.5" />
      </svg>
      <input type="search" aria-label="쇼핑 검색" placeholder="침대, 러그, 원목 협탁…" value={value} onChange={(e) => setValue(e.target.value)} />
    </form>
  );
}

/** 프로필 버튼 → 드롭다운 (내 보드, 마이페이지, 로그아웃). 바깥을 누르거나 Esc 를 누르면 닫힌다 */
function ProfileMenu({ nickname }: { nickname: string }) {
  const router = useRouter();
  const { signOut, member } = useSession();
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
    resetShopping();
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
        <AvatarFace url={member?.avatarUrl} size={30} />
      </button>
      {open && (
        <div className="dropdown" role="menu">
          <p className="dropdown-head">{nickname}님</p>
          {/* 마이페이지를 맨 위에 (구매 기록은 마이페이지 첫 탭). 북마크·장바구니는 바로 옆 아이콘이 있어서 메뉴에 다시 넣지 않는다 */}
          <Link href="/me" role="menuitem" className="dropdown-item" onClick={() => setOpen(false)}>
            마이페이지
          </Link>
          <Link href="/boards" role="menuitem" className="dropdown-item" onClick={() => setOpen(false)}>
            내 보드
          </Link>
          <button type="button" role="menuitem" className="dropdown-item" onClick={() => void logout()}>
            로그아웃
          </button>
        </div>
      )}
    </div>
  );
}
