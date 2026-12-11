"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { brandHref, categoryName, productHref, won, type PriceTier, type RoomFor } from "@/lib/room";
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

/**
 * 가격 표시. 예상가(같은 품목 평균으로 채운 값)도 따로 표시하지 않는다.
 * estimated 는 부르는 곳을 바꾸지 않으려고 받아만 둔다
 */
export function PriceText({ krw, large }: { krw?: number | null; estimated?: boolean; large?: boolean }) {
  if (!krw) return null;
  return <p className={large ? "price large" : "price"}>{won(krw)}</p>;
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

/** 북마크 하트 (머리의 북마크 아이콘도 같은 하트). 누르면 바로 바뀌고, 실패하면 되돌린다 */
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
        <path d="M12 20.5s-7.5-4.6-9.6-9.2C.9 8 3 4.5 6.5 4.5c2 0 3.5 1.1 4.5 2.6 1-1.5 2.5-2.6 4.5-2.6 3.5 0 5.6 3.5 4.1 6.8-2.1 4.6-7.6 9.2-7.6 9.2z" />
      </svg>
    </button>
  );
}

/** 상품 사진 위 장바구니 아이콘 (하트 위). 담으면 잠깐 빨갛게 체크로 바뀐다 */
export function CartIconButton({ itemId }: { itemId: string }) {
  const requireLogin = useRequireLogin();
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle");
  async function add() {
    if (!requireLogin()) return;
    setState("busy");
    try {
      await addToCart(itemId);
      setState("done");
    } catch {
      setState("error");
    } finally {
      setTimeout(() => setState("idle"), 1600);
    }
  }
  const label = state === "done" ? "장바구니에 담았어요" : state === "error" ? "담지 못했어요. 다시 눌러 주세요" : "장바구니 담기";
  return (
    <button
      type="button"
      className={["heart", "cart-icon", state === "done" && "done", state === "error" && "error"].filter(Boolean).join(" ")}
      aria-label={label}
      title={label}
      disabled={state === "busy"}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        void add();
      }}
    >
      {state === "done" ? (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M5 12.5l4.5 4.5L19 7.5" />
        </svg>
      ) : (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M3 4h2.5l2.2 11h10.6l2-8H7" />
          <circle cx="9.5" cy="19.5" r="1.4" />
          <circle cx="17" cy="19.5" r="1.4" />
        </svg>
      )}
      <span className="sr-only" aria-live="polite">
        {state === "done" ? "장바구니에 담았어요" : ""}
      </span>
    </button>
  );
}

/** 장바구니 담기 (상세·구매 기록의 글자 버튼). 담으면 잠깐 "담았어요" */
export function CartButton({ itemId, large, label = "장바구니 담기" }: { itemId: string; large?: boolean; label?: string }) {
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
        {/* 사진 오른쪽 위: 장바구니 담기 → 북마크 하트 */}
        <span className="card-actions">
          <CartIconButton itemId={product.itemId} />
          <BookmarkButton itemId={product.itemId} />
        </span>
      </Link>
      <div className="shop-card-body">
        <p className="shop-card-eyebrow">
          {label ?? categoryName(product.category)}
          {product.brand && (
            <>
              <span className="muted"> · </span>
              <Link href={brandHref(product.brand)} className="card-brand">
                {product.brand}
              </Link>
            </>
          )}
        </p>
        <Link href={href} className="shop-card-name" title={product.name}>
          {product.name}
        </Link>
        <PriceText krw={product.priceKrw} estimated={product.priceEstimated} />
        <div className="card-meta">
          {!!product.ratingCount && product.ratingCount > 0 && (
            <span className="muted small-text">리뷰 {product.ratingCount.toLocaleString()}개</span>
          )}
        </div>
        {footer && <div className="shop-card-actions">{footer}</div>}
      </div>
    </article>
  );
}

/** 상품 카드 그리드. 보이는 상품들의 북마크 여부를 한 번에 읽어 둔다 */
export function ShopGrid({ children }: { children: React.ReactNode }) {
  return <div className="shop-grid">{children}</div>;
}
