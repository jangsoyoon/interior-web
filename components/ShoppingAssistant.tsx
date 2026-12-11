"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ApiError } from "@/lib/api";
import { askAssistant, loadTurns, saveTurns, TOOL_LABEL, type AssistantTurn } from "@/lib/assistant";
import { categoryName, productHref, won } from "@/lib/room";
import { CartIconButton } from "./ShopCard";

const SUGGESTIONS = [
  "원목 침실에 어울리는 협탁 찾아줘",
  "10만원 이하 러그 추천해줘",
  "요즘 사람들이 많이 담는 상품은?",
  "화이트 톤 식탁이랑 어울리는 의자",
];

/**
 * 쇼핑 도우미: 화면 오른쪽 아래 버튼 → 대화 창. 말로 원하는 걸 설명하면 서비스의 검색·어울리는 조합·인기 순위를
 * 직접 찾아보고 상품 카드로 골라 준다 (서버의 Claude 도구 사용 에이전트). 대화는 이 탭에서만 기억한다
 */
export function ShoppingAssistant() {
  const [open, setOpen] = useState(false);
  const [turns, setTurns] = useState<AssistantTurn[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const list = useRef<HTMLDivElement>(null);

  useEffect(() => setTurns(loadTurns()), []);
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
      const answer = await askAssistant(next);
      const done: AssistantTurn[] = [...next, { role: "assistant", text: answer.text, products: answer.products, usedTools: answer.usedTools }];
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
    setError(null);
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
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H10l-4.5 4v-4h-0A2.5 2.5 0 0 1 4 13.5z" />
              <path d="M9 9.5h.01M12 9.5h.01M15 9.5h.01" />
            </svg>
            <span>쇼핑 도우미</span>
          </>
        )}
      </button>

      {open && (
        <section className="assistant-panel" role="dialog" aria-label="쇼핑 도우미">
          <header className="assistant-head">
            <div>
              <strong>쇼핑 도우미</strong>
              <span className="muted small-text">원하는 가구를 말로 설명해 보세요</span>
            </div>
            {turns.length > 0 && (
              <button type="button" className="link-button" onClick={reset}>
                새 대화
              </button>
            )}
          </header>

          <div className="assistant-list" ref={list}>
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
                <p className="assistant-bubble">{t.text}</p>
                {!!t.products?.length && (
                  <div className="assistant-products">
                    {t.products.map((p) => (
                      <div key={p.itemId} className="assistant-product">
                        <Link href={productHref(p.itemId)} className="assistant-product-image" onClick={() => setOpen(false)}>
                          {p.imageUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={p.imageUrl} alt={p.name} loading="lazy" />
                          ) : null}
                        </Link>
                        <div className="assistant-product-body">
                          <span className="shop-card-eyebrow">{categoryName(p.category)}</span>
                          <Link href={productHref(p.itemId)} className="assistant-product-name" onClick={() => setOpen(false)}>
                            {p.name}
                          </Link>
                          {p.priceKrw ? <strong className="assistant-product-price">{won(p.priceKrw)}</strong> : null}
                        </div>
                        <CartIconButton itemId={p.itemId} />
                      </div>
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
