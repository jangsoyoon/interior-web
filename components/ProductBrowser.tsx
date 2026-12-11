"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ALL_CATEGORIES, type Space } from "@/lib/categories";
import { categoryName } from "@/lib/room";
import {
  countProducts,
  listProducts,
  PAGE_SIZE,
  SORTS,
  usePreloadBookmarks,
  type ProductSort,
  type ProductSummary,
} from "@/lib/shopping";
import { useSession } from "@/lib/session";
import { PriceSlider, priceLabel } from "./PriceSlider";
import { ShopCard, ShopGrid } from "./ShopCard";
import { SkeletonGrid } from "./Skeleton";
import { Busy } from "./Loading";

type Panel = "cats" | "price" | "sort" | null;

/**
 * 상품 목록 + 필터 막대 (품목 ▾ · 가격 ▾ · 정렬 ▾). 고른 값은 주소(?cats=&min=&max=&sort=)에 남는다.
 *  - 품목: 공간(거실·침실·주방…)을 고르고 그 공간의 품목을 체크한다. 여러 개 고를 수 있다
 *  - scope: 이 목록이 다루는 품목 (카테고리 페이지 = 그 분류의 품목). 비우면 모든 품목
 */
export function ProductBrowser({
  title,
  spaces,
  scope,
  keyword,
  brand,
  tag,
  total,
}: {
  title: ReactNode;
  spaces: Space[];
  scope?: string[];
  keyword?: string;
  /** 브랜드 페이지: 이 브랜드 상품만 */
  brand?: string;
  /** 태그 페이지: 이 태그(스타일·색상·소재·마감) 상품만 */
  tag?: string;
  /** 처음 보일 전체 상품 수 (아는 화면만: 브랜드 페이지). 곧 서버 개수(/products/count)로 바뀐다 */
  total?: number;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const { member } = useSession();

  const allowed = scope ?? ALL_CATEGORIES;
  const cats = (search.get("cats") ?? "").split("|").filter((c) => c && allowed.includes(c));
  const sort = (SORTS.find((s) => s.key === search.get("sort"))?.key ?? "recommended") as ProductSort;
  const num = (v: string | null) => (v && /^\d+$/.test(v) ? Number(v) : undefined);
  const minPrice = num(search.get("min"));
  const maxPrice = num(search.get("max"));
  const priceKey = `${minPrice ?? ""}-${maxPrice ?? ""}`;
  const hasPrice = minPrice != null || maxPrice != null;
  const catsKey = cats.join("|");

  const [panel, setPanel] = useState<Panel>(null);
  const [spaceKey, setSpaceKey] = useState(spaces[0]?.key);
  // 품목 창: 체크는 먼저 여기에만 담고, "적용"을 눌러야 목록이 바뀐다 (여러 개 고르는 동안 뒤 목록이 계속 바뀌지 않게).
  // 적용하지 않고 바깥을 누르거나 Esc 로 닫으면 고른 것은 버린다
  const [draft, setDraft] = useState<string[]>([]);
  const bar = useRef<HTMLDivElement>(null);
  const sortBar = useRef<HTMLDivElement>(null);

  const [items, setItems] = useState<ProductSummary[] | null>(null);
  const [done, setDone] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  usePreloadBookmarks((items ?? []).map((p) => p.itemId), !!member);
  // 지금 조건(품목·가격·검색어·브랜드·태그)의 전체 개수. 필터를 바꿀 때마다 다시 센다
  const [count, setCount] = useState<number | null>(total ?? null);

  const query = {
    ...(cats.length ? { categories: cats } : scope ? { categories: scope } : {}),
    keyword: keyword || undefined,
    brand,
    tag,
    sort,
    minPrice,
    maxPrice,
  };

  useEffect(() => {
    let stopped = false;
    setItems(null);
    setDone(false);
    setError(null);
    listProducts(query)
      .then((page) => {
        if (stopped) return;
        setItems(page);
        setDone(page.length < PAGE_SIZE);
      })
      .catch((e: unknown) => !stopped && setError(e instanceof Error ? e.message : "상품을 불러오지 못했어요"));
    return () => {
      stopped = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [catsKey, sort, priceKey, keyword, brand, tag, scope?.join("|"), member?.interactionKey]);

  useEffect(() => {
    let stopped = false;
    countProducts({ categories: query.categories, keyword: query.keyword, brand, tag, minPrice, maxPrice })
      .then((n) => !stopped && setCount(n))
      .catch(() => !stopped && setCount(null));
    return () => {
      stopped = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [catsKey, priceKey, keyword, brand, tag, scope?.join("|")]);

  // 바깥을 누르거나 Esc 를 누르면 펼친 창을 닫는다
  useEffect(() => {
    if (!panel) return;
    const onDown = (e: MouseEvent) => {
      // 열린 창이나 필터·정렬 버튼 안을 누른 게 아니면 닫는다 (같은 줄의 빈 곳을 눌러도 닫히게)
      const t = e.target as Element | null;
      const inside = (bar.current?.contains(t) || sortBar.current?.contains(t)) && t?.closest(".filter-panel, .filter-button");
      if (!inside) setPanel(null);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setPanel(null);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [panel]);

  async function more() {
    if (!items) return;
    setLoadingMore(true);
    try {
      const page = await listProducts({ ...query, offset: items.length });
      setItems([...items, ...page.filter((p) => !items.some((i) => i.itemId === p.itemId))]);
      setDone(page.length < PAGE_SIZE);
    } catch (e) {
      setError(e instanceof Error ? e.message : "상품을 불러오지 못했어요");
    } finally {
      setLoadingMore(false);
    }
  }

  function go(change: { cats?: string[]; price?: { min?: number; max?: number }; sort?: ProductSort }) {
    const q = new URLSearchParams(search.toString());
    q.delete("list");
    q.delete("category");
    q.delete("price");
    if (change.cats !== undefined) (change.cats.length ? q.set("cats", change.cats.join("|")) : q.delete("cats"));
    if (change.price !== undefined) {
      (change.price.min != null ? q.set("min", String(change.price.min)) : q.delete("min"));
      (change.price.max != null ? q.set("max", String(change.price.max)) : q.delete("max"));
    }
    if (change.sort !== undefined) (change.sort !== "recommended" ? q.set("sort", change.sort) : q.delete("sort"));
    const qs = q.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  const toggle = (c: string) => go({ cats: cats.includes(c) ? cats.filter((x) => x !== c) : [...cats, c] });
  const toggleDraft = (c: string) => setDraft((d) => (d.includes(c) ? d.filter((x) => x !== c) : [...d, c]));
  const space = spaces.find((s) => s.key === spaceKey) ?? spaces[0];
  const spaceAll = space ? space.categories.every((c) => draft.includes(c)) : false;
  const toggleSpace = () => {
    if (!space) return;
    setDraft((d) => (spaceAll ? d.filter((c) => !space.categories.includes(c)) : Array.from(new Set([...d, ...space.categories]))));
  };
  const openCats = () => {
    setDraft(cats);
    setPanel(panel === "cats" ? null : "cats");
  };
  const applyCats = () => {
    go({ cats: draft });
    setPanel(null);
  };
  const sortLabel = SORTS.find((s) => s.key === sort)!.label;
  // 필터 창 오른쪽 위 ×: 고른 것을 적용하지 않고 닫는다
  const closeButton = (
    <button type="button" className="filter-panel-close" aria-label="닫기" onClick={() => setPanel(null)}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M6 6l12 12M18 6L6 18" />
      </svg>
    </button>
  );
  const filtered = cats.length > 0 || hasPrice;

  return (
    <section className="browser">
      <div className="browser-head">{title}</div>

      <div className="filter-bar" ref={bar}>
        <div className="filter-group">
          <button
            type="button"
            className={["filter-button", panel === "cats" && "open", cats.length > 0 && "active"].filter(Boolean).join(" ")}
            aria-expanded={panel === "cats"}
            onClick={openCats}
          >
            품목{cats.length > 0 && <CountBadge n={cats.length} />} <span className="filter-caret" aria-hidden="true" />
          </button>
          <button
            type="button"
            className={["filter-button", panel === "price" && "open", hasPrice && "active"].filter(Boolean).join(" ")}
            aria-expanded={panel === "price"}
            onClick={() => setPanel(panel === "price" ? null : "price")}
          >
            {priceLabel(minPrice, maxPrice)} <span className="filter-caret" aria-hidden="true" />
          </button>
          {filtered && (
            <>
              <span className="filter-divider" aria-hidden="true" />
              {cats.map((c) => (
                <button key={c} type="button" className="filter-chip" onClick={() => toggle(c)} aria-label={`${categoryName(c)} 빼기`}>
                  {categoryName(c)} <span aria-hidden="true">×</span>
                </button>
              ))}
              {hasPrice && (
                <button
                  type="button"
                  className="filter-chip"
                  onClick={() => go({ price: {} })}
                  aria-label={`${priceLabel(minPrice, maxPrice)} 빼기`}
                >
                  {priceLabel(minPrice, maxPrice)} <span aria-hidden="true">×</span>
                </button>
              )}
              <button type="button" className="filter-reset" onClick={() => go({ cats: [], price: {} })}>
                초기화
              </button>
            </>
          )}
        </div>

        {panel === "cats" && space && (
          <div className="filter-panel cats" role="dialog" aria-label="품목 고르기">
            {closeButton}
            {spaces.length > 1 && (
              <ul className="space-tabs" role="tablist">
                {spaces.map((s) => {
                  const n = s.categories.filter((c) => draft.includes(c)).length;
                  return (
                    <li key={s.key}>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={s.key === space.key}
                        className={s.key === space.key ? "on" : undefined}
                        onClick={() => setSpaceKey(s.key)}
                      >
                        {s.label}
                        {n > 0 && <CountBadge n={n} />}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            <div className="space-main">
              <div className="space-body">
                <label className="check-row all">
                  <input type="checkbox" checked={spaceAll} onChange={toggleSpace} />
                  <span>{space.label} 전체</span>
                </label>
                <div className="check-grid">
                  {space.categories.map((c) => (
                    <label key={c} className="check-row">
                      <input type="checkbox" checked={draft.includes(c)} onChange={() => toggleDraft(c)} />
                      <span>{categoryName(c)}</span>
                    </label>
                  ))}
                </div>
              </div>
              <div className="filter-panel-foot">
                <button type="button" className="filter-reset" onClick={() => setDraft([])} disabled={draft.length === 0}>
                  선택 해제
                </button>
                <button type="button" className="button small" onClick={applyCats}>
                  {draft.length > 0 ? `${draft.length}개 품목 보기` : "전체 보기"}
                </button>
              </div>
            </div>
          </div>
        )}

        {panel === "price" && (
          <div className="filter-panel price" role="dialog" aria-label="가격대 고르기">
            {closeButton}
            <PriceSlider
              key={priceKey}
              min={minPrice}
              max={maxPrice}
              onApply={(min, max) => {
                go({ price: { min, max } });
                setPanel(null);
              }}
            />
          </div>
        )}

      </div>

      {/* 목록 바로 위 줄: 왼쪽 "총 N개 상품", 오른쪽 정렬 (선 없이) */}
      <div className="result-bar">
        <span className="filter-total">
          {count != null && (
            <>
              총 <b>{count.toLocaleString()}개</b> 상품
            </>
          )}
        </span>
        {/* 바깥 클릭 판단은 정렬 버튼·창만 (줄 전체로 하면 같은 줄 빈 곳을 눌러도 안 닫혔다) */}
        <div className="sort-wrap" ref={sortBar}>
          <button
            type="button"
            className={["filter-button sort", panel === "sort" && "open"].filter(Boolean).join(" ")}
            aria-expanded={panel === "sort"}
            onClick={() => setPanel(panel === "sort" ? null : "sort")}
          >
            {sortLabel} <span className="filter-caret" aria-hidden="true" />
          </button>
          {panel === "sort" && (
            <div className="filter-panel small right" role="menu" aria-label="정렬">
              {SORTS.map((s) => (
                <button
                  key={s.key}
                  type="button"
                  role="menuitemradio"
                  aria-checked={sort === s.key}
                  className={sort === s.key ? "sort-option on" : "sort-option"}
                  onClick={() => {
                    go({ sort: s.key });
                    setPanel(null);
                  }}
                >
                  {s.label}
                  {sort === s.key && (
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M5 12.5l4.5 4.5L19 7.5" />
                    </svg>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {error && <p className="error">{error}</p>}
      {!items && !error && <SkeletonGrid count={8} />}
      {items && items.length === 0 && <p className="muted empty-line">조건에 맞는 상품이 없어요. 필터를 줄여 보세요.</p>}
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
            {loadingMore ? <Busy label="불러오는 중" /> : "더 보기"}
          </button>
        </div>
      )}
    </section>
  );
}

/**
 * 동그라미 안 숫자: 한글 글꼴은 숫자 위아래 여유가 달라 글자로는 가운데가 안 맞는다.
 * SVG 로 원과 숫자를 같이 그리고, 숫자 아래선을 원 가운데 + 글자 높이(약 0.72em)의 절반에 둔다
 */
function CountBadge({ n }: { n: number }) {
  const label = n > 99 ? "99+" : String(n);
  const width = label.length > 1 ? 10 + label.length * 6 : 18;
  return (
    <svg className="count-badge" width={width} height="18" viewBox={`0 0 ${width} 18`} aria-label={`${n}개 고름`}>
      <rect width={width} height="18" rx="9" />
      <text x={width / 2} y="12.96" textAnchor="middle">
        {label}
      </text>
    </svg>
  );
}
