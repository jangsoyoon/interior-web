"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ProductSummary } from "@/lib/shopping";
import { useEffect, useRef, useState } from "react";
import { ApiError } from "@/lib/api";
import {
  askAboutProduct,
  shortName,
  askAssistant,
  deleteConversation,
  listConversations,
  loadConversationId,
  loadTurns,
  openConversation,
  saveConversationId,
  saveTurns,
  activeCriteria,
  TOOL_LABEL,
  type AssistantTurn,
  type ConversationSummary,
  parsePickNote,
  type PickNote,
  ANALYZING_EVENT,
  ASK_EVENT,
} from "@/lib/assistant";
import { useSession } from "@/lib/session";
import { productHref, won } from "@/lib/room";
import { CartIconButton } from "./ShopCard";
import { Logo } from "./Logo";
import { Loading } from "./Loading";

/** 도우미가 선택지를 주지 않았을 때 이어서 물을 거리 (새 대화 없이 계속 이어 간다) */
const NEXT_TOPICS = ["침대·침구 보기", "소파·거실 가구", "식탁·의자", "러그·커튼"];
/** 추천한 상품의 상세 페이지에 왔을 때 고를 거리 */
const VISIT_CHOICES = ["아쉬운 점은?", "크기는 괜찮을까?", "비슷한데 더 저렴한 것", "어울리는 조합"];

/** 화면마다 먼저 보여 줄 질문 (사용법은 서비스 안내서로 답한다) */
const PAGE_SUGGESTIONS: Record<string, string[]> = {
  "/start": ["이 화면은 어떻게 써요?", "어떤 사진을 올리면 좋아요?", "원하는 스타일 사진은 뭐예요?"],
  "/rooms": ["이 공간에 어울리는 러그 찾아줘", "지금 가구랑 어울리는 조명은?"],
  "/products": ["이 상품이랑 어울리는 거 찾아줘", "비슷한데 더 저렴한 건?"],
  "/homes": ["모아 둔 사진처럼 내 침실 꾸미려면 뭐가 필요해?", "집 구경 사진은 어떻게 올려요?", "요즘 인기 있는 스타일은?"],
  "/pins": ["이 사진 속 가구랑 비슷한 거 찾아줘", "모아 둔 사진처럼 내 침실 꾸미려면 뭐가 필요해?"],
  "/boards": ["모아 둔 사진처럼 내 침실 꾸미려면 뭐가 필요해?", "보드는 어떻게 써요?", "사진을 집 구경에 올리면 어떻게 돼요?"],
  "/cart": ["주문하면 배송은 어떻게 돼요?", "결제는 어떻게 해요?"],
  "/me": ["내 공간은 뭐예요?", "내 침실에 어울리는 협탁 찾아줘"],
};

const SUGGESTIONS = [
  "원목 침실에 어울리는 협탁 찾아줘",
  "10만원 이하 러그 추천해줘",
  "요즘 사람들이 많이 담는 상품은?",
  "화이트 톤 식탁이랑 어울리는 의자",
];

/**
 * 쇼핑 도우미: 화면 오른쪽 아래 버튼 → 대화 창. 말로 원하는 걸 설명하면 서비스의 검색·어울리는 조합·인기 순위를
 * 직접 찾아보고 상품 카드로 골라 준다 (서버의 Claude 도구 사용 에이전트). 대화는 브라우저에 남아 이어서 물을 수 있다
 */
/** 화면별 사용법 말풍선 (도우미 위). 홈은 무엇이든, 시작 화면은 쓰는 법 */
const ANALYZING_KEY = "analyzing";
const HELP_NUDGE: Record<string, string> = {
  "/": "무엇이든 질문하세요!",
  [ANALYZING_KEY]: "기다리는 동안 궁금한 걸 물어보세요!",
  "/start": "어떻게 쓰는지 모르겠다고요? 저한테 물어보세요!",
  "/rooms": "이 공간에 어울리는 걸 더 찾아 드릴까요?",
  "/products": "이 상품, 궁금한 게 있으면 물어보세요!",
  "/category": "원하는 조건을 말하면 골라 드려요!",
  "/tag": "원하는 조건을 말하면 골라 드려요!",
  "/brand": "원하는 조건을 말하면 골라 드려요!",
  "/homes": "마음에 드는 집, 비슷하게 꾸며 볼까요?",
  "/pins": "이 사진 속 가구, 비슷한 걸 찾아 드릴까요?",
  "/boards": "모은 사진 분위기로 상품을 찾아 드릴까요?",
  "/bookmarks": "찜한 상품이랑 어울리는 것도 찾아 드릴까요?",
  "/cart": "결제·배송이 궁금하면 물어보세요!",
  "/me": "내 공간에 맞는 상품을 찾아 드릴까요?",
};

