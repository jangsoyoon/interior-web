"use client";

import { api } from "./api";
import type { ProductSummary } from "./shopping";

/**
 * 주문과 리뷰 쓰기.
 * 주문은 장바구니의 결제하기로 만든다 (lib/payments.ts: 토스 결제가 승인돼야 주문 완료). 결제 대기 주문은 목록에 오지 않는다.
 * 주문 완료 → 상품 준비중 → 배송중 → 배송 완료 (시연용: 서버가 시간이 지나면 넘긴다). 배송 전까지 취소할 수 있다 (결제도 취소된다).
 * 리뷰는 산 상품에만: 배송 완료된 주문의 상품, 그리고 시연 회원은 학습 데이터에서 산 상품
 */

export interface OrderLine {
  itemId: string;
  /** 주문할 때의 이름·가격 */
  name: string;
  unitPriceKrw: number;
  quantity: number;
  /** 지금 카탈로그의 상품 (사진). 카탈로그에서 빠졌으면 null */
  product: ProductSummary | null;
}

export type OrderStatus = "PLACED" | "PREPARING" | "SHIPPING" | "DELIVERED" | "CANCELLED";

/** 진행 단계 (취소 제외). 마이페이지 주문 머리의 단계 표시 */
export const ORDER_STEPS: { status: OrderStatus; label: string }[] = [
  { status: "PLACED", label: "주문 완료" },
  { status: "PREPARING", label: "상품 준비중" },
  { status: "SHIPPING", label: "배송중" },
  { status: "DELIVERED", label: "배송 완료" },
];

export const orderStatusLabel = (s: OrderStatus) =>
  s === "CANCELLED" ? "주문 취소" : ORDER_STEPS.find((x) => x.status === s)!.label;

export interface Order {
  orderId: string;
  status: OrderStatus;
  placedAt: string;
  shippedAt: string | null;
  deliveredAt: string | null;
  cancelledAt: string | null;
  /** 배송 시작 전까지만 */
  cancellable: boolean;
  totalKrw: number;
  lines: OrderLine[];
}

export interface MyReview {
  itemId: string;
  rating: number;
  title: string;
  body: string;
  createdAt: string;
  updatedAt: string;
}

export interface ReviewEligibility {
  canWrite: boolean;
  review: MyReview | null;
}

export interface WrittenReview {
  review: MyReview;
  product: ProductSummary | null;
}

export const getOrders = () => api.get<Order[]>("/api/v1/me/orders");

export const cancelOrder = (orderId: string) =>
  api.post<Order>(`/api/v1/me/orders/${encodeURIComponent(orderId)}/cancel`);

/** 아직 배송이 끝나지 않은 주문이 있는지 (마이페이지가 이때만 주기적으로 다시 읽는다) */
export const hasInProgress = (orders: Order[] | null) =>
  !!orders?.some((o) => o.status !== "DELIVERED" && o.status !== "CANCELLED");

export const REVIEW_TITLE_MAX = 60;
export const REVIEW_BODY_MIN = 10;
export const REVIEW_BODY_MAX = 2000;

/**
 * 학습 데이터 리뷰(시연 회원에 연결된 리뷰어의 리뷰)를 고치기 창의 처음 값으로.
 * 저장하면 내가 쓴 리뷰로 바뀌고, 원래 리뷰는 상품 리뷰 목록에서 빠진다 (서버)
 */
export const fromDatasetReview = (r: {
  product: { itemId: string };
  rating: number | null;
  title: string;
  body?: string | null;
  reviewedAt: string;
}): MyReview => ({
  itemId: r.product.itemId,
  rating: Math.min(5, Math.max(0, Math.round(r.rating ?? 0))),
  title: (r.title ?? "").slice(0, REVIEW_TITLE_MAX),
  body: (r.body ?? "").slice(0, REVIEW_BODY_MAX),
  createdAt: r.reviewedAt,
  updatedAt: r.reviewedAt,
});

export const reviewEligibility = (itemId: string) =>
  api.get<ReviewEligibility>(`/api/v1/me/product-reviews/${encodeURIComponent(itemId)}`);

export const writeReview = (itemId: string, body: { rating: number; title: string; body: string }) =>
  api.put<MyReview>(`/api/v1/me/product-reviews/${encodeURIComponent(itemId)}`, body);

export const deleteReview = (itemId: string) =>
  api.delete<void>(`/api/v1/me/product-reviews/${encodeURIComponent(itemId)}`);

export const getWrittenReviews = () => api.get<WrittenReview[]>("/api/v1/me/product-reviews");
