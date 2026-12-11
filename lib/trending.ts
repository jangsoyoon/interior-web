"use client";

import { useEffect, useState } from "react";
import { api } from "./api";
import type { ProductSummary } from "./shopping";

export interface Trending {
  product: ProductSummary;
  /** 최근 7일 동안 담은 회원 수 (0 = 담긴 기록이 없어 인기 순으로 채운 상품) */
  addedBy: number;
  /** 지난 7일 순위와 비교 */
  change: "up" | "down" | "new" | "same";
  steps: number;
}

/** 지금 많이 담는 상품 1~limit 위 (머리 줄의 돌아가는 순위가 쓴다). 실패하면 빈 목록 */
export function useTrending(limit = 10): Trending[] | null {
  const [items, setItems] = useState<Trending[] | null>(null);
  useEffect(() => {
    let stopped = false;
    api
      .get<Trending[]>(`/api/v1/products/trending?limit=${limit}&days=7`)
      .then((list) => !stopped && setItems(list))
      .catch(() => !stopped && setItems([]));
    return () => {
      stopped = true;
    };
  }, [limit]);
  return items;
}
