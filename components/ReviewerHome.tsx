"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { categoryName, productHref } from "@/lib/room";
import { myReviewerTaste, type ReviewerExploration } from "@/lib/reviewers";
import { useSession } from "@/lib/session";
import { ProductCarousel } from "./ProductCarousel";

/**
 * 학습 데이터 리뷰어가 연결된 회원(시연 회원)이 로그인했을 때 쇼핑 첫 화면 위쪽:
 * "○○님을 위한 추천"(그 사람 사용자 벡터) + 최근 리뷰한 상품. 연결이 없으면(서버 204) 아무것도 그리지 않는다
 */
export function ReviewerHome() {
  const { member } = useSession();
  const [data, setData] = useState<ReviewerExploration | null>(null);
  const loggedIn = !!member;

  useEffect(() => {
    if (!loggedIn) {
      setData(null);
      return;
    }
    let stopped = false;
    myReviewerTaste(30)
      .then((d) => !stopped && setData(d))
      .catch(() => !stopped && setData(null));
    return () => {
      stopped = true;
    };
  }, [loggedIn, member?.interactionKey]);

  if (!loggedIn || !data) return null;
  const { reviewer, history, recommendations, fromSimilar, similarReviewers } = data;
  const likedBy = new Map(fromSimilar.map((s) => [s.product.itemId, s.likedBy]));

  return (
    <section className="reviewer-home">
      <div className="reviewer-home-head">
        <div>
          <p className="eyebrow-lg">FOR YOU</p>
          <h2 className="section-title-lg">{member?.nickname}님을 위한 추천</h2>
          <p className="muted">남기신 리뷰 {reviewer.reviewCount}개로 취향을 읽어 골랐어요.</p>
        </div>
      </div>
      {recommendations.length === 0 ? (
        <p className="muted">아직 취향을 읽을 만큼 기록이 없어요.</p>
      ) : (
        <ProductCarousel items={recommendations.map((r) => r.product)} />
      )}

      {fromSimilar.length > 0 && (
        <>
          <div className="reviewer-home-head reviewer-home-similar">
            <div>
              <h2 className="section-title-lg">이것도 좋아하실 것 같아요</h2>
              <p className="muted">
                {member?.nickname}님과 취향이 비슷한 {similarReviewers}명이 높게 평가한, 아직 안 둘러보신 품목이에요.
              </p>
            </div>
          </div>
          <ProductCarousel
            items={fromSimilar.map((s) => s.product)}
            labelOf={(p) => {
              const n = likedBy.get(p.itemId) ?? 0;
              return n > 1 ? `${categoryName(p.category)} · 비슷한 ${n}명이 좋아해요` : undefined;
            }}
          />
        </>
      )}

      {history.length > 0 && (
        <>
          <h3 className="title-sm reviewer-home-sub">
            최근 리뷰한 상품 <span className="muted">{reviewer.reviewCount}</span>
          </h3>
          <div className="review-row">
            {history.slice(0, 12).map(({ product, rating, title, reviewedAt }) => (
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
                  <span className="muted small-text">{new Date(reviewedAt).toLocaleDateString("ko-KR")}</span>
                </span>
              </Link>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
