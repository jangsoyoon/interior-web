import type { Metadata } from "next";
import { Suspense } from "react";
import { BrandPage } from "./BrandPage";

export async function generateMetadata({ params }: { params: Promise<{ name: string }> }): Promise<Metadata> {
  return { title: decodeURIComponent((await params).name) };
}

/** 브랜드 페이지 (/brand/Zinus): 상품 상세·카드의 브랜드 이름을 누르면 온다 */
export default async function Page({ params }: { params: Promise<{ name: string }> }) {
  const name = decodeURIComponent((await params).name);
  return (
    <Suspense>
      <BrandPage brand={name} />
    </Suspense>
  );
}
