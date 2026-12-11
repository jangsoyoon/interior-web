"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { categoryName, priceTierName, productHref, won } from "@/lib/room";
import { PriceText } from "@/components/ShopCard";
import { changeCartQuantity, getCart, removeFromCart, type Cart } from "@/lib/shopping";
import { useSession } from "@/lib/session";

/** 장바구니: 사고 싶은 상품과 수량. 결제는 아직 없어서 모아 두는 목록까지 */
export function CartPage() {
  const router = useRouter();
  const { member } = useSession();
  const [cart, setCart] = useState<Cart | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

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

  if (!member) return <p className="muted">불러오는 중…</p>;

  return (
    <div className="page-lg">
      <div className="page-head">
        <h1 className="display-sm">장바구니</h1>
        {cart && cart.lines.length > 0 && <p className="lead-lg">상품 {cart.lines.length}종 · 모두 {cart.totalQuantity}개</p>}
      </div>
      {error && <p className="error">{error}</p>}
      {!cart && !error && <p className="muted">불러오는 중…</p>}
      {cart && cart.lines.length === 0 && (
        <section className="empty-panel">
          <p className="title-sm">장바구니가 비어 있어요</p>
          <p className="muted">마음에 드는 상품의 “장바구니”를 눌러 담아 보세요.</p>
          <Link href="/" className="button">
            상품 보러 가기
          </Link>
        </section>
      )}
      {cart && cart.lines.length > 0 && (
        <ul className="cart-list">
          {cart.lines.map(({ product, quantity }) => (
            <li key={product.itemId} className="cart-line">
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
                {product.priceTier && <span className="tag">{priceTierName[product.priceTier]}</span>}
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
                <button
                  type="button"
                  className="link-plain small-text"
                  disabled={busy !== null}
                  onClick={() => void act(product.itemId, () => removeFromCart(product.itemId))}
                >
                  빼기
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {cart && cart.lines.length > 0 && (
        <section className="cart-summary">
          <span>총 상품 금액</span>
          <strong>{won(cart.lines.reduce((sum, l) => sum + (l.product.priceKrw ?? 0) * l.quantity, 0))}</strong>
        </section>
      )}
      {cart && cart.lines.length > 0 && (
        <p className="muted small-text cart-note">가격은 시연용이에요 (아마존 가격을 원화로 바꾼 값, 예상가는 같은 품목 평균). 주문·결제(테스트)는 곧 붙어요.</p>
      )}
    </div>
  );
}
