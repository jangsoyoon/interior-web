"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { CategoryRow } from "@/components/CategoryRow";
import { ReviewerHome } from "@/components/ReviewerHome";
import { HeroCarousel } from "@/components/HeroCarousel";
import { ProductBrowser } from "@/components/ProductBrowser";
import { useReveal } from "@/components/useReveal";
import { ALL_CATEGORIES, groupOf, SPACES } from "@/lib/categories";

/**
 * 쇼핑 (첫 화면): 배너 · 카테고리 · (시연 회원) 취향 추천 · 지금 많이 담는 상품 · 전체 상품(필터 막대).
 * 머리 검색창은 ?q= 로 온다 (검색 결과에서는 배너·추천 줄 없이 결과만)
 */
export function Shop() {
  const router = useRouter();
  const params = useSearchParams();
  const keyword = params.get("q") ?? "";
  const group = groupOf(params.get("group"));
  const category = params.get("category") ?? "";
  const list = params.get("list") ?? "";

  useReveal([keyword]);

  // 예전 주소 정리: /?group= → 카테고리 페이지, /?category= · /?list= → 품목 필터(?cats=)
  useEffect(() => {
    if (group) {
      router.replace(`/category/${group.key}`);
      return;
    }
    const listGroup = groupOf(list);
    const cats = category && ALL_CATEGORIES.includes(category)
      ? [category]
      : listGroup
        ? listGroup.categories
        : list && ALL_CATEGORIES.includes(list)
          ? [list]
          : null;
    if (cats) router.replace(`/?cats=${encodeURIComponent(cats.join("|"))}`, { scroll: false });
  }, [group, category, list, router]);

  return (
    <div className="shop">
      {!keyword && <HeroCarousel />}
      {!keyword && <CategoryRow active={null} />}
      {!keyword && <ReviewerHome />}

      <div className="reveal">
        <ProductBrowser
          spaces={SPACES}
          keyword={keyword || undefined}
          title={
            keyword ? (
              <div className="browser-title">
                <h2 className="section-title-lg">“{keyword}” 검색 결과</h2>
                <button type="button" className="link-plain small-text" onClick={() => router.replace("/", { scroll: false })}>
                  전체 상품 보기
                </button>
              </div>
            ) : (
              <h2 className="section-title-lg">전체 상품</h2>
            )
          }
        />
      </div>
    </div>
  );
}