/**
 * 주소에 맞는 화면 이름 ("/products/123" → "/products"). 말풍선·추천 질문을 화면 종류별로 고르고,
 * "한 번 닫으면 이번 방문 동안 그 화면 종류에서는 다시 안 띄우기"도 이 이름으로 기억한다 (상품마다 또 뜨지 않게)
 */
function pageKey(pathname: string | null): string {
  const path = pathname ?? "/";
  if (path === "/") return "/";
  const first = "/" + (path.split("/")[1] ?? "");
  return first;
}

export function ShoppingAssistant() {
  const [open, setOpen] = useState(false);
  // 추천한 상품의 상세 페이지로 가면 도우미 버튼 위에 띄우는 말풍선 (누르면 대화가 열린다)
  const [nudge, setNudge] = useState<string | null>(null);
  // 사용법 말풍선 (홈·시작 화면): 들어오고 조금 뒤에 한 번, 이 탭에서 한 번 닫았으면 다시 띄우지 않는다
  const [help, setHelp] = useState<string | null>(null);
  const visited = useRef<string | null>(null);
  const pathname = usePathname();
  const [turns, setTurns] = useState<AssistantTurn[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const list = useRef<HTMLDivElement>(null);
  const { member } = useSession();
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [history, setHistory] = useState<ConversationSummary[] | null>(null);
  const [showHistory, setShowHistory] = useState(false);

  useEffect(() => {
    setTurns(loadTurns());
    setConversationId(loadConversationId());
  }, []);

  // 이전 대화 목록 (로그인 회원만)
  async function openHistory() {
    setShowHistory(true);
    setHistory(null);
    try {
      setHistory(await listConversations());
    } catch {
      setHistory([]);
    }
  }

  async function resume(id: string) {
    try {
      const c = await openConversation(id);
      setTurns(c.turns);
      saveTurns(c.turns);
      setConversationId(c.conversationId);
      saveConversationId(c.conversationId);
      setShowHistory(false);
    } catch {
      setError("대화를 불러오지 못했어요");
    }
  }

  // 지우기는 목록에 그대로 머문다 (지운 대화가 지금 대화여도 새 대화 화면으로 넘기지 않는다)
  async function remove(id: string) {
    try {
      await deleteConversation(id);
    } catch {
      setError("대화를 지우지 못했어요");
      return;
    }
    setHistory((h) => h?.filter((c) => c.conversationId !== id) ?? null);
    if (id === conversationId) {
      setTurns([]);
      saveTurns([]);
      setConversationId(null);
      saveConversationId(null);
    }
  }
  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight, behavior: "smooth" });
  }, [turns, busy, open]);

  // 다른 화면이 "이걸 물어봐 줘"라고 하면 도우미를 열고 바로 보낸다 (send 는 매번 새로 만들어지니 최신 것을 ref 로)
  const sendRef = useRef<(text: string) => Promise<void>>(async () => undefined);
  useEffect(() => {
    const on = (e: Event) => {
      const text = (e as CustomEvent<string>).detail;
      if (!text) return;
      setOpen(true);
      void sendRef.current(text);
    };
    window.addEventListener(ASK_EVENT, on);
    return () => window.removeEventListener(ASK_EVENT, on);
  }, []);

  async function send(text: string) {
    const q = text.trim();
    if (!q || busy) return;
    const next: AssistantTurn[] = [...turns, { role: "user", text: q }];
    setTurns(next);
    setInput("");
    setBusy(true);
    setError(null);
    try {
      const answer = await askAssistant(next, conversationId);
      if (answer.conversationId) {
        setConversationId(answer.conversationId);
        saveConversationId(answer.conversationId);
      }
      const done: AssistantTurn[] = [...next, { role: "assistant", text: answer.text, products: answer.products, usedTools: answer.usedTools, choices: answer.choices, notes: answer.notes, criteria: answer.criteria ?? null }];
      setTurns(done);
      saveTurns(done);
    } catch (e) {
      setError(
        e instanceof ApiError && e.status === 503
          ? "버섯집사가 아직 켜져 있지 않아요 (서버에 API 키가 필요해요)"
          : e instanceof Error
            ? e.message
            : "버섯집사가 답하지 못했어요",
      );
      setTurns(turns); // 보내지 못한 질문은 입력 칸으로 되돌린다
      setInput(q);
    } finally {
      setBusy(false);
    }
  }

  function reset() {
    setTurns([]);
    saveTurns([]);
    setConversationId(null);
    saveConversationId(null);
    setError(null);
    setShowHistory(false);
  }

  // 사진 분석을 기다리는 동안: 버튼은 작게, "기다리는 동안 물어보세요"를 한 번 띄운다
  const [analyzing, setAnalyzing] = useState(false);
  useEffect(() => {
    const on = (e: Event) => setAnalyzing(!!(e as CustomEvent<boolean>).detail);
    window.addEventListener(ANALYZING_EVENT, on);
    return () => window.removeEventListener(ANALYZING_EVENT, on);
  }, []);

  const compactFab = (pathname ?? "").startsWith("/start") || analyzing; // 사진으로 시작하기 · 분석 기다리는 중

  // 도우미가 보여 준 상품의 상세 페이지에 왔다 → 대화에 "보러 오셨네요!"를 남기고 궁금한 걸 고르게 한다
  useEffect(() => {
    const m = /^\/products\/([^/?#]+)/.exec(pathname ?? "");
    if (!m) {
      setNudge(null);
      return;
    }
    const id = decodeURIComponent(m[1]);
    if (visited.current === id) return;
    const from = [...turns].reverse().find((t) => t.role === "assistant" && t.products?.some((p) => p.itemId === id));
    const shown = from?.products?.find((p) => p.itemId === id);
    if (!from || !shown) return;
    visited.current = id;
    const name = shortName(parsePickNote(from.notes?.[id])?.reason, shown.name);
    // 말풍선 글에는 상품 이름을 넣지 않는다 (위에 작은 상품 카드로 보여 준다). 서버에는 상품 번호로 알려 준다
    const turn: AssistantTurn = {
      role: "assistant",
      text: "이 상품 보러 오셨네요! 더 궁금한 게 있으면 편하게 물어봐 주세요.",
      choices: VISIT_CHOICES,
      aboutItemId: id,
      about: { product: shown, reason: parsePickNote(from.notes?.[id])?.reason ?? null },
    };
    const next = [...turns, turn];
    setTurns(next);
    saveTurns(next);
    if (!open) setNudge(`「${name}」 더 궁금한 게 있으세요?`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  useEffect(() => {
    setHelp(null);
    const page = analyzing ? ANALYZING_KEY : pageKey(pathname);
    const text = HELP_NUDGE[page];
    if (!text) return;
    const key = `roomate.help-nudge:${page}`;
    try {
      if (sessionStorage.getItem(key)) return;
    } catch {
      return;
    }
    const timer = setTimeout(() => setHelp(text), analyzing ? 1500 : 2500);
    return () => clearTimeout(timer);
  }, [pathname, analyzing]);

  // 도우미를 열었으면 사용법 말풍선은 다시 띄우지 않는다
  useEffect(() => {
    if (open && help) closeHelp();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  sendRef.current = send;

  const closeHelp = () => {
    setHelp(null);
    try {
      sessionStorage.setItem(`roomate.help-nudge:${analyzing ? ANALYZING_KEY : pageKey(pathname)}`, "1");
    } catch {
      // 저장소를 못 쓰면 이번만 닫는다
    }
  };

  return (
    <>
      {help && !nudge && !open && (
        <div className={compactFab ? "assistant-nudge compact" : "assistant-nudge"}>
          <button
            type="button"
            className="assistant-nudge-text"
            onClick={() => {
              closeHelp();
              setOpen(true);
            }}
          >
            {help}
          </button>
          <button type="button" className="assistant-nudge-close" aria-label="닫기" onClick={closeHelp}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>
      )}
      {nudge && !open && (
        <div className={compactFab ? "assistant-nudge compact" : "assistant-nudge"}>
          <button
            type="button"
            className="assistant-nudge-text"
            onClick={() => {
              setNudge(null);
              setOpen(true);
            }}
          >
            {nudge}
          </button>
          <button type="button" className="assistant-nudge-close" aria-label="닫기" onClick={() => setNudge(null)}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>
      )}
      <button
        type="button"
        // 사진으로 시작하기처럼 아래쪽에 다음 버튼이 있는 화면에서는 동그란 버튼으로 작게 (겹치지 않게)
        className={["assistant-fab", open && "open", compactFab && "compact"].filter(Boolean).join(" ")}
        aria-expanded={open}
        aria-label={open ? "버섯집사봇 닫기" : "버섯집사봇 열기"}
        onClick={() => {
          setNudge(null);
          setOpen(!open);
        }}
      >
        {open ? (
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        ) : (
          <>
            <span className="assistant-fab-logo">
              <Logo size={27} wordmark={false} />
            </span>
            {!compactFab && <span>버섯집사봇</span>}
          </>
        )}
      </button>

      {open && (
        <section className="assistant-panel" role="dialog" aria-label="버섯집사">
          {/* 메시지 앱처럼: 대화 화면의 ‹ 는 대화 목록으로, 목록에서 대화를 누르면 그 대화로 */}
          <header className="assistant-head">
            {member && !showHistory && (
              <button type="button" className="assistant-back" aria-label="이전 대화 목록" title="이전 대화" onClick={() => void openHistory()}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M15 6l-6 6 6 6" />
                </svg>
              </button>
            )}
            <div className="assistant-head-text">
              <strong className="assistant-head-title">
                {!showHistory && <Logo size={17} wordmark={false} />}
                {showHistory ? "이전 대화" : "버섯집사"}
              </strong>
              {showHistory && <span className="muted small-text">이어서 볼 대화를 골라 주세요</span>}
            </div>
            {(showHistory || turns.length > 0) && (
              <button type="button" className="assistant-new" onClick={reset} aria-label="새 대화 시작하기" title="새 대화 시작하기">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12 5v14M5 12h14" />
                </svg>
                새 대화
              </button>
            )}
            {/* 닫기는 창 오른쪽 위에 (보통 창처럼). 열려 있는 동안 아래 둥근 버튼은 감춘다 */}
            <button type="button" className="assistant-close" aria-label="버섯집사 닫기" onClick={() => setOpen(false)}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </header>

          {showHistory && (
            <div className="assistant-history">
              {error && <p className="error small-text">{error}</p>}
              {!history && <Loading label="불러오는 중" className="small-text" />}
              {history && history.length === 0 && <p className="muted small-text">아직 저장된 대화가 없어요.</p>}
              {history?.map((c) => {
                const d = new Date(c.updatedAt);
                return (
                  <div key={c.conversationId} className={c.conversationId === conversationId ? "assistant-history-row on" : "assistant-history-row"}>
                    <button type="button" className="assistant-history-open" onClick={() => void resume(c.conversationId)}>
                      <span className="assistant-history-title">{c.title}</span>
                      <span className="muted small-text">{`${d.getMonth() + 1}.${d.getDate()} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`}</span>
                    </button>
                    <button
                      type="button"
                      className="assistant-history-delete"
                      aria-label="대화 지우기"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        void remove(c.conversationId);
                      }}
                    >
                      ×
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          <div className="assistant-list" ref={list} hidden={showHistory}>
            {turns.length === 0 && (
              <div className="assistant-hello">
                <p>
                  안녕하세요! 룸메이트의 버섯집사예요.
                  <br />
                  스타일·색·가격·어울리는 가구를 말해 주시면 직접 찾아서 골라 드릴게요.
                </p>
                <div className="assistant-suggest">
                  {[...(PAGE_SUGGESTIONS[pageKey(pathname)] ?? []), ...SUGGESTIONS].slice(0, 5).map((s) => (
                    <button key={s} type="button" onClick={() => void send(s)}>
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {turns.map((t, i) => (
              <div key={i} className={`assistant-turn ${t.role}`}>
                {t.role === "assistant" && !!t.usedTools?.some((x) => TOOL_LABEL[x] !== "") && (
                  <span className="assistant-tools">
                    {t.usedTools.map((x) => TOOL_LABEL[x] ?? x).filter(Boolean).join(" · ")} 확인
                  </span>
                )}
                {/* 상품을 눌러 물은 말의 끝 (상품ID) 는 서버용이라 화면에서는 감춘다 */}
                {t.role === "user" && askedProduct(turns, i) ? (
                  <AskedBubble asked={askedProduct(turns, i)!} />
                ) : t.role === "assistant" && t.about ? (
                  <VisitBubble product={t.about.product} reason={t.about.reason} text={t.text} />
                ) : (
                  <BubbleText text={t.role === "user" ? t.text.replace(/\s\([A-Za-z0-9_-]{4,32}\)$/, "") : t.text} list={t.role === "assistant"} />
                )}
                {!!t.products?.length && (
                  <div className="assistant-products">
                    {t.products!.length > 1 && (
                      <p className="assistant-rank-caption">
                        <b>제가 추천하는 순위예요</b>
                        <span>카드를 누르면 장점을 정리해 드리거나 상세 페이지로 안내해요</span>
                      </p>
                    )}
                    {t.products.map((p, pi) => (
                      <PickCard
                        key={p.itemId}
                        brief={t.products!.length === 1 && !!parsePickNote(t.notes?.[p.itemId])?.pros.length}
                        product={p}
                        rank={pi + 1}
                        note={parsePickNote(t.notes?.[p.itemId])}
                        busy={busy}
                        onAsk={() => void send(askAboutProduct(shortName(parsePickNote(t.notes?.[p.itemId])?.reason, p.name), p.itemId))}
                        onLeave={() => setOpen(false)}
                      />
                    ))}
                  </div>
                )}
                {/* 되묻기 선택지: 마지막 답에만, 누르면 그 말로 이어서 묻는다 */}
                {t.role === "assistant" && i === turns.length - 1 && !busy && (
                  <div className="assistant-choices">
                    {(t.choices?.length ? t.choices : NEXT_TOPICS).map((c) => (
                      <button key={c} type="button" onClick={() => void send(c)}>
                        {c}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
            {busy && (
              <div className="assistant-turn assistant">
                <p className="assistant-bubble typing">
                  <span />
                  <span />
                  <span />
                </p>
              </div>
            )}
            {error && <p className="error small-text">{error}</p>}
          </div>

          {(() => {
            // 걸려 있는 상황 기준: 입력창 위 칩으로 보여 주고 × 로 뺀다 (기준을 둘지 묻는 중이면 선택지가 대신한다)
            const active = activeCriteria(turns);
            if (!active || active.asking) return null;
            return (
              <div className="assistant-criteria">
                <span>{active.situation} 기준으로 찾는 중</span>
                <button
                  type="button"
                  aria-label={`${active.situation} 기준 빼기`}
                  onClick={() => {
                    // 지금까지 모든 답에서 기준을 빼고, 마지막 답에 "기준 해제"를 남긴다 (모델이 앞 대화의 상황을 다시 꺼내지 않게)
                    const lastAssistant = turns.map((t) => t.role).lastIndexOf("assistant");
                    const next = turns.map((t, i) => ({ ...t, criteria: null, ...(i === lastAssistant ? { criteriaCleared: true } : {}) }));
                    setTurns(next);
                    saveTurns(next);
                  }}
                >
                  ×
                </button>
              </div>
            );
          })()}
          <form
            className="assistant-input"
            onSubmit={(e) => {
              e.preventDefault();
              // 한글 조합 중 Enter 면 마지막 글자가 아직 상태에 없다 → 입력 칸의 실제 값으로 보낸다
              const field = e.currentTarget.elements.namedItem("q") as HTMLInputElement | null;
              void send(field?.value ?? input);
            }}
          >
            <input
              name="q"
              value={input}
              maxLength={1000}
              placeholder="예: 원목 침대에 어울리는 협탁"
              onChange={(e) => setInput(e.target.value)}
              disabled={busy}
            />
            <button type="submit" className="button" disabled={busy || !input.trim()}>
              보내기
            </button>
          </form>
        </section>
      )}
    </>
  );
}

const RANK_LABEL = ["1위", "2위", "3위", "4위", "5위", "6위", "7위", "8위"];

/**
 * 추천 상품 카드: 순위 · 이름 · 가격 · 한 줄 이유만 보이고, 누르면 장점 · 아쉬운 점 · 이 순위인 까닭이 펼쳐진다.
 * 펼친 곳에서 "더 도움이 필요해요"로 도우미에게 자세한 설명을 듣거나, 상품 페이지로 바로 간다
 */
function PickCard({
  brief = false,
  product: p,
  rank,
  note,
  busy,
  onAsk,
  onLeave,
}: {
  /** 상품 하나 한눈에 보기: 처음부터 펼쳐서 장점 · 스타일 · 가격 · 어울림 · 아쉬운 점을 나눠 보여 준다 */
  brief?: boolean;
  product: ProductSummary;
  rank: number;
  note: PickNote | null;
  busy: boolean;
  onAsk: () => void;
  onLeave: () => void;
}) {
  const [open, setOpen] = useState(brief);
  return (
    <div className={["assistant-pick", open && "open", brief && "brief"].filter(Boolean).join(" ")}>
      <div className="assistant-product">
        <button type="button" className="assistant-product-image" onClick={() => setOpen(!open)} aria-expanded={open}>
          {!brief && <span className={rank === 1 ? "assistant-rank top" : "assistant-rank"}>{RANK_LABEL[rank - 1] ?? `${rank}위`}</span>}
          {p.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={p.imageUrl} alt={p.name} loading="lazy" />
          ) : null}
        </button>
        <button type="button" className="assistant-product-body" onClick={() => setOpen(!open)} aria-expanded={open}>
          <span className="assistant-product-name">{p.name}</span>
          {!brief && note?.reason && <span className="assistant-product-note">{note.reason}</span>}
          <span className="assistant-product-meta">
            {p.priceKrw ? <strong className="assistant-product-price">{won(p.priceKrw)}</strong> : null}
          </span>
          {/* 한눈에 보기: 스타일 태그는 상품 이름·가격 바로 아래에 작게 */}
          {brief && note && note.tags.length > 0 && (
            <span className="assistant-brief-tags head">
              {note.tags.map((x) => (
                <span key={x}>#{x}</span>
              ))}
            </span>
          )}
        </button>
        <CartIconButton itemId={p.itemId} />
      </div>
      {/* 한눈에 보기 (v2): 어울림 한 줄 → 장점 2열 → 알아 둘 점 → 상품 페이지 (선·큰 동그라미 없이 가볍게) */}
      {open && brief && note && (
        <div className="assistant-brief v2">
          {note.reason && (
            <p className="brief-fit">
              <span className="brief-fit-label">어울림</span>
              {note.reason}
            </p>
          )}
          {note.pros.length > 0 && (
            <ul className="brief-pros">
              {note.pros.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          )}
          {note.con && (
            <p className="brief-con">
              <span aria-hidden="true">!</span>
              {note.con}
            </p>
          )}
          <Link href={productHref(p.itemId)} className="brief-goto" onClick={onLeave}>
            상품 페이지에서 자세히 보기 <span aria-hidden="true">›</span>
          </Link>
        </div>
      )}
      {/* 카드를 누르면 바로 두 갈래: 상세 페이지로 가거나, 도우미에게 한눈에 정리해 달라고 하거나 */}
      {open && !brief && (
        <div className="assistant-pick-actions inline">
          <button type="button" className="assistant-help" disabled={busy} onClick={onAsk}>
            더 도움이 필요해요
          </button>
          <Link href={productHref(p.itemId)} className="assistant-goto" onClick={onLeave}>
            상세 페이지로 이동
          </Link>
        </div>
      )}
    </div>
  );
}

const ASKED = /^「(.+?)」 이 상품 어때요\? \(([A-Za-z0-9_-]{4,32})\)$/;

/** 상품 카드를 눌러 물은 말이면, 앞 답에서 그 상품(카드 정보·순위·이유)을 찾아 둔다 */
function askedProduct(turns: AssistantTurn[], index: number) {
  const m = ASKED.exec(turns[index].text);
  if (!m) return null;
  const itemId = m[2];
  for (let j = index - 1; j >= 0; j--) {
    const at = turns[j].products?.findIndex((p) => p.itemId === itemId) ?? -1;
    if (at >= 0) {
      const t = turns[j];
      return { product: t.products![at], rank: at + 1, reason: parsePickNote(t.notes?.[itemId])?.reason ?? null };
    }
  }
  return null;
}

/** 내 말풍선 안에 물어본 상품 카드를 작게 넣고, 그 옆에 "이 상품 어때요?" */
/** 말풍선 글: 도우미 답에서 "• " 로 시작하는 줄들은 목록으로 그린다 (아쉬운 점·장점 정리) */
function BubbleText({ text, list }: { text: string; list: boolean }) {
  if (!list || !text.includes("\n• ")) return <p className="assistant-bubble">{text}</p>;
  const blocks: (string | string[])[] = [];
  for (const line of text.split("\n")) {
    if (line.startsWith("• ")) {
      const last = blocks[blocks.length - 1];
      if (Array.isArray(last)) last.push(line.slice(2));
      else blocks.push([line.slice(2)]);
    } else if (line.trim()) blocks.push(line);
  }
  return (
    <div className="assistant-bubble rich">
      {blocks.map((b, i) =>
        Array.isArray(b) ? (
          <ol key={i} className="bubble-points">
            {b.map((x, n) => (
              <li key={x}>
                <span className="bubble-point-no" aria-hidden="true">
                  {n + 1}
                </span>
                <span>{x}</span>
              </li>
            ))}
          </ol>
        ) : (
          // 목록 앞은 요약(굵게), 목록 뒤는 다음 물음(흐리게, 위에 선)
          <p key={i} className={i === 0 ? "bubble-lead" : blocks.slice(0, i).some(Array.isArray) ? "bubble-follow" : undefined}>
            {b}
          </p>
        ),
      )}
    </div>
  );
}

/** 추천한 상품의 상세 페이지에 왔을 때 도우미 말: 작은 상품 카드 + "보러 오셨네요!" */
function VisitBubble({ product, reason, text }: { product: ProductSummary; reason: string | null; text: string }) {
  return (
    <div className="assistant-bubble visit">
      <Link href={productHref(product.itemId)} className="asked-card visit-card">
        <span className="asked-thumb">
          {product.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={product.imageUrl} alt="" />
          ) : null}
        </span>
        <span className="asked-info">
          <span className="asked-name">{product.name}</span>
          {reason && <span className="asked-reason">✓ {reason}</span>}
          {product.priceKrw != null && <span className="asked-price">{won(product.priceKrw)}</span>}
        </span>
      </Link>
      <span className="visit-text">{text}</span>
    </div>
  );
}

function AskedBubble({ asked }: { asked: NonNullable<ReturnType<typeof askedProduct>> }) {
  const { product, rank, reason } = asked;
  return (
    <div className="assistant-bubble asked">
      <span className="asked-card">
        <span className="asked-thumb">
          {product.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={product.imageUrl} alt="" />
          ) : null}
          <span className="asked-rank">{rank}위</span>
        </span>
        <span className="asked-info">
          <span className="asked-name">{product.name}</span>
          {reason && <span className="asked-reason">✓ {reason}</span>}
          {product.priceKrw != null && <span className="asked-price">{won(product.priceKrw)}</span>}
        </span>
      </span>
      <span className="asked-text">이 상품에 대해 더 알려줘</span>
    </div>
  );
}
