"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ApiError } from "@/lib/api";
import { confirmPayment } from "@/lib/payments";
import type { Order } from "@/lib/orders";
import { won } from "@/lib/room";
import { Loading } from "@/components/Loading";
import { OrderLines } from "@/components/OrderLines";

/**
 * 결제 성공 화면. 토스가 넘겨준 값으로 서버에 최종 승인을 요청한다 (승인 전까지는 결제가 끝난 게 아니다).
 * 서버가 금액을 주문 금액과 맞춰 본 뒤 시크릿 키로 토스에 승인한다. 승인되면 주문 완료
 */
export function PaymentSuccess({ paymentKey, orderId, amount }: { paymentKey: string; orderId: string; amount: number }) {
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState<{ message: string; code: string | null } | null>(null);

  useEffect(() => {
    if (!paymentKey || !orderId || !Number.isFinite(amount) || amount <= 0) {
      setError({ message: "결제 정보가 올바르지 않아요", code: null });
      return;
    }
    let stopped = false;
    confirmPayment(orderId, paymentKey, amount)
      .then((o) => !stopped && setOrder(o))
      .catch((e: unknown) => {
        if (stopped) return;
        if (e instanceof ApiError) {
          const tossCode = typeof e.details.paymentCode === "string" ? e.details.paymentCode : null;
          setError({ message: e.message, code: tossCode ?? e.code });
        } else setError({ message: "결제를 확인하지 못했어요", code: null });
      });
    return () => {
      stopped = true;
    };
  }, [paymentKey, orderId, amount]);

  if (error) {
    return (
      <div className="page-lg">
        <section className="payment-result">
          <span className="payment-result-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24"><path d="M12 7.5v5.5M12 16.5h.01" /></svg>
          </span>
          <h1 className="payment-result-title">결제를 완료하지 못했어요</h1>
          <p className="payment-result-lead">{error.message}</p>
          {error.code && <p className="payment-result-code">오류 코드 {error.code}</p>}
          <div className="payment-result-actions">
            <Link href="/cart" className="button">장바구니로 돌아가기</Link>
          </div>
        </section>
      </div>
    );
  }

  if (!order) return <Loading label="결제를 확인하는 중" className="page-center" />;

  const paidAt = new Date(order.placedAt).toLocaleString("ko-KR", { dateStyle: "medium", timeStyle: "short" });

  return (
    <div className="page-lg">
      <section className="payment-result">
        <span className="payment-result-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24"><path d="M5.5 12.5l4 4L18.5 7.5" /></svg>
        </span>
        <h1 className="payment-result-title">주문이 완료됐어요</h1>
        <p className="payment-result-lead">배송 진행은 마이페이지 주문 내역에서 확인할 수 있어요.</p>

        <div className="receipt">
          <OrderLines lines={order.lines} />
          <dl className="receipt-rows">
            <div>
              <dt>주문 번호</dt>
              <dd className="receipt-mono">{order.orderId.slice(0, 8).toUpperCase()}</dd>
            </div>
            <div>
              <dt>결제 일시</dt>
              <dd>{paidAt}</dd>
            </div>
            <div className="receipt-total">
              <dt>결제 금액</dt>
              <dd>{won(order.totalKrw)}</dd>
            </div>
          </dl>
        </div>

        <div className="payment-result-actions">
          <Link href="/" className="button outline">쇼핑 계속하기</Link>
          <Link href="/me?tab=orders&ordered=1" className="button">주문 내역 보기</Link>
        </div>
      </section>
    </div>
  );
}
