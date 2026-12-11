import type { Metadata } from "next";
import { ReviewerView } from "./ReviewerView";

export const metadata: Metadata = { title: "리뷰어로 보기" };

export default async function Page({ params }: { params: Promise<{ model: string; id: string }> }) {
  const { model, id } = await params;
  return <ReviewerView model={model} reviewerId={decodeURIComponent(id)} />;
}
