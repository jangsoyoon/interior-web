import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "결제 실패", robots: { index: false } };

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

/**
 * 결제 실패 화면. 토스 결제창이 실패·취소하면 ?code&message&orderId 로 보낸다.
 * 결제가 승인되지 않았으므로 장바구니는 그대로이고, 결제 대기 주문은 주문 내역에 보이지 않는다
 */
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const q = await searchParams;
  const code = one(q.code);
  const cancelled = code === "PAY_PROCESS_CANCELED" || code === "USER_CANCEL";
  const message = one(q.message);

  return (
    <div className="page-lg">
      <section className="payment-result">
        <span className="payment-result-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24">{cancelled ? <path d="M7.5 7.5l9 9M16.5 7.5l-9 9" /> : <path d="M12 7.5v5.5M12 16.5h.01" />}</svg>
        </span>
        <h1 className="payment-result-title">{cancelled ? "결제를 취소했어요" : "결제에 실패했어요"}</h1>
        <p className="payment-result-lead">
          {cancelled ? "결제가 진행되지 않았어요. 장바구니는 그대로 남아 있어요." : message || "잠시 후 다시 시도해 주세요."}
        </p>
        {code && !cancelled && <p className="payment-result-code">오류 코드 {code}</p>}
        <div className="payment-result-actions">
          <Link href="/" className="button outline">홈으로</Link>
          <Link href="/cart" className="button">장바구니로 돌아가기</Link>
        </div>
      </section>
    </div>
  );
}
