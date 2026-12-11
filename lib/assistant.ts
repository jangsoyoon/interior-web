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
  /** 도우미가 세운 상황 기준 (화면에는 안 보이고, 다음 질문 때 함께 보낸다) */
  criteria?: string | null;
  /** 화면이 남긴 말 ("보러 오셨네요!")이 가리키는 상품. 다음 질문 때 [보여 준 상품] 으로 함께 보낸다 */
  aboutItemId?: string;
  /** 고객이 이 답 뒤에 기준 칩을 × 로 뺐다 (다음 질문 때 [기준 해제] 로 알려 모델이 앞 상황을 다시 꺼내지 않게) */
  criteriaCleared?: boolean;
  /** 그 상품 (말풍선 위 작은 카드로 보여 준다) */
  about?: { product: ProductSummary; reason: string | null };
}

export interface AssistantAnswer {
  text: string;
  products: ProductSummary[];
  usedTools: string[];
  choices: string[];
  notes: Record<string, string>;
  conversationId: string | null;
  criteria?: string | null;
}

export const askAssistant = (turns: AssistantTurn[], conversationId: string | null, page?: string) =>
  api.post<AssistantAnswer>("/api/v1/assistant/chat", {
    // 도우미 답에는 그때 보여 준 상품 번호와 세운 기준을 덧붙여 보낸다 (화면에는 안 보인다):
    // "다른 후보"를 찾을 때 이미 보여 준 것을 빼고, "더 저렴한 것"처럼 이어 물어도 같은 기준(예: 가죽 피하기)이 걸리게
    messages: turns.slice(-12).map(({ role, text, products, criteria, aboutItemId, criteriaCleared }) => ({
      role,
      text: role === "assistant" ? withMarks(text, products, criteria, aboutItemId, criteriaCleared) : text,
    })),
    analysisId: lastRoom() ?? undefined,
    conversationId: conversationId ?? undefined,
    // 지금 보고 있는 화면: "이 화면 어떻게 써요?"에 그 화면 안내로 답한다
    page: page ?? (typeof window !== "undefined" ? window.location.pathname : undefined),
  });

const MAX_MESSAGE = 1000;

/** 도우미가 세운 상황 기준 표시("situation=고양이 키움; …; kept=yes; ask=…")에서 화면에 쓸 것만 */
export function criteriaInfo(criteria?: string | null): { situation: string; asking: boolean } | null {
  if (!criteria) return null;
  const fields = Object.fromEntries(
    criteria.split(";").map((part) => {
      const i = part.indexOf("=");
      return i < 0 ? [part.trim(), ""] : [part.slice(0, i).trim(), part.slice(i + 1).trim()];
    }),
  );
  return { situation: fields.situation || "상황", asking: !!fields.ask };
}

/** 지금 대화에 걸린 기준: 가장 최근 도우미 답의 기준 (그 답 번호와 함께) */
export function activeCriteria(turns: AssistantTurn[]): { index: number; situation: string; asking: boolean } | null {
  for (let i = turns.length - 1; i >= 0; i--) {
    if (turns[i].role !== "assistant") continue;
    const info = criteriaInfo(turns[i].criteria);
    return info ? { index: i, ...info } : null;
  }
  return null;
}

function withMarks(text: string, products?: ProductSummary[], criteria?: string | null, aboutItemId?: string, cleared?: boolean) {
  const shown = [...(products ?? []).map((p) => p.itemId), ...(aboutItemId ? [aboutItemId] : [])];
  const marks = [
    shown.length ? `[보여 준 상품: ${shown.join(", ")}]` : "",
    criteria ? `[기준: ${criteria}]` : "",
    cleared ? "[기준 해제]" : "",
  ].filter(Boolean);
  if (!marks.length) return text;
  const suffix = `\n${marks.join("\n")}`;
  // 서버가 받는 한 메시지는 1000자까지: 표시는 살리고 본문을 줄인다
  return text.slice(0, Math.max(0, MAX_MESSAGE - suffix.length)) + suffix;
}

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

