"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ApiError } from "@/lib/api";
import {
  askAboutProduct,
  askAssistant,
  deleteConversation,
  listConversations,
  loadConversationId,
  loadTurns,
  openConversation,
  saveConversationId,
  saveTurns,
  TOOL_LABEL,
  type AssistantTurn,
  type ConversationSummary,
} from "@/lib/assistant";
import { useSession } from "@/lib/session";
import { categoryName, productHref, won } from "@/lib/room";
import { CartIconButton } from "./ShopCard";
import { Logo } from "./Logo";

/** 도우미가 선택지를 주지 않았을 때 이어서 물을 거리 (새 대화 없이 계속 이어 간다) */
const NEXT_TOPICS = ["침대·침구 보기", "소파·거실 가구", "식탁·의자", "러그·커튼"];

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
export function ShoppingAssistant() {
  const [open, setOpen] = useState(false);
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

  async function remove(id: string) {
    await deleteConversation(id).catch(() => undefined);
    setHistory((h) => h?.filter((c) => c.conversationId !== id) ?? null);
    if (id === conversationId) reset();
  }
  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight, behavior: "smooth" });
  }, [turns, busy, open]);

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
      const done: AssistantTurn[] = [...next, { role: "assistant", text: answer.text, products: answer.products, usedTools: answer.usedTools, choices: answer.choices, notes: answer.notes }];
      setTurns(done);
      saveTurns(done);
    } catch (e) {
      setError(
        e instanceof ApiError && e.status === 503
          ? "쇼핑 도우미가 아직 켜져 있지 않아요 (서버에 API 키가 필요해요)"
          : e instanceof Error
            ? e.message
            : "도우미가 답하지 못했어요",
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

  return (
    <>
      <button
        type="button"
        className={open ? "assistant-fab open" : "assistant-fab"}
        aria-expanded={open}
        aria-label={open ? "쇼핑 도우미 닫기" : "쇼핑 도우미 열기"}
        onClick={() => setOpen(!open)}
      >
        {open ? (
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        ) : (
          <>
            <span className="assistant-fab-logo">
              <Logo size={22} wordmark={false} />
            </span>
            <span>룸메이트 도우미</span>
          </>
        )}
      </button>

      {open && (
        <section className="assistant-panel" role="dialog" aria-label="쇼핑 도우미">
          <header className="assistant-head">
            <span className="assistant-head-logo">
              <Logo size={26} wordmark={false} />
            </span>
            <div className="assistant-head-text">
              <strong>룸메이트 도우미</strong>
              <span className="muted small-text">원하는 가구를 말로 설명해 보세요</span>
            </div>
            <div className="assistant-head-actions">
              {member && (
                <button type="button" className="link-button" onClick={() => (showHistory ? setShowHistory(false) : void openHistory())}>
                  {showHistory ? "대화로" : "이전 대화"}
                </button>
              )}
              {turns.length > 0 && !showHistory && (
                <button type="button" className="link-button" onClick={reset}>
                  새 대화
                </button>
              )}
            </div>
          </header>

          {showHistory && (
            <div className="assistant-history">
              {!history && <p className="muted small-text">불러오는 중…</p>}
              {history && history.length === 0 && <p className="muted small-text">아직 저장된 대화가 없어요.</p>}
              {history?.map((c) => {
                const d = new Date(c.updatedAt);
                return (
                  <div key={c.conversationId} className={c.conversationId === conversationId ? "assistant-history-row on" : "assistant-history-row"}>
                    <button type="button" className="assistant-history-open" onClick={() => void resume(c.conversationId)}>
                      <span className="assistant-history-title">{c.title}</span>
                      <span className="muted small-text">{`${d.getMonth() + 1}.${d.getDate()} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`}</span>
                    </button>
                    <button type="button" className="assistant-history-delete" aria-label="대화 지우기" onClick={() => void remove(c.conversationId)}>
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
                  안녕하세요! 룸메이트 쇼핑 도우미예요.
                  <br />
                  스타일·색·가격·어울리는 가구를 말해 주시면 직접 찾아서 골라 드릴게요.
                </p>
                <div className="assistant-suggest">
                  {SUGGESTIONS.map((s) => (
                    <button key={s} type="button" onClick={() => void send(s)}>
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {turns.map((t, i) => (
              <div key={i} className={`assistant-turn ${t.role}`}>
                {t.role === "assistant" && !!t.usedTools?.length && (
                  <span className="assistant-tools">
                    {t.usedTools.map((x) => TOOL_LABEL[x] ?? x).join(" · ")} 확인
                  </span>
                )}
                {/* 상품을 눌러 물은 말의 끝 (상품ID) 는 서버용이라 화면에서는 감춘다 */}
                <p className="assistant-bubble">{t.role === "user" ? t.text.replace(/\s\([A-Za-z0-9_-]{4,32}\)$/, "") : t.text}</p>
                {!!t.products?.length && (
                  <div className="assistant-products">
                    {t.products.map((p) => (
                      <div key={p.itemId} className="assistant-product">
                        {/* 상품을 누르면 도우미가 장점·내 방과 어울리는지를 먼저 말해 준다. 상세 화면은 "자세히" 로 */}
                        <button
                          type="button"
                          className="assistant-product-image"
                          disabled={busy}
                          title="이 상품에 대해 물어보기"
                          onClick={() => void send(askAboutProduct(p.name, p.itemId))}
                        >
                          {p.imageUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={p.imageUrl} alt={p.name} loading="lazy" />
                          ) : null}
                        </button>
                        <div className="assistant-product-body">
                          <span className="shop-card-eyebrow">{categoryName(p.category)}</span>
                          <button
                            type="button"
                            className="assistant-product-name"
                            disabled={busy}
                            onClick={() => void send(askAboutProduct(p.name, p.itemId))}
                          >
                            {p.name}
                          </button>
                          {t.notes?.[p.itemId] && <span className="assistant-product-note">{t.notes[p.itemId]}</span>}
                          <span className="assistant-product-meta">
                            {p.priceKrw ? <strong className="assistant-product-price">{won(p.priceKrw)}</strong> : null}
                            <Link href={productHref(p.itemId)} className="assistant-product-link" onClick={() => setOpen(false)}>
                              자세히 ›
                            </Link>
                          </span>
                        </div>
                        <CartIconButton itemId={p.itemId} />
                      </div>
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
