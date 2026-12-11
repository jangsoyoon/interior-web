"use client";

import { ProductReviews } from "./ProductReviews";
import Link from "next/link";
import { categoryHref } from "@/lib/categories";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ApiError } from "@/lib/api";
import {
  brandHref,
  tagHref,
  categoryName,
  getProduct,
  getRoomSet,
  recommendWith,
  similarProducts,
  tagName,
  type Item,
  type ProductDetail,
  type RoomFor,
  type SetPiece,
} from "@/lib/room";
import { ComboPieces } from "@/components/ProductCards";
import { BookmarkButton, CartButton, PriceText, ShopGrid } from "@/components/ShopCard";
import { ProductCarousel } from "@/components/ProductCarousel";
import { usePreloadBookmarks } from "@/lib/shopping";
import { useSession } from "@/lib/session";

/** 한글 조사: 받침이 있으면 a, 없으면 b */
function josa(word: string, a: string, b: string) {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  return code >= 0 && code <= 11171 && code % 28 !== 0 ? a : b;
}

/**
 * 상품 상세 + 그 아래 "이 상품과 어울리는 조합".
 * 방 분석에서 들어왔으면(room) 그 방 기준 세트(이 상품이 중심), 아니면 상품만으로 품목마다 어울리는 상품
 */
