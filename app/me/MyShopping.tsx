"use client";

import Link from "next/link";
import { categoryName, productHref } from "@/lib/room";
import type { MyReview } from "@/lib/reviewers";
import type { ProductSummary } from "@/lib/shopping";
import { CartButton, PriceText, ShopCard, ShopGrid } from "@/components/ShopCard";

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

function Thumb({ product }: { product: ProductSummary }) {
  return (
    <Link href={productHref(product.itemId)} className="order-thumb">
      {product.imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={product.imageUrl} alt="" loading="lazy" />
      ) : null}
    </Link>
  );
}

/** 구매 기록: 최근 순, 날짜별로 묶는다 (쇼핑몰 주문 내역처럼) */
export function MyOrders({ reviews, onWriteReviews }: { reviews: MyReview[] | null; onWriteReviews: () => void }) {
  if (!reviews) return <p className="muted">불러오는 중…</p>;
  if (reviews.length === 0) return <Empty title="아직 구매한 상품이 없어요" text="구매한 상품이 여기에 날짜별로 쌓여요." />;

  const byDate = new Map<string, MyReview[]>();
  for (const r of reviews) {
    const key = dateText(r.reviewedAt);
    byDate.set(key, [...(byDate.get(key) ?? []), r]);
  }
  return (
    <div className="orders">
      {[...byDate.entries()].map(([date, list]) => (
        <section key={date} className="order-group">
          <h3 className="order-date">{date}</h3>
          {list.map(({ product }) => (
            <div key={product.itemId} className="order-row">
              <Thumb product={product} />
              <div className="order-body">
                <span className="shop-card-eyebrow">
                  {categoryName(product.category)}
                  {product.brand ? ` · ${product.brand}` : ""}
                </span>
                <Link href={productHref(product.itemId)} className="order-name">
                  {product.name}
                </Link>
                <PriceText krw={product.priceKrw} estimated={product.priceEstimated} />
                <span className="muted small-text">구매 확정 · 리뷰 작성 완료</span>
              </div>
              <div className="order-actions">
                <CartButton itemId={product.itemId} label="다시 담기" />
                <button type="button" className="button small outline" onClick={onWriteReviews}>
                  내 리뷰 보기
                </button>
              </div>
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}

/** 내 리뷰: 별점·제목·날짜 */
export function MyReviews({ reviews }: { reviews: MyReview[] | null }) {
  if (!reviews) return <p className="muted">불러오는 중…</p>;
  if (reviews.length === 0) return <Empty title="아직 남긴 리뷰가 없어요" text="구매한 상품에 리뷰를 남기면 여기에 모여요." />;
  return (
    <div className="review-grid">
      {reviews.map(({ product, rating, title, reviewedAt }) => (
        <Link key={product.itemId} href={productHref(product.itemId)} className="review-card">
          <span className="review-image">
            {product.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={product.imageUrl} alt="" loading="lazy" />
            ) : null}
          </span>
          <span className="review-body">
            <span className="shop-card-eyebrow">{categoryName(product.category)}</span>
            <span className="review-stars" aria-label={`별점 ${rating ?? "-"}`}>
              {"★".repeat(Math.round(rating ?? 0))}
              <span className="muted">{"★".repeat(5 - Math.round(rating ?? 0))}</span>
            </span>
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
  if (!items) return <p className="muted">불러오는 중…</p>;
  if (items.length === 0) return <Empty title="북마크한 상품이 없어요" text="상품 사진의 하트를 누르면 여기에 모여요." />;
  return (
    <ShopGrid>
      {items.map((p) => (
        <ShopCard key={p.itemId} product={p} />
      ))}
    </ShopGrid>
  );
}
