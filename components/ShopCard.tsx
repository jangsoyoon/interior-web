"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { categoryName, priceTierName, productHref, won, type PriceTier, type RoomFor } from "@/lib/room";
import { addToCart, setBookmark, useBookmarked } from "@/lib/shopping";
import { useSession } from "@/lib/session";

/** 카드에 필요한 만큼 (전체 상품·추천·북마크 응답이 모두 이 모양을 갖는다) */
export interface CardProduct {
  itemId: string;
  name: string;
  category: string;
  imageUrl: string | null;
  priceTier?: PriceTier | null;
  brand?: string | null;
  hiddenGem?: boolean;
  ratingCount?: number;
  priceKrw?: number | null;
  priceEstimated?: boolean;
}

/** 가격 표시. 예상가면 작게 "예상가"를 붙인다 */
export function PriceText({ krw, estimated, large }: { krw?: number | null; estimated?: boolean; large?: boolean }) {
  if (!krw) return null;
  return (
    <p className={large ? "price large" : "price"}>
      {estimated && <span className="price-note">예상가</span>}
      {won(krw)}
    </p>
  )
}

/** 로그인이 필요한 동작이면 로그인 화면으로 (돌아올 주소를 붙여서) */
export function useRequireLogin() {
  const router = useRouter();
  const { member } = useSession();
  return () => {
    if (member) return true;
    router.push(`/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`);
    return false;
  };
}

/** 북마크 하트. 누르면 바로 바뀌고, 실패하면 되돌린다 */
export function BookmarkButton({ itemId, large }: { itemId: string; large?: boolean }) {
  const on = useBookmarked(itemId);
  const requireLogin = useRequireLogin();
  return (
    <button
      type="button"
      className={["heart", on && "on", large && "large"].filter(Boolean).join(" ")}
      aria-pressed={on}
      aria-label={on ? "북마크에서 빼기" : "북마크하기"}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (requireLogin()) void setBookmark(itemId, !on).catch(() => undefined);
      }}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.5 3 5 6.5 5c2 0 3.5 1.1 4.5 2.6C12 6.1 13.5 5 15.5 5 19 5 21.1 8.5 19.6 11.8 17.5 16.4 12 21 12 21z" />
      </svg>
    </button>
  );
}

/** 장바구니 담기. 담으면 잠깐 "담았어요" */
export function CartButton({ itemId, large, label = "장바구니" }: { itemId: string; large?: boolean; label?: string }) {
  const requireLogin = useRequireLogin();
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle");
  async function add() {
    if (!requireLogin()) return;
    setState("busy");
    try {
      await addToCart(itemId);
      setState("done");
      setTimeout(() => setState("idle"), 1800);
    } catch {
      setState("error");
      setTimeout(() => setState("idle"), 1800);
    }
  }
  return (
    <button
      type="button"
      className={large ? "button cart-button large" : "button outline cart-button"}
      disabled={state === "busy"}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        void add();
      }}
    >
      {state === "busy" ? "담는 중…" : state === "done" ? "✓ 담았어요" : state === "error" ? "다시 시도해 주세요" : label}
    </button>
  );
}

/**
 * 쇼핑몰 상품 카드: 큰 사진(위에 북마크 하트), 품목·브랜드, 이름, 가격대, 장바구니.
 * 카드를 누르면 상세 화면 (비슷한 상품 + 어울리는 조합)
 */
export function ShopCard({
  product,
  room,
  roomFor,
  label,
  highlight,
  footer,
}: {
  product: CardProduct;
  /** 방 분석에서 왔으면 상세의 어울리는 조합도 그 방 기준 */
  room?: string;
  roomFor?: RoomFor;
  /** 품목 대신 위에 붙일 이름 (예: 세트에서 "협탁") */
  label?: string;
  highlight?: boolean;
  footer?: React.ReactNode;
}) {
  const href = productHref(product.itemId, room, roomFor);
  return (
    <article className={highlight ? "shop-card highlight" : "shop-card"}>
      <Link href={href} className="shop-card-image">
        {product.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={product.imageUrl} alt={product.name} loading="lazy" />
        ) : (
          <span className="muted small-text">사진 없음</span>
        )}
        <BookmarkButton itemId={product.itemId} />
      </Link>
      <div className="shop-card-body">
        <p className="shop-card-eyebrow">
          {label ?? categoryName(product.category)}
          {product.brand && <span className="muted"> · {product.brand}</span>}
        </p>
        <Link href={href} className="shop-card-name" title={product.name}>
          {product.name}
        </Link>
        <PriceText krw={product.priceKrw} estimated={product.priceEstimated} />
        <div className="card-meta">
          {product.priceTier && <span className="tag">{priceTierName[product.priceTier]}</span>}
          {product.hiddenGem && <span className="tag mint">숨은 명품</span>}
          {!!product.ratingCount && product.ratingCount > 0 && (
            <span className="muted small-text">평가 {product.ratingCount.toLocaleString()}개</span>
          )}
        </div>
        <div className="shop-card-actions">
          <CartButton itemId={product.itemId} />
          {footer}
        </div>
      </div>
    </article>
  );
}

/** 상품 카드 그리드. 보이는 상품들의 북마크 여부를 한 번에 읽어 둔다 */
export function ShopGrid({ children }: { children: React.ReactNode }) {
  return <div className="shop-grid">{children}</div>;
}
