"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { categoryName } from "@/lib/room";
import { listProducts, PAGE_SIZE, usePreloadBookmarks, type ProductSummary } from "@/lib/shopping";
import { useSession } from "@/lib/session";
import { ShopCard, ShopGrid } from "@/components/ShopCard";
import { CategoryRow } from "@/components/CategoryRow";
import { ReviewerHome } from "@/components/ReviewerHome";
import { groupOf } from "@/lib/categories";

/**
 * 쇼핑 (첫 화면): 전체 상품을 인기 순으로, 아래 "더 보기"로 이어서 본다.
 * 검색은 머리의 검색창에서 한다 (주소 ?category=&q= 로 넘어온다. 뒤로 가기·공유해도 그대로 보인다)
 */
export function Shop() {
  const router = useRouter();
  const params = useSearchParams();
  const { member } = useSession();
  const category = params.get("category") ?? "";
  const keyword = params.get("q") ?? "";
  const group = groupOf(params.get("group"));

  const [items, setItems] = useState<ProductSummary[] | null>(null);
  const [done, setDone] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  usePreloadBookmarks((items ?? []).map((p) => p.itemId), !!member);

  useEffect(() => {
    let stopped = false;
    setItems(null);
    setError(null);
    setDone(false);
    listProducts({ category: category || undefined, categories: group?.categories, keyword: keyword || undefined })
      .then((page) => {
        if (stopped) return;
        setItems(page);
        setDone(page.length < PAGE_SIZE);
      })
      .catch((e: unknown) => !stopped && setError(e instanceof Error ? e.message : "상품을 불러오지 못했어요"));
    return () => {
      stopped = true;
    };
  }, [category, keyword, group]);

  async function more() {
    if (!items) return;
    setLoadingMore(true);
    try {
      const page = await listProducts({ category: category || undefined, categories: group?.categories, keyword: keyword || undefined, offset: items.length });
      setItems([...items, ...page.filter((p) => !items.some((i) => i.itemId === p.itemId))]);
      setDone(page.length < PAGE_SIZE);
    } catch (e) {
      setError(e instanceof Error ? e.message : "상품을 불러오지 못했어요");
    } finally {
      setLoadingMore(false);
    }
  }

  function go(next: { category?: string; q?: string }) {
    const q = new URLSearchParams();
    if (next.category) q.set("category", next.category);
    if (next.q) q.set("q", next.q);
    const s = q.toString();
    router.replace(s ? `/?${s}` : "/", { scroll: false });
  }

  return (
    <div className="shop">
      <section className="shop-banner">
        <div>
          <p className="eyebrow-lg">THE ROOM EDIT</p>
          <h1 className="display">
            내 방에,
            <br />
            내 취향을 더해요.
          </h1>
          <p className="lead-lg">내 방과 추구미 사진을 올리면 공간에 어울리는 가구를 골라 드려요.</p>
        </div>
        <Link href="/start" className="button large">
          내 방 사진으로 추천받기 →
        </Link>
      </section>

      <CategoryRow active={group?.key ?? null} />

      {!keyword && !category && !group && <ReviewerHome />}

      <div className="shop-head">
        <h2 className="section-title-lg">
          {keyword ? `“${keyword}” 검색 결과` : category ? categoryName(category) : group ? group.label : "전체 상품"}
        </h2>
        {(keyword || category || group) && (
          <button type="button" className="link-plain small-text" onClick={() => go({})}>
            전체 상품 보기
          </button>
        )}
      </div>

      {error && <p className="error">{error}</p>}
      {!items && !error && <p className="muted">불러오는 중…</p>}
      {items && items.length === 0 && <p className="muted">맞는 상품이 없어요.</p>}
      {items && items.length > 0 && (
        <ShopGrid>
          {items.map((p) => (
            <ShopCard key={p.itemId} product={p} />
          ))}
        </ShopGrid>
      )}
      {items && !done && (
        <div className="center">
          <button type="button" className="button outline large" disabled={loadingMore} onClick={() => void more()}>
            {loadingMore ? "불러오는 중…" : "더 보기"}
          </button>
        </div>
      )}
    </div>
  );
}
