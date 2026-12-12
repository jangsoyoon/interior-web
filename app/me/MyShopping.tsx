"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { brandHref, categoryName, productHref, won } from "@/lib/room";
import type { MyReview } from "@/lib/reviewers";
import { trackingOf } from "@/lib/tracking";
import { DeliveryTracking } from "./DeliveryTracking";
import { fromDatasetReview, ORDER_STEPS, orderStatusLabel, type MyReview as MyReviewWritten, type Order, type WrittenReview } from "@/lib/orders";
import type { ProductSummary } from "@/lib/shopping";
import type { ReviewTarget } from "@/components/ReviewEditor";
import { useConfirm } from "@/components/ConfirmDialog";
import { CartButton, ShopCard, ShopGrid } from "@/components/ShopCard";
import { Loading, Busy } from "@/components/Loading";

/** 리뷰 창에 보이는 상품 (상품 요약이든 주문 줄이든 이만큼만 쓴다) */
type ReviewProduct = { itemId: string; name: string; imageUrl: string | null; category?: string; brand?: string | null };

/** 구매 기록의 "내 리뷰 보기" 창에 띄우는 리뷰. written: 직접 쓴 리뷰면 그 원본 (수정 창에 그대로) */
type ViewedReview = {
  product: ReviewProduct;
  rating: number | null;
  title: string;
  body?: string | null;
  reviewedAt: string;
  written?: MyReviewWritten;
};

