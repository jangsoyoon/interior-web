"use client";

import { api } from "./api";
import type { ProductSummary } from "./shopping";

/** 집 구경 큐레이터가 꾸민 방 (카탈로그 상품으로 꾸민 방, 실제 사람의 집이 아님) */
export interface CuratedLook {
  lookId: string;
  theme: string;
  title: string;
  story: string;
  createdAt: string;
  items: { itemId: string; note: string; product: ProductSummary | null }[];
}

export const getLooks = () => api.get<CuratedLook[]>("/api/v1/looks");
export const getLook = (id: string) => api.get<CuratedLook>(`/api/v1/looks/${encodeURIComponent(id)}`);
/** 에이전트가 찾고 고르는 데 20~40초 걸린다 */
export const curateLook = (theme: string) => api.post<CuratedLook>("/api/v1/looks", { theme });

export const THEMES = ["원목 내추럴 침실", "화이트 미니멀 원룸", "빈티지 무드 거실", "모던 홈오피스", "아늑한 아이 방", "카페 같은 다이닝"];
