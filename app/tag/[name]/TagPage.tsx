"use client";

import Link from "next/link";
import { SPACES } from "@/lib/categories";
import { tagName } from "@/lib/room";
import { ProductBrowser } from "@/components/ProductBrowser";

/** 태그(스타일·색상·소재·마감)가 붙은 모든 상품 + 필터 막대(품목·가격·정렬) */
export function TagPage({ tag }: { tag: string }) {
  return (
    <div className="category-page">
      <nav className="crumbs" aria-label="위치">
        <Link href="/">쇼핑</Link>
        <span aria-hidden="true">›</span>
        <span>태그</span>
      </nav>
      <ProductBrowser
        spaces={SPACES}
        tag={tag}
        title={
          <div className="category-page-head">
            <p className="eyebrow-lg">TAG</p>
            <h1 className="display-sm">#{tagName(tag)}</h1>
          </div>
        }
      />
    </div>
  );
}
