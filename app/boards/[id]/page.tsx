import type { Metadata } from "next";
import { BoardView } from "./BoardView";

export const metadata: Metadata = { title: "보드", robots: { index: false } };

export default async function BoardPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <BoardView boardId={decodeURIComponent(id)} />;
}