/** 리뷰 쓰기·고치기 창 열기. deletable=false: 학습 데이터 리뷰를 고칠 때 (지울 내 리뷰가 아직 없다) */
type OnWrite = (target: ReviewTarget, initial: MyReviewWritten | null) => void;
/** 리뷰 삭제 (확인 창은 부르는 쪽에서). 지웠으면 true */
type OnDelete = (itemId: string) => Promise<boolean>;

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
  /** 학습 데이터 구매에 남긴 리뷰 (지웠으면 null) */
  history: MyReview | null;
  /** 학습 데이터 구매 (리뷰를 지웠으면 다시 쓸 수 있다) */
  dataset: boolean;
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
      dataset: false,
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
      history: h.hidden ? null : h,
      dataset: true,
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
  return written.length + history.filter((h) => !h.hidden && !mine.has(h.product.itemId)).length;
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
  onDelete,
  onCancel,
}: {
  orders: Order[] | null;
  history: MyReview[] | null;
  written: WrittenReview[] | null;
  justOrdered: boolean;
  onWrite: OnWrite;
  onDelete: OnDelete;
  onCancel: (orderId: string) => Promise<void>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  // 창에 띄운 리뷰: 학습 데이터 리뷰(history 그대로) 또는 직접 쓴 리뷰(written 에 원본, 연필로 수정·지우기 가능)
  const [open, setOpen] = useState<ViewedReview | null>(null);
  const show = (review: ViewedReview) => {
    setOpen(review);
    dialog.current?.showModal();
  };
  const [cancelling, setCancelling] = useState<string | null>(null);
  const [confirmDialog, confirm] = useConfirm();
  const [tracking, setTracking] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!orders || !history || !written) return <Loading label="불러오는 중" />;
  const groups = groupsOf(orders, history);
  if (groups.length === 0) return <Empty title="아직 구매한 상품이 없어요" text="장바구니에서 주문하면 여기에 쌓여요." />;

  const mine = new Map(written.map((w) => [w.review.itemId, w.review]));
  // 배송이 끝났는데 아직 리뷰를 안 쓴 상품 (목록 위에 몇 개인지 알리고, 첫 상품부터 바로 쓰게)
  const pending = groups.flatMap((g) =>
    g.order?.status === "DELIVERED" ? g.items.filter((p) => !mine.has(p.itemId) && !p.history) : [],
  );

  async function cancel(orderId: string) {
    if (!(await confirm({ title: "이 주문을 취소할까요?", confirmLabel: "주문 취소", cancelLabel: "닫기", danger: true }))) return;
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
      {pending.length > 0 && (
        <div className="review-pending">
          <span>
            아직 리뷰를 쓰지 않은 상품이 <b>{pending.length}개</b> 있어요
          </span>
          <button
            type="button"
            className="review-pending-link"
            onClick={() => {
              const p = pending[0];
              onWrite({ itemId: p.itemId, name: p.name, imageUrl: p.imageUrl, category: p.category, brand: p.brand }, null);
            }}
          >
            {pending.length > 1 ? "첫 상품부터 쓰기" : "리뷰 쓰기"}
          </button>
        </div>
      )}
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
                        {p.brand && (
                          <>
                            {" · "}
                            <Link href={brandHref(p.brand)} className="eyebrow-link">
                              {p.brand}
                            </Link>
                          </>
                        )}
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
                      <button
                        type="button"
                        className="button small outline"
                        onClick={() =>
                          show({
                            product: { itemId: p.itemId, name: p.name, imageUrl: p.imageUrl, category: p.category, brand: p.brand },
                            rating: review.rating,
                            title: review.title,
                            body: review.body,
                            reviewedAt: review.updatedAt,
                            written: review,
                          })
                        }
                      >
                        내 리뷰 보기
                      </button>
                    ) : p.history ? (
                      <button type="button" className="button small outline" onClick={() => show(p.history!)}>
                        내 리뷰 보기
                      </button>
                    ) : delivered || p.dataset ? (
                      <button type="button" className="button small review-write" onClick={() => onWrite(target, null)}>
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
              <span className="review-dialog-tools">
                <button
                  type="button"
                  className="review-edit"
                  aria-label="리뷰 수정"
                  title="리뷰 수정"
                  onClick={() => {
                    const review = open;
                    dialog.current?.close();
                    const target = targetOf(review.product.itemId, review.product);
                    onWrite(target, review.written ?? fromDatasetReview(review));
                  }}
                >
                  <PencilIcon />
                </button>
                <button
                  type="button"
                  className="review-edit review-delete"
                  aria-label="리뷰 삭제"
                  title="리뷰 삭제"
                  onClick={async () => {
                    if (await onDelete(open.product.itemId)) dialog.current?.close();
                  }}
                >
                  <TrashIcon />
                </button>
                <button type="button" className="settings-close" aria-label="닫기" onClick={() => dialog.current?.close()}>
                  ×
                </button>
              </span>
            </div>
            <div className="review-dialog-product">
              <Thumb itemId={open.product.itemId} imageUrl={open.product.imageUrl} />
              <div className="order-body">
                {open.product.category && (
                  <span className="shop-card-eyebrow">
                    {categoryName(open.product.category)}
                    {open.product.brand && (
                      <>
                        {" · "}
                        <Link href={brandHref(open.product.brand)} className="eyebrow-link">
                          {open.product.brand}
                        </Link>
                      </>
                    )}
                  </span>
                )}
                <Link href={productHref(open.product.itemId)} className="order-name wrap">
                  {open.product.name}
                </Link>
              </div>
            </div>
            <div className="review-dialog-text">
              <Stars rating={open.rating} />
              <p className="review-dialog-title">“{open.title || "제목 없음"}”</p>
              {open.body && <p className="review-dialog-body">{open.body}</p>}
              <p className="muted small-text">{dateText(open.reviewedAt)} 작성</p>
            </div>
            <div className="review-dialog-actions">
              <Link href={productHref(open.product.itemId)} className="button outline small">
                상품 보기
              </Link>
            </div>
          </div>
        )}
      </dialog>
      {confirmDialog}
    </div>
  );
}

/** 연필(수정) 아이콘: 내 공간·보드와 같은 모양 */
function PencilIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 20h4L19 9l-4-4L4 16z" />
      <path d="M13.5 6.5l4 4" />
    </svg>
  );
}

/** 휴지통(삭제) 아이콘 */
function TrashIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 7h16" />
      <path d="M9 7V4.5h6V7" />
      <path d="M6.5 7l1 13h9l1-13" />
      <path d="M10 11v5.5M14 11v5.5" />
    </svg>
  );
}

