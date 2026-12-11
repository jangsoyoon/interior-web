"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { groupOf, type CategoryGroup } from "@/lib/categories";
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
            {group.subs && <SubTabs group={group} />}
          </div>
        }
      />

      <div className="category-page-other">
        <CategoryRow active={groupKey} title="다른 카테고리" />
      </div>
    </div>
  );
}

/** 용도별 나눔 탭 (의자 → 전체 · 책상용 · 식탁 · 스툴). 고르면 품목 필터(?cats=)가 그 용도로 바뀐다 */
function SubTabs({ group }: { group: CategoryGroup }) {
  const search = useSearchParams();
  const cats = (search.get("cats") ?? "").split("|").filter(Boolean).sort().join("|");
  const current = group.subs!.find((s) => [...s.categories].sort().join("|") === cats) ?? null;
  const href = (categories: string[] | null) =>
    categories ? `/category/${group.key}?cats=${encodeURIComponent(categories.join("|"))}` : `/category/${group.key}`;
  return (
    <div className="sub-tabs-row">
      <nav className="sub-tabs" aria-label={`${group.label} 용도`}>
        <Link href={href(null)} className={!cats ? "sub-tab on" : "sub-tab"} aria-current={!cats ? "page" : undefined} scroll={false}>
          전체
        </Link>
        {group.subs!.map((s) => {
          const on = current === s;
          return (
            <Link key={s.label} href={href(s.categories)} className={on ? "sub-tab on" : "sub-tab"} aria-current={on ? "page" : undefined} scroll={false}>
              {s.label}
            </Link>
          );
        })}
      </nav>
      {current?.pair && (
        <Link href={current.pair.href} className="sub-tab-pair">
          {current.pair.label} ›
        </Link>
      )}
    </div>
  );
}
