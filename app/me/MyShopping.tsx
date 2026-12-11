"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { categoryName, productHref, won } from "@/lib/room";
import type { MyReview } from "@/lib/reviewers";
import { trackingOf } from "@/lib/tracking";
import { DeliveryTracking } from "./DeliveryTracking";
import { ORDER_STEPS, orderStatusLabel, type MyReview as MyReviewWritten, type Order, type WrittenReview } from "@/lib/orders";
import type { ProductSummary } from "@/lib/shopping";
import type { ReviewTarget } from "@/components/ReviewEditor";
import { CartButton, ShopCard, ShopGrid } from "@/components/ShopCard";
import { Loading, Busy } from "@/components/Loading";

const dateText = (iso: string) => {
  const d = new Date(iso);
  return `${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()}`;
};

function Empty({ title, text }: { title: string; text: string }) {
  return (
    <section className="empty-panel">
      <p className="title-sm">{title}</p>
      <p className="muted">{text}</p>
      <Link href="/" className="button">
        상품 보러 가기
      </Link>
    </section>
  );
}

function Thumb({ itemId, imageUrl }: { itemId: string; imageUrl: string | null }) {
  return (
    <Link href={productHref(itemId)} className="order-thumb">
      {imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={imageUrl} alt="" loading="lazy" />
      ) : null}
    </Link>
  );
}

function Stars({ rating }: { rating: number | null }) {
  const n = Math.round(rating ?? 0);
  return (
    <span className="review-stars" aria-label={`별점 ${rating ?? "-"}`}>
      {"★".repeat(n)}
      <span className="muted">{"★".repeat(5 - n)}</span>
    </span>
  );
}

/** 구매 기록 한 줄: 우리 서비스 주문의 상품, 또는 시연 회원의 학습 데이터 구매 */
interface Purchase {
  key: string;
  itemId: string;
  name: string;
  imageUrl: string | null;
  category?: string;
  brand?: string | null;
  priceKrw: number | null;
  quantity: number | null;
  /** 학습 데이터 구매에 남긴 리뷰 (고칠 수 없다) */
  history: MyReview | null;
}

/** 화면의 묶음 하나: 우리 서비스 주문 하나, 또는 학습 데이터 구매의 하루치 */
interface PurchaseGroup {
  key: string;
  at: string;
  order: Order | null;
  items: Purchase[];
}

function groupsOf(orders: Order[], history: MyReview[]): PurchaseGroup[] {
  const fromOrders: PurchaseGroup[] = orders.map((o) => ({
    key: o.orderId,
    at: o.placedAt,
    order: o,
    items: o.lines.map((l) => ({
      key: `${o.orderId}:${l.itemId}`,
      itemId: l.itemId,
      name: l.product?.name ?? l.name,
      imageUrl: l.product?.imageUrl ?? null,
      category: l.product?.category,
      brand: l.product?.brand,
      priceKrw: l.unitPriceKrw || null,
      quantity: l.quantity,
      history: null,
    })),
  }));
  const byDay = new Map<string, PurchaseGroup>();
  for (const h of history) {
    const day = dateText(h.reviewedAt);
    const group = byDay.get(day) ?? { key: `h:${day}`, at: h.reviewedAt, order: null, items: [] };
    group.items.push({
      key: `h:${h.product.itemId}`,
      itemId: h.product.itemId,
      name: h.product.name,
      imageUrl: h.product.imageUrl,
      category: h.product.category,
      brand: h.product.brand,
      priceKrw: h.product.priceKrw ?? null,
      quantity: null,
      history: h,
    });
    byDay.set(day, group);
  }
  return [...fromOrders, ...byDay.values()].sort((a, b) => b.at.localeCompare(a.at));
}

/** 구매 기록에 몇 개인지 (탭 숫자): 상품 줄 수 */
export const purchaseCount = (orders: Order[] | null, history: MyReview[] | null) =>
  orders && history ? groupsOf(orders, history).reduce((n, g) => n + g.items.length, 0) : undefined;

/** 내 리뷰에 몇 개인지: 직접 쓴 리뷰 + 학습 데이터 리뷰 (같은 상품이면 직접 쓴 것 하나) */
export const reviewCount = (written: WrittenReview[] | null, history: MyReview[] | null) => {
  if (!written || !history) return undefined;
  const mine = new Set(written.map((w) => w.review.itemId));
  return written.length + history.filter((h) => !mine.has(h.product.itemId)).length;
};

const shortDate = (iso: string) => {
  const d = new Date(iso);
  return `${d.getMonth() + 1}/${d.getDate()}(${"일월화수목금토"[d.getDay()]})`;
};

/** 주문 머리의 진행 단계: 주문 완료 › 상품 준비중 › 배송중 › 배송 완료 (지금 단계까지 칠한다) */
function OrderSteps({ order }: { order: Order }) {
  if (order.status === "CANCELLED") return <span className="order-status cancelled">주문 취소</span>;
  const current = ORDER_STEPS.findIndex((s) => s.status === order.status);
  return (
    <ol className="order-steps" aria-label={`배송 단계: ${orderStatusLabel(order.status)}`}>
      {ORDER_STEPS.map((s, i) => (
        <li key={s.status} className={i < current ? "done" : i === current ? "now" : undefined}>
          {s.label}
        </li>
      ))}
    </ol>
  );
}

