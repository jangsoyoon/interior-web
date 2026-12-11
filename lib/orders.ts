"use client";

import { api } from "./api";
import { getCart, type ProductSummary } from "./shopping";

/**
 * 주문과 리뷰 쓰기.
 * 결제는 아직 없어서 주문하면 바로 주문 완료가 된다 (토스 결제를 붙이면 결제 승인 뒤로 옮긴다).
 * 주문 완료 → 상품 준비중 → 배송중 → 배송 완료 (시연용: 서버가 시간이 지나면 넘긴다). 배송 전까지 취소할 수 있다.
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

/** 장바구니에서 고른 상품을 주문한다 (비우면 전부). 주문한 상품은 장바구니에서 빠지므로 개수를 다시 읽는다 */
export async function placeOrder(itemIds: string[]): Promise<Order> {
  const order = await api.post<Order>("/api/v1/me/orders", { itemIds });
  await getCart().catch(() => undefined);
  return order;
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

export const reviewEligibility = (itemId: string) =>
  api.get<ReviewEligibility>(`/api/v1/me/product-reviews/${encodeURIComponent(itemId)}`);

export const writeReview = (itemId: string, body: { rating: number; title: string; body: string }) =>
  api.put<MyReview>(`/api/v1/me/product-reviews/${encodeURIComponent(itemId)}`, body);

export const deleteReview = (itemId: string) =>
  api.delete<void>(`/api/v1/me/product-reviews/${encodeURIComponent(itemId)}`);

export const getWrittenReviews = () => api.get<WrittenReview[]>("/api/v1/me/product-reviews");
