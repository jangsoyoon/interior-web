import { api, query } from "./api";
import type { ProductSummary } from "./shopping";

/** 리뷰어로 체험하기: 학습 데이터의 익명 아마존 리뷰어로 모델(SPiKE) 추천 보기 */
export type ReviewerModel = "dining" | "room";

export const reviewerModelName: Record<ReviewerModel, string> = { dining: "다이닝", room: "방 꾸미기" };

export interface ReviewerSummary {
  reviewerId: string;
  model: ReviewerModel;
  reviewCount: number;
  firstReviewedAt: string;
  lastReviewedAt: string;
}

export interface ReviewerExploration {
  reviewer: ReviewerSummary;
  modelVersion: string | null;
  /** body: 내 리뷰(/me/reviews)에서만, 본문이 적재돼 있으면. hidden: 내가 지운 리뷰 (구매 기록에는 산 상품으로 남는다) */
  history: {
    product: ProductSummary;
    rating: number | null;
    title: string;
    reviewedAt: string;
    body?: string | null;
    hidden?: boolean;
  }[];
  recommendations: { product: ProductSummary; score: number }[];
  /** 취향이 비슷한 리뷰어들이 높게 평가한 상품 (리뷰한 적 없는 품목 먼저) */
  fromSimilar: { product: ProductSummary; score: number; likedBy: number }[];
  similarReviewers: number;
}

export const sampleReviewers = (model: ReviewerModel | null, seed: number, minReviews = 5, limit = 24) =>
  api.get<ReviewerSummary[]>(
    `/api/v1/reviewers?${query({ ...(model ? { model } : {}), seed: String(seed), minReviews: String(minReviews), limit: String(limit) })}`,
  );

export const exploreReviewer = (model: ReviewerModel, id: string, limit = 24) =>
  api.get<ReviewerExploration>(`/api/v1/reviewers/${model}/${encodeURIComponent(id)}?limit=${limit}`);

/** "AFSKPY37N3C43SOI5IEXEK5JSIYA" → "리뷰어 AFSK…SIYA" (긴 익명 ID를 읽기 쉽게) */
export const shortId = (id: string) => (id.length > 10 ? `${id.slice(0, 4)}…${id.slice(-4)}` : id);

/** 로그인한 회원에게 연결된 학습 데이터 리뷰어가 있으면 그 사람의 리뷰·모델 추천, 없으면 null (서버 204) */
export const myReviewerTaste = (limit = 24) => api.get<ReviewerExploration | null>(`/api/v1/me/reviewer-taste?limit=${limit}`);

/** 마이페이지 구매 기록·내 리뷰 (최근 순). 연결된 리뷰어가 없는 회원은 빈 목록 */
export type MyReview = ReviewerExploration["history"][number];
export const myReviews = () => api.get<MyReview[]>("/api/v1/me/reviews");
