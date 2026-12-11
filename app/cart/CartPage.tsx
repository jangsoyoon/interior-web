"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { categoryName, productHref, won } from "@/lib/room";
import { PriceText } from "@/components/ShopCard";
import { changeCartQuantity, getCart, removeFromCart, type Cart } from "@/lib/shopping";
import { checkout, type Checkout } from "@/lib/payments";
import { CheckoutSheet } from "@/components/CheckoutSheet";
import { useSession } from "@/lib/session";
import { Loading, Busy } from "@/components/Loading";

/**
 * 장바구니: 사고 싶은 상품과 수량. 체크한 상품만 지우거나 결제한다 (고른 게 없으면 전부).
 * 결제하기 → 서버가 결제 대기 주문을 만든다 → 토스 결제창(CheckoutSheet) → 성공·실패 화면 (/cart/payment/*)
 */
export function CartPage() {
  const router = useRouter();
  const { member } = useSession();
  const [cart, setCart] = useState<Cart | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const [paying, setPaying] = useState<Checkout | null>(null);

  useEffect(() => {
    if (member === null) router.replace("/login?next=/cart");
  }, [member, router]);

  useEffect(() => {
    if (!member) return;
    getCart()
      .then(setCart)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : "장바구니를 불러오지 못했어요"));
  }, [member]);

  async function act(itemId: string, work: () => Promise<Cart>) {
    setBusy(itemId);
    setError(null);
    try {
      setCart(await work());
    } catch (e) {
      setError(e instanceof Error ? e.message : "바꾸지 못했어요");
    } finally {
      setBusy(null);
    }
  }

  /** 체크한 상품을 한 줄씩 뺀다 (장바구니는 많아야 수십 줄이라 한 번에 지우는 API 를 따로 두지 않는다) */
  async function removeChecked() {
    const targets = [...checked];
    if (targets.length === 0) return;
    setBusy("checked");
    setError(null);
    try {
      let latest = cart;
      for (const itemId of targets) latest = await removeFromCart(itemId);
      setCart(latest);
      setChecked(new Set());
    } catch (e) {
      setError(e instanceof Error ? e.message : "지우지 못했어요");
      setCart(await getCart().catch(() => cart));
    } finally {
      setBusy(null);
    }
  }

  /** 고른 상품(없으면 전부)으로 결제 대기 주문을 만들고 결제창을 연다. 금액은 서버가 정한다 */
  async function order(itemIds: string[]) {
    setBusy("order");
    setError(null);
    try {
      setPaying(await checkout(itemIds));
    } catch (e) {
      setError(e instanceof Error ? e.message : "결제를 준비하지 못했어요");
    } finally {
      setBusy(null);
    }
  }

  function toggle(itemId: string) {
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(itemId)) next.delete(itemId);
      else next.add(itemId);
      return next;
    });
  }

  if (!member) return <Loading label="불러오는 중" />;

  const ids = cart?.lines.map((l) => l.product.itemId) ?? [];
  const selected = ids.filter((id) => checked.has(id));
  const allChecked = ids.length > 0 && selected.length === ids.length;

  return (
    <div className="page-lg">
      <div className="page-head">
        <h1 className="display-sm">장바구니</h1>
        {cart && cart.lines.length > 0 && (
          <p className="lead-lg">
            상품 {cart.lines.length}개 · 총 {cart.totalQuantity}개
          </p>
        )}
      </div>
      {error && <p className="error">{error}</p>}
      {!cart && !error && <Loading label="불러오는 중" />}
      {cart && cart.lines.length === 0 && (
        <section className="empty-panel">
          <p className="title-sm">장바구니가 비어 있어요</p>
          <p className="muted">마음에 드는 상품의 “장바구니 담기”를 눌러 보세요.</p>
          <Link href="/" className="button">
            상품 보러 가기
          </Link>
        </section>
      )}
      {cart && cart.lines.length > 0 && (
        <div className="cart-toolbar">
          <label className="check">
            <input
              type="checkbox"
              checked={allChecked}
              onChange={() => setChecked(allChecked ? new Set() : new Set(ids))}
            />
            전체 선택 <span className="muted">({selected.length}/{ids.length})</span>
          </label>
          {/* 올리브영처럼 늘 보이고(오른쪽 끝), 고른 상품이 없으면 누를 수 없다 */}
          <button
            type="button"
            className="cart-toolbar-action"
            disabled={busy !== null || selected.length === 0}
            onClick={() => void removeChecked()}
          >
            {busy === "checked" ? <Busy label="지우는 중" /> : "선택 삭제"}
          </button>
        </div>
      )}
      {cart && cart.lines.length > 0 && (
        <ul className="cart-list">
          {cart.lines.map(({ product, quantity }) => (
            <li key={product.itemId} className={checked.has(product.itemId) ? "cart-line checked" : "cart-line"}>
              <label className="check cart-check">
                <input
                  type="checkbox"
                  aria-label={`${product.name} 선택`}
                  checked={checked.has(product.itemId)}
                  onChange={() => toggle(product.itemId)}
                />
              </label>
              <Link href={productHref(product.itemId)} className="cart-image">
                {product.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={product.imageUrl} alt={product.name} />
                ) : (
                  <span className="muted small-text">사진 없음</span>
                )}
              </Link>
              <div className="cart-info">
                <p className="shop-card-eyebrow">
                  {categoryName(product.category)}
                  {product.brand && <span className="muted"> · {product.brand}</span>}
                </p>
                <Link href={productHref(product.itemId)} className="cart-name">
                  {product.name}
                </Link>
                <PriceText krw={product.priceKrw} estimated={product.priceEstimated} />
              </div>
              <div className="cart-controls">
                <div className="stepper" aria-label="수량">
                  <button
                    type="button"
                    aria-label="하나 빼기"
                    disabled={busy !== null || quantity <= 1}
                    onClick={() => void act(product.itemId, () => changeCartQuantity(product.itemId, quantity - 1))}
                  >
                    −
                  </button>
                  <span>{quantity}</span>
                  <button
                    type="button"
                    aria-label="하나 더"
                    disabled={busy !== null || quantity >= 99}
                    onClick={() => void act(product.itemId, () => changeCartQuantity(product.itemId, quantity + 1))}
                  >
                    +
                  </button>
                </div>
                {product.priceKrw && <p className="cart-line-total">{won(product.priceKrw * quantity)}</p>}
              </div>
            </li>
          ))}
        </ul>
      )}
      {cart && cart.lines.length > 0 && (() => {
        const target = selected.length > 0 ? cart.lines.filter((l) => checked.has(l.product.itemId)) : cart.lines;
        const total = target.reduce((sum, l) => sum + (l.product.priceKrw ?? 0) * l.quantity, 0);
        return (
          <section className="cart-summary cart-order">
            <dl className="cart-order-lines">
              <div>
                <dt>{selected.length > 0 ? `선택한 상품 ${selected.length}개` : "총 상품 금액"}</dt>
                <dd>{won(total)}</dd>
              </div>
              <div>
                <dt>배송비</dt>
                <dd>무료</dd>
              </div>
            </dl>
            <div className="cart-order-total">
              <span>결제 예정 금액</span>
              <strong>{won(total)}</strong>
            </div>
            <button
              type="button"
              className="button cart-order-button"
              disabled={busy !== null}
              onClick={() => void order(selected)}
            >
              {busy === "order" ? <Busy label="결제 준비 중" /> : selected.length > 0 ? `${selected.length}개 결제하기` : "전체 결제하기"}
            </button>
          </section>
        );
      })()}
      {paying && <CheckoutSheet checkout={paying} onClose={() => setPaying(null)} />}
    </div>
  );
}
