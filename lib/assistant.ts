"use client";

import { api } from "./api";
import type { ProductSummary } from "./shopping";

/** 쇼핑 도우미: 대화는 화면(세션 저장소)이 들고 있다가 매번 최근 대화를 함께 보낸다 */
export interface AssistantTurn {
  role: "user" | "assistant";
  text: string;
  products?: ProductSummary[];
  usedTools?: string[];
}

export interface AssistantAnswer {
  text: string;
  products: ProductSummary[];
  usedTools: string[];
}

export const askAssistant = (turns: AssistantTurn[]) =>
  api.post<AssistantAnswer>("/api/v1/assistant/chat", {
    messages: turns.slice(-12).map(({ role, text }) => ({ role, text })),
  });

/** 화면에 보이는 도구 흔적 ("카탈로그를 찾아봤어요") */
export const TOOL_LABEL: Record<string, string> = {
  search_products: "상품 검색",
  product_detail: "상품 정보",
  matching_items: "어울리는 조합",
  trending: "인기 순위",
};

const KEY = "roomate.assistant";

export function loadTurns(): AssistantTurn[] {
  try {
    const raw = sessionStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as AssistantTurn[]) : [];
  } catch {
    return [];
  }
}

export function saveTurns(turns: AssistantTurn[]) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(turns.slice(-30)));
  } catch {
    /* 저장소를 못 쓰면 이번 화면에서만 기억한다 */
  }
}
