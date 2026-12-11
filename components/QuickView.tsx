"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { categoryName, getProduct, productHref, type ProductDetail, type RoomFor } from "@/lib/room";
import { CartButton, PriceText } from "./ShopCard";
import { ProductFacts } from "./ProductFacts";
import { Loading } from "./Loading";

/**
 * 상품 간략히 보기 (세트 목록에서 카드를 눌렀을 때). 사진·이름·가격·상품 정보만 보고 닫거나,
 * 마음에 들면 이 상품 하나만 바로 담는다. 리뷰·비슷한 상품은 상세 화면에서.
 */
export function QuickView({
  itemId,
  room,
  roomFor,
  onClose,
}: {
  itemId: string;
  room?: string;
  roomFor?: RoomFor;
  onClose: () => void;
}) {
  const [product, setProduct] = useState<ProductDetail | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let stopped = false;
    getProduct(itemId)
      .then((p) => !stopped && setProduct(p))
      .catch(() => !stopped && setFailed(true));
    return () => {
      stopped = true;
    };
  }, [itemId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="picker-overlay" role="presentation" onClick={onClose}>
      <section className="quick-view" role="dialog" aria-label="상품 간략히 보기" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="picker-close quick-view-close" aria-label="닫기" onClick={onClose}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
        {failed && <p className="error quick-view-msg">상품 정보를 불러오지 못했어요</p>}
        {!product && !failed && <Loading label="불러오는 중" className="quick-view-msg" />}
        {product && (
          <>
            <div className="quick-view-image">
              {product.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={product.imageUrl} alt={product.name} />
              ) : (
                <span className="muted">사진 없음</span>
              )}
            </div>
            <div className="quick-view-info">
              <p className="eyebrow">{categoryName(product.category)}</p>
              <h2 className="quick-view-name">{product.name}</h2>
              {product.brand && <p className="quick-view-brand">{product.brand}</p>}
              <div className="quick-view-price">
                <PriceText krw={product.priceKrw} estimated={product.priceEstimated} large />
              </div>
              <ProductFacts product={product} linkTags={false} />
              <div className="quick-view-actions">
                <CartButton itemId={product.itemId} large label="이 상품만 담기" />
                <Link href={productHref(product.itemId, room, roomFor)} className="button outline quick-view-detail">
                  상세 페이지로
                </Link>
              </div>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