export function ProductDetailView({ itemId }: { itemId: string }) {
  const params = useSearchParams();
  const room = params.get("room") ?? undefined;
  const roomFor = (["adult", "kids", "baby"].includes(params.get("for") ?? "") ? params.get("for") : "adult") as RoomFor;

  const [product, setProduct] = useState<ProductDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pieces, setPieces] = useState<SetPiece[] | null>(null);
  const [piecesError, setPiecesError] = useState<string | null>(null);
  const [similar, setSimilar] = useState<Item[] | null>(null);
  const [similarError, setSimilarError] = useState(false);
  const { member } = useSession();
  usePreloadBookmarks(
    [itemId, ...(similar ?? []).map((i) => i.itemId), ...(pieces ?? []).flatMap((p) => [p.pick, ...p.alternatives].map((i) => i.itemId))],
    !!member,
  );

  // 비슷한 상품: 같은 품목에서 사진이 닮은 순
  useEffect(() => {
    let stopped = false;
    setSimilar(null);
    setSimilarError(false);
    similarProducts(itemId, room ? roomFor : undefined, 20)
      .then((r) => !stopped && setSimilar(r.items))
      .catch(() => !stopped && setSimilarError(true));
    return () => {
      stopped = true;
    };
  }, [itemId, room, roomFor]);

  useEffect(() => {
    let stopped = false;
    setProduct(null);
    getProduct(itemId)
      .then((p) => !stopped && setProduct(p))
      .catch((e: unknown) => !stopped && setError(e instanceof ApiError && e.status === 404 ? "상품을 찾을 수 없어요" : "상품을 불러오지 못했어요"));
    return () => {
      stopped = true;
    };
  }, [itemId]);

  // 어울리는 조합: 방 기준 세트(이 상품 중심) 또는 상품만으로
  useEffect(() => {
    let stopped = false;
    setPieces(null);
    setPiecesError(null);
    const load: Promise<SetPiece[]> = room
      ? getRoomSet(room, roomFor, itemId).then((s) => [...s.anyPrice, ...s.more])
      : recommendWith(itemId, roomFor).then((r) =>
          r.groups
            .filter((g) => g.items.length > 0)
            .map((g) => ({ category: g.category, pick: g.items[0], alternatives: g.items.slice(1) })),
        );
    load
      .then((p) => !stopped && setPieces(p))
      .catch(() => !stopped && setPiecesError("어울리는 조합을 불러오지 못했어요"));
    return () => {
      stopped = true;
    };
  }, [itemId, room, roomFor]);

  if (error) {
    return (
      <section className="panel narrow center">
        <p className="error">{error}</p>
        <Link href="/start" className="button">
          사진으로 시작하기
        </Link>
      </section>
    );
  }
  if (!product) return <p className="muted">불러오는 중…</p>;

  // 같은 한글 이름(예: 다른 세부 색)이 겹치면 처음 것 하나만. 누르면 그 태그의 상품 목록으로
  const tags = Array.from(
    new Map(
      [...product.styles, ...product.colors, ...product.materials, ...product.finishes].map((raw) => [tagName(raw), raw] as const),
    ),
  ).slice(0, 8);
  return (
    <div className="product-page">
      {room && (
        <Link href={`/rooms/${room}${roomFor !== "adult" ? `?for=${roomFor}` : ""}`} className="back-link">
          <span aria-hidden="true">←</span> 내 방 결과로 돌아가기
        </Link>
      )}

      <section className="product-hero">
        <div className="product-image">
          {product.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={product.imageUrl} alt={product.name} />
          ) : (
            <span className="muted">사진 없음</span>
          )}
        </div>
        <div className="product-info">
          <p className="eyebrow">
            <Link href={categoryHref(product.category)} className="eyebrow-link">
              {categoryName(product.category)} <span aria-hidden="true">›</span>
            </Link>
          </p>
          <h1 className="product-name">{product.name}</h1>
          {product.brand && (
            <Link href={brandHref(product.brand)} className="brand-link">
              {product.brand} <span aria-hidden="true">›</span>
            </Link>
          )}
          <PriceText krw={product.priceKrw} estimated={product.priceEstimated} large />
          <div className="card-meta">
            {product.ratingCount > 0 && (
              <a href="#reviews" className="muted small-text review-jump">
                리뷰 {product.ratingCount.toLocaleString()}개 보기
              </a>
            )}
          </div>
          {product.itemId.startsWith("KR") && (
            <p className="muted small-text">
              출처: 조달청 나라장터 종합쇼핑몰 (공공데이터) · 사진은 공급업체 제공
            </p>
          )}
          {tags.length > 0 && (
            <div className="tags">
              {tags.map(([ko, raw]) => (
                <Link key={ko} href={tagHref(raw)} className="tag tag-link">
                  {ko}
                </Link>
              ))}
            </div>
          )}
          <div className="product-actions">
            <CartButton itemId={product.itemId} large label="장바구니 담기" />
            <BookmarkButton itemId={product.itemId} large />
          </div>
        </div>
      </section>

      <section className="product-combo">
        <h2 className="section-title-lg">
          비슷한 {categoryName(product.category)}
        </h2>
        <p className="muted">사진과 색·소재가 닮은 같은 품목의 상품이에요.</p>
        {similarError && <p className="error">비슷한 상품을 불러오지 못했어요</p>}
        {!similar && !similarError && <p className="muted">찾는 중…</p>}
        {similar && similar.length === 0 && <p className="muted">비슷한 상품이 없어요.</p>}
        {similar && similar.length > 0 && (
          <ProductCarousel items={similar} room={room} roomFor={roomFor} />
        )}
      </section>

      <section className="product-combo">
        <h2 className="section-title-lg">
          이 {categoryName(product.category)}
          {josa(categoryName(product.category), "과", "와")} 어울리는 조합
        </h2>
        <p className="muted small-text">
          {room ? "내 방 분석을 바탕으로 이 상품을 중심에 두고 함께 둘 가구를 골랐어요." : "이 상품과 함께 두면 좋은 가구를 품목마다 골랐어요."}
        </p>
        {piecesError && <p className="error">{piecesError}</p>}
        {!pieces && !piecesError && <p className="muted">어울리는 조합을 고르는 중…</p>}
        {pieces && pieces.length === 0 && <p className="muted">함께 추천할 품목이 없어요.</p>}
        {pieces && pieces.length > 0 && (
          <ComboPieces pieces={pieces} labelOf={categoryName} room={room} roomFor={roomFor} />
        )}
      </section>

      <ProductReviews
        itemId={product.itemId}
        totalRatings={product.ratingCount}
        target={{
          itemId: product.itemId,
          name: product.name,
          imageUrl: product.imageUrl,
          category: product.category,
          brand: product.brand,
        }}
      />
    </div>
  );
}
