import type { Metadata } from "next";
import { PaymentSuccess } from "./PaymentSuccess";

export const metadata: Metadata = { title: "결제 확인", robots: { index: false } };

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

/** 토스 결제창이 결제 인증을 마치고 보내는 곳: ?paymentKey&orderId&amount (아직 승인 전) */
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const q = await searchParams;
  return <PaymentSuccess paymentKey={one(q.paymentKey)} orderId={one(q.orderId)} amount={Number(one(q.amount))} />;
}
