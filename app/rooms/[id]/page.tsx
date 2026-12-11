import type { Metadata } from "next";
import { Suspense } from "react";
import { RoomResult } from "./RoomResult";

export const metadata: Metadata = { title: "내 방 결과", robots: { index: false } };

export default async function RoomPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <Suspense>
      <RoomResult analysisId={id} />
    </Suspense>
  );
}
