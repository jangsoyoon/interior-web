import type { Metadata } from "next";
import { Suspense } from "react";
import { MyPage } from "./MyPage";

export const metadata: Metadata = { title: "마이페이지", robots: { index: false } };

export default function MePage() {
  return (
    <Suspense>
      <MyPage />
    </Suspense>
  );
}
