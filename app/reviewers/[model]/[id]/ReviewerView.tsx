"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ApiError } from "@/lib/api";
import { categoryName, productHref } from "@/lib/room";
import { exploreReviewer, reviewerModelName, shortId, type ReviewerExploration, type ReviewerModel } from "@/lib/reviewers";
import { usePreloadBookmarks } from "@/lib/shopping";
import { useSession } from "@/lib/session";
import { ShopCard, ShopGrid } from "@/components/ShopCard";
import { Loading } from "@/components/Loading";

/** 리뷰어 한 명: 왼쪽(위) 그동안 리뷰한 상품, 오른쪽(아래) 모델이 이 사람에게 추천하는 상품 */
export function ReviewerView({ model, reviewerId }: { model: string; reviewerId: string }) {
  const [data, setData] = useState<ReviewerExploration | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { member } = useSession();
  usePreloadBookmarks((data?.recommendations ?? []).map((r) => r.product.itemId), !!member);

  useEffect(() => {
    if (model !== "dining" && model !== "room") {
      setError("리뷰어를 찾을 수 없어요");
      return;
    }
    exploreReviewer(model as ReviewerModel, reviewerId)
      .then(setData)
      .catch((e: unknown) => setError(e instanceof ApiError && e.status === 404 ? "리뷰어를 찾을 수 없어요" : "불러오지 못했어요"));
  }, [model, reviewerId]);

  if (error) {
    return (
      <section className="empty-panel">
        <p className="title-sm">{error}</p>
        <Link href="/reviewers" className="button">
          다른 리뷰어 고르기
        </Link>
      </section>
    );
  }
  if (!data) return <Loading label="모델이 이 리뷰어의 취향을 계산하는 중" />;

  const { reviewer, history, recommendations } = data;
  // 리뷰한 품목과 추천 품목이 얼마나 겹치는지 (모델이 같은 품목만 추천하는지 한눈에)
  const reviewedCats = new Set(history.map((h) => h.product.category));
  const sameCat = recommendations.filter((r) => reviewedCats.has(r.product.category)).length;

  return (
    <div className="page-lg">
      <Link href={`/reviewers?model=${reviewer.model}`} className="back-link">
        <span aria-hidden="true">←</span> 다른 리뷰어
      </Link>

      <section className="reviewer-hero">
        <span className="reviewer-avatar large" aria-hidden="true">
          {reviewer.reviewerId.slice(0, 2)}
        </span>
        <div>
          <p className="eyebrow-lg">{reviewerModelName[reviewer.model]} 모델 · 학습 데이터 리뷰어</p>
          <h1 className="display-sm">리뷰어 {shortId(reviewer.reviewerId)}</h1>
          <p className="lead-lg">
            {new Date(reviewer.firstReviewedAt).getFullYear()}년부터 {new Date(reviewer.lastReviewedAt).getFullYear()}년까지 리뷰{" "}
            {reviewer.reviewCount}개를 남겼어요. 모델은 이 리뷰들로 만든 사용자 벡터로 상품마다 점수를 매겨요.
          </p>
          <p className="muted small-text">
            모델 {data.modelVersion ?? "없음"} · 전체 ID {reviewer.reviewerId}
          </p>
        </div>
      </section>

      <section className="reviewer-section">
        <h2 className="section-title-lg">
          이 사람이 리뷰한 상품 <span className="muted">{history.length}</span>
        </h2>
        <div className="review-row">
          {history.map(({ product, rating, title, reviewedAt }) => (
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
      </section>

      <section className="reviewer-section">
        <div className="reviewer-reco-head">
          <h2 className="section-title-lg">모델이 이 사람에게 추천하는 상품</h2>
          {recommendations.length > 0 && (
            <span className="count-pill">
              리뷰한 품목과 같은 품목 {sameCat}/{recommendations.length}
            </span>
          )}
        </div>
        <p className="muted">이미 리뷰한 상품은 빼고, 점수(사용자 벡터 · 상품 벡터)가 높은 순이에요.</p>
        {recommendations.length === 0 ? (
          <p className="muted">이 리뷰어의 사용자 벡터가 서버에 없어 추천을 매기지 못했어요.</p>
        ) : (
          <ShopGrid>
            {recommendations.map(({ product, score }, i) => (
              <ShopCard key={product.itemId} product={product} label={`${i + 1}위 · ${categoryName(product.category)} · 점수 ${score.toFixed(2)}`} />
            ))}
          </ShopGrid>
        )}
      </section>
    </div>
  );
}
