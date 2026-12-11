"use client";

import { useEffect, useRef, useState } from "react";
import type { RoomFor } from "@/lib/room";
import { ShopCard, type CardProduct } from "./ShopCard";

/** 한 줄에 들어갈 카드 수: 카드 하나가 이 폭은 되도록 (넓은 화면 5개, 좁으면 줄어든다) */
const MIN_CARD = 230;
const MAX_PER_PAGE = 5;

/**
 * 상품 한 줄 + 쪽 넘기기 (‹ 1 / 4 ›). 쇼핑몰 상세의 "동일 브랜드 다른 상품"처럼
 * 한 번에 한 줄만 보여 주고 화살표로 다음 줄을 본다
 */
export function ProductCarousel({
  items,
  room,
  roomFor,
  labelOf,
}: {
  items: CardProduct[];
  room?: string;
  roomFor?: RoomFor;
  /** 품목 대신 카드 위에 붙일 이름 (예: "비슷한 3명이 좋아해요") */
  labelOf?: (item: CardProduct) => string | undefined;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [perPage, setPerPage] = useState(MAX_PER_PAGE);
  const [page, setPage] = useState(0);

  // 화면 폭이 바뀌면 한 줄 카드 수를 다시 정한다
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const fit = () => setPerPage(Math.max(2, Math.min(MAX_PER_PAGE, Math.floor(el.clientWidth / MIN_CARD))));
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const pages = Math.max(1, Math.ceil(items.length / perPage));
  const current = Math.min(page, pages - 1);
  useEffect(() => setPage(0), [items]);

  const shown = items.slice(current * perPage, current * perPage + perPage);

  return (
    <div className="carousel" ref={box}>
      <div className="carousel-row" style={{ gridTemplateColumns: `repeat(${perPage}, minmax(0, 1fr))` }}>
        {shown.map((p) => (
          <ShopCard key={p.itemId} product={p} room={room} roomFor={roomFor} label={labelOf?.(p)} />
        ))}
      </div>
      {pages > 1 && (
        <div className="carousel-pager">
          <button type="button" aria-label="이전" disabled={current === 0} onClick={() => setPage(current - 1)}>
            ‹
          </button>
          <span>
            <strong>{current + 1}</strong> / {pages}
          </span>
          <button type="button" aria-label="다음" disabled={current >= pages - 1} onClick={() => setPage(current + 1)}>
            ›
          </button>
        </div>
      )}
    </div>
  );
}
