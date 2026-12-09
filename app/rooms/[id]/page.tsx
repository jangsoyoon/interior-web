import type { Metadata } from "next";
import { Suspense } from "react";
import { RoomResult } from "./RoomResult";

export const metadata: Metadata = { title: "어울리는 세트", robots: { index: false } };

export default async function RoomPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <Suspense>
      <RoomResult analysisId={id} />
    </Suspense>
  );
}
