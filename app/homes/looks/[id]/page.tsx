import { Suspense } from "react";
import { LookPage } from "./LookPage";

/** 큐레이터가 꾸민 방 하나 (/homes/looks/{id}) */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <Suspense>
      <LookPage lookId={id} />
    </Suspense>
  );
}
