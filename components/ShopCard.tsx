"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { checkout, type Checkout } from "@/lib/payments";
import { CheckoutSheet } from "./CheckoutSheet";
import { brandHref, categoryName, productHref, won, type PriceTier, type RoomFor } from "@/lib/room";
import { addToCart, bookmarkCount, setBookmark, useBookmarked } from "@/lib/shopping";
import { useSession } from "@/lib/session";
import { Busy } from "./Loading";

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
        <path d="M12 20.6 4.7 13.5C2.9 11.7 2.2 10.3 2.2 8.6 2.2 5.7 4.4 3.5 7.2 3.5c1.9 0 3.6.9 4.8 2.6 1.2-1.7 2.9-2.6 4.8-2.6 2.8 0 5 2.2 5 5.1 0 1.7-.7 3.1-2.5 4.9z" />
      </svg>
    </button>
  );
}

/** 상세 화면 하트: 동그라미 없이 하트 + 아래에 담은 사람 수. 누르면 북마크하고 숫자도 바로 바뀐다 */
export function BookmarkCount({ itemId }: { itemId: string }) {
  const on = useBookmarked(itemId);
  const requireLogin = useRequireLogin();
  // 서버 숫자와, 그 숫자를 받았을 때의 내 하트 상태. 지금 상태와 다르면 그만큼 더하거나 뺀다
  const [fetched, setFetched] = useState<{ count: number; on: boolean } | null>(null);
  useEffect(() => {
    let stopped = false;
    // 하트를 누른 직후엔 서버 반영을 잠깐 기다렸다 다시 센다
    const timer = setTimeout(() => {
      bookmarkCount(itemId)
        .then((count) => !stopped && setFetched({ count, on }))
        .catch(() => undefined);
    }, fetched ? 700 : 0);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itemId, on]);
  const count = fetched ? Math.max(0, fetched.count + (on === fetched.on ? 0 : on ? 1 : -1)) : null;
  return (
    <button
      type="button"
      className={on ? "heart-count on" : "heart-count"}
      aria-pressed={on}
      aria-label={on ? "북마크에서 빼기" : "북마크하기"}
      onClick={() => {
        if (requireLogin()) void setBookmark(itemId, !on).catch(() => undefined);
      }}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 20.6 4.7 13.5C2.9 11.7 2.2 10.3 2.2 8.6 2.2 5.7 4.4 3.5 7.2 3.5c1.9 0 3.6.9 4.8 2.6 1.2-1.7 2.9-2.6 4.8-2.6 2.8 0 5 2.2 5 5.1 0 1.7-.7 3.1-2.5 4.9z" />
      </svg>
      <span>{count == null ? "\u00a0" : count.toLocaleString()}</span>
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

/**
 * 바로 구매하기 (상세 화면): 장바구니에 담고 그 상품만 결제 대기 주문으로 만든 뒤 토스 결제창을 연다.
 * 결제가 승인되면 성공 화면(/cart/payment/success), 아니면 실패 화면으로 간다
 */
export function BuyNowButton({ itemId }: { itemId: string }) {
  const requireLogin = useRequireLogin();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [paying, setPaying] = useState<Checkout | null>(null);
  async function buy() {
    if (busy || !requireLogin()) return;
    setBusy(true);
    setError(null);
    try {
      await addToCart(itemId);
      setPaying(await checkout([itemId]));
    } catch (e) {
      setError(e instanceof Error ? e.message : "결제를 준비하지 못했어요");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <button type="button" className="button large buy-now-button" disabled={busy} onClick={() => void buy()}>
        {busy ? "결제 준비 중…" : error ? `${error}. 다시 눌러 주세요` : "바로 구매하기"}
      </button>
      {paying && <CheckoutSheet checkout={paying} onClose={() => setPaying(null)} />}
    </>
  );
}

/**
 * 장바구니 담기 (상세·구매 기록의 글자 버튼).
 * 담으면 잠깐 "✓ 담았어요 · 장바구니 보기"로 바뀌고, 그 사이에 누르면 같은 상품을 또 담지 않고 장바구니로 간다
 * (실수로 두 번 눌러 2개가 담기지 않게). 잠시 뒤 다시 "장바구니 담기"로 돌아와 수량을 더 담을 수 있다
 */
export function CartButton({ itemId, large, label = "장바구니 담기" }: { itemId: string; large?: boolean; label?: string }) {
  const requireLogin = useRequireLogin();
  const router = useRouter();
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle");
  async function add() {
    if (!requireLogin()) return;
    setState("busy");
    try {
      await addToCart(itemId);
      setState("done");
      setTimeout(() => setState("idle"), 3000);
    } catch {
      setState("error");
      setTimeout(() => setState("idle"), 1800);
    }
  }
  return (
    <button
      type="button"
      className={[large ? "button cart-button large" : "button outline cart-button", state === "done" && "is-done"].filter(Boolean).join(" ")}
      disabled={state === "busy"}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (state === "done") router.push("/cart");
        else void add();
      }}
    >
      {state === "busy" ? (
        <Busy label="담는 중" />
      ) : state === "done" ? (
        // 큰 버튼(상세)은 길게, 좁은 버튼(구매 기록)은 두 줄로 꺾이지 않게 짧게
        large ? "✓ 담았어요 · 장바구니 보기" : "✓ 장바구니 보기"
      ) : state === "error" ? (
        "다시 시도해 주세요"
      ) : (
        label
      )}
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
  onQuickView,
}: {
  product: CardProduct;
  /** 방 분석에서 왔으면 상세의 어울리는 조합도 그 방 기준 */
  room?: string;
  roomFor?: RoomFor;
  /** 품목 대신 위에 붙일 이름 (예: 세트에서 "협탁") */
  label?: string;
  highlight?: boolean;
  footer?: React.ReactNode;
  /** 주면 사진·이름을 눌렀을 때 상세 화면 대신 간략히 보기를 연다 (새 탭 열기·가운데 클릭은 그대로 상세) */
  onQuickView?: () => void;
}) {
  const href = productHref(product.itemId, room, roomFor);
  const quick = onQuickView
    ? (e: React.MouseEvent) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        onQuickView();
      }
    : undefined;
  return (
    <article className={highlight ? "shop-card highlight" : "shop-card"}>
      <Link href={href} className="shop-card-image" onClick={quick}>
        {product.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={product.imageUrl} alt={product.name} loading="lazy" />
        ) : (
          <span className="muted small-text">사진 없음</span>
        )}
        {onQuickView && (
          <span className="quick-hint" aria-hidden="true">
            간략히 보기
          </span>
        )}
        {/* 사진 오른쪽 위: 북마크 하트만. 장바구니 담기는 상세 화면에서 (가구는 크기·소재를 보고 담게) */}
        <span className="card-actions">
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
        <Link href={href} className="shop-card-name" title={product.name} onClick={quick}>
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
