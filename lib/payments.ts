"use client";

import { api } from "./api";
import type { Order, OrderLine } from "./orders";
import { getCart } from "./shopping";

/**
 * 결제 (토스페이먼츠 주문서형 결제, 테스트 키면 실제로 돈이 나가지 않는다).
 *  1) 결제하기: 서버가 결제 대기 주문을 만들고 주문번호·금액을 준다 (금액은 서버가 정한다)
 *  2) 결제창(토스 위젯)에서 구매자가 결제 → 토스가 /cart/payment/success?paymentKey&orderId&amount 로 보낸다
 *  3) 성공 화면이 서버에 승인을 요청 → 서버가 금액을 주문과 맞춰 보고 시크릿 키로 토스에 최종 승인
 * 브라우저에는 클라이언트 키(NEXT_PUBLIC_TOSS_CLIENT_KEY)만. 시크릿 키는 서버(interior-recommender)의 TOSS_SECRET_KEY
 */

export const TOSS_CLIENT_KEY = process.env.NEXT_PUBLIC_TOSS_CLIENT_KEY ?? "";

export interface Checkout {
  /** 토스 주문번호로 그대로 쓴다 */
  orderId: string;
  /** "원목 식탁 외 2건" */
  orderName: string;
  amountKrw: number;
  /** 주문서에 보일 상품 (주문 시점 이름·가격 + 지금 사진) */
  lines: OrderLine[];
}

/** 장바구니에서 고른 상품(비우면 전부)으로 결제 대기 주문을 만든다. 장바구니는 결제가 승인될 때 비워진다 */
export const checkout = (itemIds: string[]) => api.post<Checkout>("/api/v1/me/orders/checkout", { itemIds });

/** 같은 결제를 두 번 승인 요청하지 않게 (개발 모드의 effect 두 번 실행, 빠른 새로고침) */
const confirming = new Map<string, Promise<Order>>();

/** 성공 화면으로 돌아온 결제를 서버에서 최종 승인한다. 주문한 상품이 장바구니에서 빠지므로 개수를 다시 읽는다 */
export function confirmPayment(orderId: string, paymentKey: string, amount: number): Promise<Order> {
  const key = `${orderId}:${paymentKey}`;
  let job = confirming.get(key);
  if (!job) {
    job = api
      .post<Order>(`/api/v1/me/orders/${encodeURIComponent(orderId)}/payment/confirm`, { paymentKey, amount })
      .then(async (order) => {
        await getCart().catch(() => undefined);
        return order;
      });
    job.catch(() => confirming.delete(key));
    confirming.set(key, job);
  }
  return job;
}
