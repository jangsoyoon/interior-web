import type { Metadata } from "next";
import { MyBoards } from "./MyBoards";

export const metadata: Metadata = { title: "내 보드", robots: { index: false } };

export default function BoardsPage() {
  return <MyBoards />;
}