/** 내 리뷰 카드 하나: 카드는 눌리지 않고, 아래 연필 · 휴지통으로만 고치고 지운다 */
function ReviewCard({
  itemId,
  product,
  rating,
  title,
  date,
  focused,
  onEdit,
  onDelete,
}: {
  itemId: string;
  product: ProductSummary | null;
  rating: number | null;
  title: string;
  date: string;
  focused: boolean;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <div id={`review-${itemId}`} className={focused ? "review-card focused" : "review-card"}>
      <div className="review-card-open">
        <span className="review-image">
          {product?.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={product.imageUrl} alt="" loading="lazy" />
          ) : null}
        </span>
        <span className="review-body">
          {product && (
            <span className="shop-card-eyebrow">
              {categoryName(product.category)}
              {product.brand && (
                <>
                  {" · "}
                  <Link href={brandHref(product.brand)} className="eyebrow-link">
                    {product.brand}
                  </Link>
                </>
              )}
            </span>
          )}
          <Link href={productHref(itemId)} className="review-card-name">
            {product?.name ?? itemId}
          </Link>
          <Stars rating={rating} />
          <span className="review-title">“{title || "제목 없음"}”</span>
        </span>
      </div>
      <span className="review-card-foot">
        <span className="muted small-text">{dateText(date)}</span>
        <span className="review-card-links">
          <button type="button" className="review-edit" aria-label="리뷰 수정" title="리뷰 수정" onClick={onEdit}>
            <PencilIcon />
          </button>
          <button type="button" className="review-edit review-delete" aria-label="리뷰 삭제" title="리뷰 삭제" onClick={onDelete}>
            <TrashIcon />
          </button>
        </span>
      </span>
    </div>
  );
}

const targetOf = (itemId: string, product: ReviewProduct | null): ReviewTarget => ({
  itemId,
  name: product?.name ?? itemId,
  imageUrl: product?.imageUrl ?? null,
  category: product?.category,
  brand: product?.brand,
});

/**
 * 내 리뷰: 직접 쓴 리뷰가 먼저, 그다음 학습 데이터 리뷰. 연필로 수정 창을 열고 휴지통으로 지운다.
 * 학습 데이터 리뷰를 고쳐 저장하면 내가 쓴 리뷰가 되어 앞으로 옮겨진다. focus: 상품 상세의 "내 리뷰 보기"로 왔을 때 그 카드
 */
export function MyReviews({
  written,
  history,
  onWrite,
  onDelete,
  focus,
}: {
  written: WrittenReview[] | null;
  history: MyReview[] | null;
  onWrite: OnWrite;
  onDelete: OnDelete;
  focus?: string | null;
}) {
  const ready = !!written && !!history;
  useEffect(() => {
    if (!ready || !focus) return;
    document.getElementById(`review-${focus}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [ready, focus]);

  if (!written || !history) return <Loading label="불러오는 중" />;
  const mine = new Set(written.map((w) => w.review.itemId));
  const rest = history.filter((h) => !h.hidden && !mine.has(h.product.itemId));
  if (written.length + rest.length === 0)
    return <Empty title="아직 남긴 리뷰가 없어요" text="구매한 상품에 리뷰를 남기면 여기에 모여요." />;
  return (
    <div className="review-grid">
      {written.map(({ review, product }) => (
        <ReviewCard
          key={review.itemId}
          itemId={review.itemId}
          product={product}
          rating={review.rating}
          title={review.title}
          date={review.updatedAt}
          focused={focus === review.itemId}
          onEdit={() => onWrite(targetOf(review.itemId, product), review)}
          onDelete={() => onDelete(review.itemId)}
        />
      ))}
      {rest.map((h) => (
        <ReviewCard
          key={h.product.itemId}
          itemId={h.product.itemId}
          product={h.product}
          rating={h.rating}
          title={h.title}
          date={h.reviewedAt}
          focused={focus === h.product.itemId}
          onEdit={() => onWrite(targetOf(h.product.itemId, h.product), fromDatasetReview(h))}
          onDelete={() => onDelete(h.product.itemId)}
        />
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
