"use client";

import Link from "next/link";
import { groupOf } from "@/lib/categories";
import { CategoryRow } from "@/components/CategoryRow";
import { ProductBrowser } from "@/components/ProductBrowser";

/**
 * 카테고리 페이지: 큰 분류 이름 + 필터 막대(그 분류의 품목 · 가격 · 정렬) + 상품 격자.
 * 품목·가격·정렬은 주소(?cats=&price=&sort=)에 남아서 뒤로 가기·공유해도 그대로 보인다
 */
export function CategoryPage({ groupKey }: { groupKey: string }) {
  const group = groupOf(groupKey)!;

  return (
    <div className="category-page">
      <nav className="crumbs" aria-label="위치">
        <Link href="/">쇼핑</Link>
        <span aria-hidden="true">›</span>
        <span>{group.label}</span>
      </nav>

      <ProductBrowser
        spaces={[{ key: group.key, label: group.label, categories: group.categories }]}
        scope={group.categories}
        title={
          <div className="category-page-head">
            <p className="eyebrow-lg">CATEGORY</p>
            <h1 className="display-sm">{group.label}</h1>
          </div>
        }
      />

      <div className="category-page-other">
        <CategoryRow active={groupKey} title="다른 카테고리" />
      </div>
    </div>
  );
}
