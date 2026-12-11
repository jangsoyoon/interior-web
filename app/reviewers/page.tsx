import type { Metadata } from "next";
import { Suspense } from "react";
import { Reviewers } from "./Reviewers";

export const metadata: Metadata = { title: "추천 체험" };

export default function Page() {
  return (
    <Suspense>
      <Reviewers />
    </Suspense>
  );
}
