import type { Metadata } from "next";
import { PinPage } from "./PinPage";

export const metadata: Metadata = { title: "집 구경 사진" };

export default async function Page({ params }: { params: Promise<{ boardId: string; analysisId: string }> }) {
  const { boardId, analysisId } = await params;
  return <PinPage boardId={boardId} analysisId={analysisId} />;
}
