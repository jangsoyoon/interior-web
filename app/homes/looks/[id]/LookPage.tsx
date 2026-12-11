"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ApiError } from "@/lib/api";
import { getLook, type CuratedLook } from "@/lib/looks";
import { addToCart } from "@/lib/shopping";
import { won } from "@/lib/room";
import { ShopCard, ShopGrid, useRequireLogin } from "@/components/ShopCard";
import { Loading, Busy } from "@/components/Loading";

/** 큐레이터가 꾸민 방: 제목·이야기 → 상품마다 고른 이유 → 이 방 전체 담기 */
export function LookPage({ lookId }: { lookId: string }) {
  const [look, setLook] = useState<CuratedLook | null>(null);
  const [error, setError] = useState<string | null>(null);
  const requireLogin = useRequireLogin();
  const [cart, setCart] = useState<"idle" | "busy" | "done" | "error">("idle");

  useEffect(() => {
    getLook(lookId)
      .then(setLook)
      .catch((e: unknown) => setError(e instanceof ApiError && e.status === 404 ? "꾸민 방을 찾을 수 없어요" : "방을 불러오지 못했어요"));
  }, [lookId]);

  if (error) return <p className="error center">{error}</p>;
  if (!look) return <Loading label="불러오는 중" className="center" />;

  const items = look.items.filter((i) => i.product);
  const total = items.reduce((n, i) => n + (i.product?.priceKrw ?? 0), 0);

  async function addAll() {
    if (!requireLogin()) return;
    setCart("busy");
    try {
      for (const i of items) await addToCart(i.itemId);
      setCart("done");
    } catch {
      setCart("error");
    }
  }

  return (
    <div className="page-lg look-page">
      <nav className="crumbs" aria-label="위치">
        <Link href="/start">내 집 꾸미기</Link>
        <span aria-hidden="true">›</span>
        <span>분위기로 꾸민 방</span>
      </nav>
      <header className="look-hero">
        <p className="eyebrow-lg">MOOD ROOM · #{look.theme}</p>
        <h1 className="display-sm">{look.title}</h1>
        <p className="look-hero-story">{look.story}</p>
        <p className="muted small-text">룸메이트 큐레이터(AI)가 판매 중인 상품으로 꾸민 방이에요.</p>
      </header>

      <div className="set-cart">
        <div className="set-cart-text">
          <strong>이 방의 상품 {items.length}개</strong>
          {total > 0 && <span className="muted small-text">총 {won(total)}</span>}
        </div>
        {cart === "done" ? (
          <Link href="/cart" className="button outline">
            담았어요 · 장바구니 보기 →
          </Link>
        ) : (
          <button type="button" className="button" disabled={cart === "busy"} onClick={() => void addAll()}>
            {cart === "busy" ? <Busy label="담는 중" /> : cart === "error" ? "다시 담기" : "이 방 전체 담기"}
          </button>
        )}
      </div>

      <ShopGrid>
        {items.map((i) => (
          <ShopCard key={i.itemId} product={i.product!} footer={<p className="look-note">“{i.note}”</p>} />
        ))}
      </ShopGrid>
    </div>
  );
}
