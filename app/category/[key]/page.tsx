import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { groupOf } from "@/lib/categories";
import { CategoryPage } from "./CategoryPage";

export async function generateMetadata({ params }: { params: Promise<{ key: string }> }): Promise<Metadata> {
  const group = groupOf((await params).key);
  return { title: group?.label ?? "카테고리" };
}

/** 카테고리 페이지 (/category/bedding): 배너·카테고리 줄에서 누르면 오는 곳. 첫 화면과 다른 페이지다 */
export default async function Page({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  if (!groupOf(key)) notFound();
  return (
    <Suspense>
      <CategoryPage groupKey={key} />
    </Suspense>
  );
}
