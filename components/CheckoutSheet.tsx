"use client";

import { useEffect, useRef, useState } from "react";
import { ANONYMOUS, loadTossPayments, type TossPaymentsWidgets } from "@tosspayments/tosspayments-sdk";
import { won } from "@/lib/room";
import { TOSS_CLIENT_KEY, type Checkout } from "@/lib/payments";
import { Busy, Loading } from "@/components/Loading";
import { OrderLines } from "@/components/OrderLines";

let mountSeq = 0;

/**
 * 결제창: 토스 주문서형 결제 위젯(결제수단 + 약관)과 결제 버튼.
 * 결제 버튼을 누르면 토스 결제창이 뜨고, 끝나면 성공·실패 화면으로 이동한다 (Redirect 방식: 모바일에서도 동작).
 * 닫으면 결제 대기 주문은 그대로 남지만 주문 내역에는 보이지 않는다
 */
export function CheckoutSheet({ checkout, onClose }: { checkout: Checkout; onClose: () => void }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const widgetsRef = useRef<TossPaymentsWidgets | null>(null);
  const [ready, setReady] = useState(false);
  const [agreed, setAgreed] = useState(true);
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    if (!TOSS_CLIENT_KEY) {
      setError("결제가 아직 준비되지 않았어요 (NEXT_PUBLIC_TOSS_CLIENT_KEY)");
      return;
    }
    // 개발 모드에서 effect 가 두 번 돌아도 위젯이 겹치지 않게, 실행마다 새 자리를 만들고 정리할 때 치운다
    const seq = ++mountSeq;
    const methods = document.createElement("div");
    methods.id = `toss-methods-${seq}`;
    const agreement = document.createElement("div");
    agreement.id = `toss-agreement-${seq}`;
    host.append(methods, agreement);

    let stopped = false;
    const job = (async () => {
      const toss = await loadTossPayments(TOSS_CLIENT_KEY);
      const widgets = toss.widgets({ customerKey: ANONYMOUS });
      await widgets.setAmount({ currency: "KRW", value: checkout.amountKrw });
      const [methodWidget, agreementWidget] = await Promise.all([
        widgets.renderPaymentMethods({ selector: `#${methods.id}`, variantKey: "DEFAULT" }),
        widgets.renderAgreement({ selector: `#${agreement.id}`, variantKey: "AGREEMENT" }),
      ]);
      agreementWidget.on("agreementStatusChange", (s) => !stopped && setAgreed(s.agreedRequiredTerms));
      if (!stopped) {
        widgetsRef.current = widgets;
        setReady(true);
      }
      return [methodWidget, agreementWidget] as const;
    })();
    job.catch((e: unknown) => {
      if (!stopped) setError(e instanceof Error ? e.message : "결제창을 불러오지 못했어요");
    });

    return () => {
      stopped = true;
      widgetsRef.current = null;
      job
        .then((ws) => Promise.all(ws.map((w) => w.destroy())))
        .catch(() => undefined)
        .finally(() => {
          methods.remove();
          agreement.remove();
        });
    };
  }, [checkout]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !paying && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, paying]);

  async function pay() {
    const widgets = widgetsRef.current;
    if (!widgets) return;
    setPaying(true);
    setError(null);
    try {
      const origin = window.location.origin;
      await widgets.requestPayment({
        orderId: checkout.orderId,
        orderName: checkout.orderName,
        successUrl: `${origin}/cart/payment/success`,
        failUrl: `${origin}/cart/payment/fail`,
        // PC 기본값(iframe)은 카카오페이 같은 결제창을 고정 크기 상자로 띄워, 브라우저 창이 낮으면 아래가 잘린다.
        // self 는 브라우저 자체를 결제 페이지로 보냈다가 성공·실패 화면으로 돌아온다 (모바일 기본값과 같은 흐름)
        windowTarget: "self",
      });
    } catch (e) {
      // 구매자가 결제창을 닫은 경우는 조용히 되돌린다
      const code = (e as { code?: string }).code;
      if (code !== "USER_CANCEL" && code !== "PAY_PROCESS_CANCELED") {
        setError(e instanceof Error ? e.message : "결제를 요청하지 못했어요");
      }
      setPaying(false);
    }
  }

  const count = (checkout.lines ?? []).reduce((n, l) => n + l.quantity, 0);

  return (
    <div className="picker-overlay checkout-overlay" role="presentation" onClick={() => !paying && onClose()}>
      <section className="checkout-sheet" role="dialog" aria-label="주문/결제" onClick={(e) => e.stopPropagation()}>
        <header className="checkout-bar">
          <h2>주문/결제</h2>
          <button type="button" className="picker-close" aria-label="닫기" disabled={paying} onClick={onClose}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </header>

        <div className="checkout-body">
          <section className="checkout-block">
            <h3 className="checkout-block-title">
              주문 상품 <span>{count}개</span>
            </h3>
            <OrderLines lines={checkout.lines ?? []} />
          </section>

          <section className="checkout-block">
            <h3 className="checkout-block-title">결제 금액</h3>
            <dl className="checkout-amounts">
              <div>
                <dt>상품 금액</dt>
                <dd>{won(checkout.amountKrw)}</dd>
              </div>
              <div>
                <dt>배송비</dt>
                <dd>무료</dd>
              </div>
              <div className="checkout-amounts-total">
                <dt>총 결제 금액</dt>
                <dd>{won(checkout.amountKrw)}</dd>
              </div>
            </dl>
          </section>

          {/* 토스 위젯이 "결제 방법"·약관을 그린다 (위젯 안쪽 여백이 있어 가장자리까지 펼친다) */}
          <section className="checkout-block checkout-widgets">
            {!ready && !error && <Loading label="결제 수단을 불러오는 중" />}
            <div ref={hostRef} />
          </section>
        </div>

        <footer className="checkout-foot">
          {error && <p className="error">{error}</p>}
          <button type="button" className="button checkout-pay" disabled={!ready || !agreed || paying} onClick={() => void pay()}>
            {paying ? <Busy label="결제창 여는 중" /> : `${won(checkout.amountKrw)} 결제하기`}
          </button>
        </footer>
      </section>
    </div>
  );
}
