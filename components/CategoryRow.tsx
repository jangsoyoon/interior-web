"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { CATEGORY_GROUPS } from "@/lib/categories";
import { CategoryIcon } from "./CategoryIcons";

/**
 * 카테고리 줄 (일러스트 아이콘 + 이름, 상자 없이).
 * 넘치면 가로로 밀어 보고, 오른쪽·왼쪽 화살표로도 넘긴다
 */
export function CategoryRow({ active, title = "카테고리" }: { active: string | null; title?: string | null }) {
  const row = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ left: false, right: false });

  // 화살표는 더 밀 수 있는 쪽에만 보인다
  useEffect(() => {
    const el = row.current;
    if (!el) return;
    const update = () => setEdges({ left: el.scrollLeft > 4, right: el.scrollLeft + el.clientWidth < el.scrollWidth - 4 });
    update();
    el.addEventListener("scroll", update, { passive: true });
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => {
      el.removeEventListener("scroll", update);
      observer.disconnect();
    };
  }, []);

  const slide = (dir: 1 | -1) => row.current?.scrollBy({ left: dir * row.current.clientWidth * 0.8, behavior: "smooth" });

  return (
    <section className="category-row-wrap" aria-label="카테고리">
      {title && <h2 className="section-title-lg">{title}</h2>}
      <div className="category-row-box">
        {edges.left && (
          <button type="button" className="row-arrow left" aria-label="앞 카테고리" onClick={() => slide(-1)}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6" /></svg>
          </button>
        )}
        <div className="category-row" ref={row}>
          {CATEGORY_GROUPS.map((g) => {
            const on = active === g.key;
            return (
              <Link key={g.key} href={`/category/${g.key}`} className={on ? "category-tile on" : "category-tile"} aria-current={on ? "page" : undefined}>
                <span className="category-thumb">
                  <CategoryIcon group={g.key} />
                </span>
                <span className="category-name">{g.label}</span>
              </Link>
            );
          })}
        </div>
        {edges.right && (
          <button type="button" className="row-arrow right" aria-label="다음 카테고리" onClick={() => slide(1)}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
          </button>
        )}
      </div>
    </section>
  );
}
