import type { Metadata } from "next";
import { PendingRoom } from "./PendingRoom";

export const metadata: Metadata = { title: "내 방 결과", robots: { index: false } };

export default function NewRoomPage() {
  return <PendingRoom />;
}
