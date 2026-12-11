"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { productHref } from "@/lib/room";
import { useTrending, type Trending } from "@/lib/trending";

/** 순위 변화 표시: NEW(빨강 글자) · ▲(빨강) · ▼(파랑) · –(회색) */
function Change({ t }: { t: Trending }) {
  if (t.addedBy > 0 && t.change === "new") return <span className="tk-change new">NEW</span>;
  if (t.addedBy > 0 && t.change === "up") return <span className="tk-change up" aria-label={`${t.steps}계단 상승`} />;
  if (t.addedBy > 0 && t.change === "down") return <span className="tk-change down" aria-label={`${t.steps}계단 하락`} />;
  return <span className="tk-change same" aria-label="변동 없음">–</span>;
}

const ROTATE_MS = 3000;
/** 한 줄 높이 (CSS .ticker-item 과 같게). 묶음 전체 높이의 %가 아니라 줄 단위로 올린다 */
const LINE = 19;

/**
 * 머리의 "지금 많이 담는 상품" (인기 검색어처럼): 1~10위가 한 줄씩 위로 넘어가고, ∨ 를 누르면 10위까지 펼친다.
 * 최근 7일 북마크·장바구니에 담은 회원 수 순 (모자라면 인기 순으로 채운다)
 */
export function TrendingTicker() {
  const items = useTrending(10);
  const [index, setIndex] = useState(0);
  const [open, setOpen] = useState(false);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
  }, []);
  const [paused, setPaused] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!items?.length || open || paused) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => setIndex((i) => (i + 1) % items.length), ROTATE_MS);
    return () => window.clearInterval(timer);
  }, [items, open, paused]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!items || items.length === 0) return null;

  return (
    <div
      className="ticker"
      ref={box}
      // 올리면 바로 10위까지 펼치고, 벗어나면 잠깐 뒤에 접는다 (줄과 펼친 창 사이 틈을 지나가도 닫히지 않게)
      onMouseEnter={() => {
        if (closeTimer.current) clearTimeout(closeTimer.current);
        setPaused(true);
        setOpen(true);
      }}
      onMouseLeave={() => {
        setPaused(false);
        closeTimer.current = setTimeout(() => setOpen(false), 180);
      }}
    >
      <div className="ticker-line" aria-live="off">
        <div className="ticker-roll" style={{ transform: `translateY(-${index * LINE}px)` }}>
          {items.map((t, i) => (
            <Link key={t.product.itemId} href={productHref(t.product.itemId)} className="ticker-item" tabIndex={i === index ? 0 : -1}>
              <span className="tk-rank">{i + 1}</span>
              <Change t={t} />
              <span className="tk-name">{t.product.name}</span>
            </Link>
          ))}
        </div>
      </div>
      <button
        type="button"
        className={open ? "ticker-toggle open" : "ticker-toggle"}
        aria-expanded={open}
        aria-label={open ? "많이 담는 상품 접기" : "많이 담는 상품 10위까지 보기"}
        onClick={() => setOpen(!open)}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>

      {open && (
        <div className="ticker-panel" role="dialog" aria-label="지금 많이 담는 상품">
          <div className="ticker-panel-head">
            <strong>지금 많이 담는 상품</strong>
            <span className="muted small-text">최근 7일 북마크·장바구니</span>
          </div>
          <ol>
            {items.map((t, i) => (
              <li key={t.product.itemId}>
                <Link href={productHref(t.product.itemId)} className="ticker-row" onClick={() => setOpen(false)}>
                  <span className="tk-rank">{i + 1}</span>
                  <Change t={t} />
                  <span className="tk-name">{t.product.name}</span>
                </Link>
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}
