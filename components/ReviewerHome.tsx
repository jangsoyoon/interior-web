"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { categoryName, productHref } from "@/lib/room";
import { myReviewerTaste, type ReviewerExploration } from "@/lib/reviewers";
import { useSession } from "@/lib/session";
import { ProductCarousel } from "./ProductCarousel";

/**
 * 학습 데이터 리뷰어가 연결된 회원(시연 회원)이 로그인했을 때 쇼핑 첫 화면 위쪽:
 * "○○님을 위한 추천"(그 사람 사용자 벡터) + 취향이 비슷한 분들이 좋아한 상품. 리뷰·구매 기록은 마이페이지에 있다.
 * 연결이 없으면(서버 204) 아무것도 그리지 않는다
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
  const { reviewer, recommendations, fromSimilar, similarReviewers } = data;
  const likedBy = new Map(fromSimilar.map((s) => [s.product.itemId, s.likedBy]));

  return (
    <section className="reviewer-home appear">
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

    </section>
  );
}