/**
 * 말풍선에 쓸 상품 이름: 도우미가 카드에 붙여 준 짧은 우리말 이름("브라운 원목 6칸 서랍장")이 있으면 그것,
 * 없거나 문장처럼 길면 원래 상품명. 긴 영문 상품명이 말풍선을 두 줄로 채우지 않게
 */
export function shortName(reason: string | null | undefined, name: string): string {
  const r = reason?.trim();
  return r && r.length <= 24 && !/[.!?。]$/.test(r) ? r : name;
}

/** 상품을 눌렀을 때 도우미에게 보낼 말 (서버 안내문이 이 모양을 알아보고 장점·내 방 어울림을 먼저 말해 준다) */
export const askAboutProduct = (name: string, itemId: string) => `「${name.slice(0, 40)}」 이 상품 어때요? (${itemId})`;

/** 화면에 보이는 도구 흔적 ("카탈로그를 찾아봤어요") */
export const TOOL_LABEL: Record<string, string> = {
  search_products: "상품 검색",
  product_detail: "상품 정보",
  matching_items: "어울리는 조합",
  trending: "인기 순위",
  search_by_description: "상품 설명",
  find_alternatives: "다른 후보 비교",
  set_criteria: "기준 정하기",
  my_taste: "내 취향",
  my_room: "내 방 분석",
  my_spaces: "저장한 공간",
  compare_taste: "보드와 내 공간 비교",
  show_products: "",
  explain_product: "",
  ask_user: "",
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

/** 추천 설명 ("이유 ¦ +장점 ¦ -아쉬운 점 ¦ #순위 까닭"). 예전 대화의 한 줄 설명은 이유만 있다 */
export interface PickNote {
  reason: string;
  pros: string[];
  con: string | null;
  rankWhy: string | null;
  /** 스타일·색·소재 태그 (상품 하나를 자세히 볼 때) */
  tags: string[];
}

export function parsePickNote(raw: string | undefined): PickNote | null {
  if (!raw) return null;
  const parts = raw.split(" ¦ ").map((x) => x.trim()).filter(Boolean);
  const note: PickNote = { reason: "", pros: [], con: null, rankWhy: null, tags: [] };
  for (const p of parts) {
    if (p.startsWith("+")) note.pros.push(p.slice(1).trim());
    else if (p.startsWith("-")) note.con = p.slice(1).trim();
    else if (p.startsWith("#")) note.rankWhy = p.slice(1).trim();
    else if (p.startsWith("@")) note.tags.push(p.slice(1).trim());
    else if (!note.reason) note.reason = p;
  }
  return note;
}

/**
 * 사진 분석을 기다리는 화면이 떠 있는지 도우미에 알린다 (도우미 버튼을 작게 줄이고 "기다리는 동안 물어보세요"를 띄우려고).
 * 화면 주소만으로는 /rooms/{id} 가 기다리는 중인지 결과인지 알 수 없어서 이벤트로 알린다
 */
export const ANALYZING_EVENT = "roomate:analyzing";

export function signalAnalyzing(on: boolean) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<boolean>(ANALYZING_EVENT, { detail: on }));
}

/** 다른 화면에서 도우미를 열고 질문을 바로 보낸다 (예: 보드 비교의 [이 품목 찾아보기]) */
export const ASK_EVENT = "roomate:ask";

export function askInAssistant(text: string) {
  if (typeof window === "undefined") return;
  // 열려 있는 팝업(사진 창 등)은 맨 위 층에 떠서 버섯집사 대화창을 가린다 → 모두 닫고 대화창을 연다
  document.querySelectorAll<HTMLDialogElement>("dialog[open]").forEach((d) => d.close());
  window.dispatchEvent(new CustomEvent<string>(ASK_EVENT, { detail: text }));
}
