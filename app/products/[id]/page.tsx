import type { Metadata } from "next";
import { Suspense } from "react";
import { ProductDetailView } from "./ProductDetail";

export const metadata: Metadata = { title: "상품 상세" };

export default async function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <Suspense>
      <ProductDetailView itemId={decodeURIComponent(id)} />
    </Suspense>
  );
}
