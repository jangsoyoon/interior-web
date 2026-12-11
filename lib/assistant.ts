"use client";

import { api } from "./api";
import type { ProductSummary } from "./shopping";

/** 쇼핑 도우미: 대화는 브라우저(localStorage)가 들고 있다가 매번 최근 대화를 함께 보낸다 (창을 닫아도 남는다) */
export interface AssistantTurn {
  role: "user" | "assistant";
  text: string;
  products?: ProductSummary[];
  usedTools?: string[];
  /** 도우미가 되물을 때 누를 수 있는 선택지 */
  choices?: string[];
  /** 상품 ID → 카드의 한 줄 이유 */
  notes?: Record<string, string>;
}

export interface AssistantAnswer {
  text: string;
  products: ProductSummary[];
  usedTools: string[];
  choices: string[];
  notes: Record<string, string>;
  conversationId: string | null;
}

export const askAssistant = (turns: AssistantTurn[], conversationId: string | null) =>
  api.post<AssistantAnswer>("/api/v1/assistant/chat", {
    messages: turns.slice(-12).map(({ role, text }) => ({ role, text })),
    analysisId: lastRoom() ?? undefined,
    conversationId: conversationId ?? undefined,
  });

// ── 이전 대화 (로그인 회원, 서버에 남는다) ──

export interface ConversationSummary {
  conversationId: string;
  title: string;
  updatedAt: string;
}

export const listConversations = () => api.get<ConversationSummary[]>("/api/v1/me/assistant/conversations");

export const openConversation = (id: string) =>
  api.get<{ conversationId: string; title: string; turns: AssistantTurn[] }>(`/api/v1/me/assistant/conversations/${encodeURIComponent(id)}`);

export const deleteConversation = (id: string) => api.delete<void>(`/api/v1/me/assistant/conversations/${encodeURIComponent(id)}`);

const CONVERSATION_KEY = "roomate.assistant.conversation";

export function loadConversationId(): string | null {
  try {
    return localStorage.getItem(CONVERSATION_KEY);
  } catch {
    return null;
  }
}

export function saveConversationId(id: string | null) {
  try {
    if (id) localStorage.setItem(CONVERSATION_KEY, id);
    else localStorage.removeItem(CONVERSATION_KEY);
  } catch {
    /* 이번 화면에서만 기억 */
  }
}

// 내 방 분석: 결과 화면을 열면 기억해 두었다가, 도우미가 "내 방과 어울리는지" 볼 때 쓴다
const ROOM_KEY = "roomate.lastRoom";

export function rememberRoom(analysisId: string) {
  try {
    localStorage.setItem(ROOM_KEY, analysisId);
  } catch {
    /* 저장소를 못 쓰면 내 방 없이 답한다 */
  }
}

export function lastRoom(): string | null {
  try {
    return localStorage.getItem(ROOM_KEY);
  } catch {
    return null;
  }
}

/** 상품을 눌렀을 때 도우미에게 보낼 말 (서버 안내문이 이 모양을 알아보고 장점·내 방 어울림을 먼저 말해 준다) */
export const askAboutProduct = (name: string, itemId: string) => `「${name.slice(0, 40)}」 이 상품 어때요? (${itemId})`;

/** 화면에 보이는 도구 흔적 ("카탈로그를 찾아봤어요") */
export const TOOL_LABEL: Record<string, string> = {
  search_products: "상품 검색",
  product_detail: "상품 정보",
  matching_items: "어울리는 조합",
  trending: "인기 순위",
  my_taste: "내 취향",
  my_room: "내 방 분석",
};

const KEY = "roomate.assistant";

export function loadTurns(): AssistantTurn[] {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as AssistantTurn[]) : [];
  } catch {
    return [];
  }
}

export function saveTurns(turns: AssistantTurn[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(turns.slice(-30)));
  } catch {
    /* 저장소를 못 쓰면 이번 화면에서만 기억한다 */
  }
}