/** 상품 줄의 상태 한 줄 */
function statusLine(order: Order | null) {
  if (!order) return "구매 확정";
  switch (order.status) {
    case "DELIVERED":
      return order.deliveredAt ? `배송 완료 · ${shortDate(order.deliveredAt)} 도착` : "배송 완료";
    case "SHIPPING": {
      const here = trackingOf(order).here;
      return here ? `배송중 · ${here}` : "배송중 · 곧 도착해요";
    }
    case "PREPARING":
      return "상품 준비중";
    case "PLACED":
      return "주문 완료";
    default:
      return "주문 취소";
  }
}

/**
 * 구매 기록: 주문마다 묶어 최근 순으로 (쇼핑몰 주문 내역처럼). 주문 머리에 날짜와 배송 단계, 배송 전이면 주문 취소.
 * 배송 완료된 상품에 리뷰 쓰기·고치기 (창). 학습 데이터 구매는 날짜별로 묶고, 그때 남긴 리뷰를 창으로 본다
 */
export function MyOrders({
  orders,
  history,
  written,
  justOrdered,
  onWrite,
  onCancel,
}: {
  orders: Order[] | null;
  history: MyReview[] | null;
  written: WrittenReview[] | null;
  justOrdered: boolean;
  onWrite: (target: ReviewTarget, initial: MyReviewWritten | null) => void;
  onCancel: (orderId: string) => Promise<void>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState<MyReview | null>(null);
  const [cancelling, setCancelling] = useState<string | null>(null);
  const [tracking, setTracking] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!orders || !history || !written) return <Loading label="불러오는 중" />;
  const groups = groupsOf(orders, history);
  if (groups.length === 0) return <Empty title="아직 구매한 상품이 없어요" text="장바구니에서 주문하면 여기에 쌓여요." />;

  const mine = new Map(written.map((w) => [w.review.itemId, w.review]));

  async function cancel(orderId: string) {
    if (!window.confirm("이 주문을 취소할까요?")) return;
    setCancelling(orderId);
    setError(null);
    try {
      await onCancel(orderId);
    } catch (e) {
      setError(e instanceof Error ? e.message : "주문을 취소하지 못했어요");
    } finally {
      setCancelling(null);
    }
  }

  return (
    <div className="orders">
      {justOrdered && (
        <p className="notice">
          주문이 완료됐어요. 배송은 시연용으로 몇 분 안에 진행돼요. "배송 조회"에서 상품이 어디쯤 왔는지 볼 수 있고, 배송이 끝나면 리뷰를 남겨 주세요.
        </p>
      )}
      {error && <p className="error">{error}</p>}
      {groups.map((group) => {
        const { order } = group;
        return (
          <section key={group.key} className={order?.status === "CANCELLED" ? "order-group cancelled" : "order-group"}>
            <div className="order-head">
              <h3 className="order-date">{dateText(group.at)}</h3>
              {order ? <OrderSteps order={order} /> : <span className="order-status">구매 확정</span>}
              {order && order.status !== "CANCELLED" && (
                <span className="order-head-actions">
                  {order.cancellable && (
                    <button
                      type="button"
                      className="link-button order-cancel"
                      disabled={cancelling !== null}
                      onClick={() => void cancel(order.orderId)}
                    >
                      {cancelling === order.orderId ? <Busy label="취소하는 중" /> : "주문 취소"}
                    </button>
                  )}
                  <button type="button" className="order-track" onClick={() => setTracking(order.orderId)}>
                    배송 조회
                  </button>
                </span>
              )}
            </div>
            {group.items.map((p) => {
              const review = mine.get(p.itemId) ?? null;
              const delivered = order?.status === "DELIVERED";
              const target: ReviewTarget = { itemId: p.itemId, name: p.name, imageUrl: p.imageUrl, category: p.category, brand: p.brand };
              return (
                <div key={p.key} className="order-row">
                  <Thumb itemId={p.itemId} imageUrl={p.imageUrl} />
                  <div className="order-body">
                    {p.category && (
                      <span className="shop-card-eyebrow">
                        {categoryName(p.category)}
                        {p.brand ? ` · ${p.brand}` : ""}
                      </span>
                    )}
                    <Link href={productHref(p.itemId)} className="order-name">
                      {p.name}
                    </Link>
                    <p className="price">
                      {p.priceKrw ? won(p.priceKrw * (p.quantity ?? 1)) : ""}
                      {p.quantity ? <span className="muted small-text"> · {p.quantity}개</span> : null}
                    </p>
                    <span className={delivered ? "order-line-status done" : "order-line-status"}>
                      {statusLine(order)}
                      {review || p.history ? " · 리뷰 작성 완료" : ""}
                    </span>
                  </div>
                  <div className="order-actions">
                    <CartButton itemId={p.itemId} label="다시 담기" />
                    {review ? (
                      <button type="button" className="button small outline" onClick={() => onWrite(target, review)}>
                        리뷰 고치기
                      </button>
                    ) : p.history ? (
                      <button
                        type="button"
                        className="button small outline"
                        onClick={() => {
                          setOpen(p.history);
                          dialog.current?.showModal();
                        }}
                      >
                        내 리뷰 보기
                      </button>
                    ) : delivered ? (
                      <button type="button" className="button small" onClick={() => onWrite(target, null)}>
                        리뷰 쓰기
                      </button>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </section>
        );
      })}

      {(() => {
        const target = tracking ? orders.find((o) => o.orderId === tracking) : undefined;
        return target ? <DeliveryTracking order={target} onClose={() => setTracking(null)} /> : null;
      })()}

      <dialog
        ref={dialog}
        className="settings-dialog review-dialog"
        aria-labelledby="review-dialog-title"
        onClick={(e) => e.target === e.currentTarget && dialog.current?.close()}
        onClose={() => setOpen(null)}
      >
        {open && (
          <div className="settings-body">
            <div className="settings-head">
              <h2 id="review-dialog-title" className="title-sm">
                내 리뷰
              </h2>
              <button type="button" className="settings-close" aria-label="닫기" onClick={() => dialog.current?.close()}>
                ×
              </button>
            </div>
            <div className="review-dialog-product">
              <Thumb itemId={open.product.itemId} imageUrl={open.product.imageUrl} />
              <div className="order-body">
                <span className="shop-card-eyebrow">
                  {categoryName(open.product.category)}
                  {open.product.brand ? ` · ${open.product.brand}` : ""}
                </span>
                <Link href={productHref(open.product.itemId)} className="order-name wrap">
                  {open.product.name}
                </Link>
              </div>
            </div>
            <div className="review-dialog-text">
              <Stars rating={open.rating} />
              <p className="review-dialog-title">“{open.title || "제목 없음"}”</p>
              <p className="muted small-text">{dateText(open.reviewedAt)} 작성</p>
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
}

/** 내 리뷰: 직접 쓴 리뷰(고칠 수 있다)가 먼저, 그다음 학습 데이터 리뷰 */
export function MyReviews({
  written,
  history,
  onWrite,
}: {
  written: WrittenReview[] | null;
  history: MyReview[] | null;
  onWrite: (target: ReviewTarget, initial: MyReviewWritten | null) => void;
}) {
  if (!written || !history) return <Loading label="불러오는 중" />;
  const mine = new Set(written.map((w) => w.review.itemId));
  const rest = history.filter((h) => !mine.has(h.product.itemId));
  if (written.length + rest.length === 0)
    return <Empty title="아직 남긴 리뷰가 없어요" text="구매한 상품에 리뷰를 남기면 여기에 모여요." />;
  return (
    <div className="review-grid">
      {written.map(({ review, product }) => (
        <div key={review.itemId} className="review-card">
          <Link href={productHref(review.itemId)} className="review-image">
            {product?.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={product.imageUrl} alt="" loading="lazy" />
            ) : null}
          </Link>
          <span className="review-body">
            {product && <span className="shop-card-eyebrow">{categoryName(product.category)}</span>}
            <Stars rating={review.rating} />
            <Link href={productHref(review.itemId)} className="review-title">
              “{review.title}”
            </Link>
            <span className="review-card-foot">
              <span className="muted small-text">{dateText(review.updatedAt)}</span>
              <button
                type="button"
                className="link-button"
                onClick={() =>
                  onWrite(
                    {
                      itemId: review.itemId,
                      name: product?.name ?? review.itemId,
                      imageUrl: product?.imageUrl ?? null,
                      category: product?.category,
                      brand: product?.brand,
                    },
                    review,
                  )
                }
              >
                고치기
              </button>
            </span>
          </span>
        </div>
      ))}
      {rest.map(({ product, rating, title, reviewedAt }) => (
        <Link key={product.itemId} href={productHref(product.itemId)} className="review-card">
          <span className="review-image">
            {product.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={product.imageUrl} alt="" loading="lazy" />
            ) : null}
          </span>
          <span className="review-body">
            <span className="shop-card-eyebrow">{categoryName(product.category)}</span>
            <Stars rating={rating} />
            <span className="review-title">“{title || "제목 없음"}”</span>
            <span className="muted small-text">{dateText(reviewedAt)}</span>
          </span>
        </Link>
      ))}
    </div>
  );
}

export function MyBookmarks({ items, error }: { items: ProductSummary[] | null; error: string | null }) {
  if (error) return <p className="error">{error}</p>;
  if (!items) return <Loading label="불러오는 중" />;
  if (items.length === 0) return <Empty title="북마크한 상품이 없어요" text="상품 사진의 하트를 누르면 여기에 모여요." />;
  return (
    <ShopGrid>
      {items.map((p) => (
        <ShopCard key={p.itemId} product={p} />
      ))}
    </ShopGrid>
  );
}
