import type { Metadata } from "next";
import { Suspense } from "react";
import { tagName } from "@/lib/room";
import { TagPage } from "./TagPage";

export async function generateMetadata({ params }: { params: Promise<{ name: string }> }): Promise<Metadata> {
  return { title: tagName(decodeURIComponent((await params).name)) };
}

/** 태그 페이지 (/tag/Contemporary): 상품 상세의 태그 칩을 누르면 온다 */
export default async function Page({ params }: { params: Promise<{ name: string }> }) {
  const name = decodeURIComponent((await params).name);
  return (
    <Suspense>
      <TagPage tag={name} />
    </Suspense>
  );
}
