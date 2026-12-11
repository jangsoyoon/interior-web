"use client";

import { useState } from "react";
import { won, type Item, type RoomFor, type SetPiece } from "@/lib/room";
import Link from "next/link";
import { addToCart } from "@/lib/shopping";
import { ShopCard, ShopGrid, useRequireLogin } from "./ShopCard";
import { Busy } from "./Loading";
import { QuickView } from "./QuickView";

/** 추천 상품 카드 (어울리는 조합·세트). 쇼핑 카드와 같은 모양에 추천 이유를 붙인다 */
export function ItemCard({
  item,
  label,
  highlight,
  room,
  roomFor,
  footer,
  onQuickView,
}: {
  item: Item;
  label: string;
  highlight?: boolean;
  room?: string;
  roomFor: RoomFor;
  footer?: React.ReactNode;
  onQuickView?: () => void;
}) {
  return (
    <ShopCard product={item} label={label} highlight={highlight} room={room} roomFor={roomFor} footer={footer} onQuickView={onQuickView} />
  );
}

interface ComboSet {
  key: string;
  title: string;
  sub: string;
  items: { item: Item; category: string }[];
}

const priceOf = (i: Item) => i.priceKrw ?? null;

/**
 * 같은 후보들로 성격이 다른 세트를 만든다 (품목마다 하나씩). 같은 구성이 되면 뒤의 세트는 뺀다.
 *  - 베스트 매치: 품목마다 가장 잘 어울리는 상품 (처음 보이는 세트)
 *  - 프리미엄: 가장 비싼 상품
 *  - 인기: 리뷰가 가장 많은 상품
 *  - 가성비: 가장 싼 상품
 */
function buildSets(pieces: SetPiece[]): ComboSet[] {
  const pickBy = (choose: (options: Item[]) => Item) =>
    pieces.map((p) => ({ item: choose([p.pick, ...p.alternatives]), category: p.category }));
  const byPrice = (dir: 1 | -1) => (options: Item[]) =>
    [...options].sort((a, b) => {
      const pa = priceOf(a), pb = priceOf(b);
      if (pa == null) return 1;
      if (pb == null) return -1;
      return (pa - pb) * dir;
    })[0];
  const candidates: Omit<ComboSet, "sub">[] = [
    // 처음 고른 추천(베스트 매치) 다음은 가격이 높은 순: 프리미엄 → 인기 → 가성비
    { key: "best", title: "베스트 매치", items: pickBy((o) => o[0]) },
    { key: "premium", title: "프리미엄 세트", items: pickBy(byPrice(-1)) },
    { key: "popular", title: "인기 세트", items: pickBy((o) => [...o].sort((a, b) => b.ratingCount - a.ratingCount)[0]) },
    { key: "value", title: "가성비 세트", items: pickBy(byPrice(1)) },
  ];
  const seen = new Set<string>();
  const sets: ComboSet[] = [];
  for (const c of candidates) {
    const sig = c.items.map((x) => x.item.itemId).join(",");
    if (seen.has(sig)) continue;
    seen.add(sig);
    const total = c.items.reduce((n, x) => n + (priceOf(x.item) ?? 0), 0);
    sets.push({ ...c, sub: `${c.items.length}개 품목${total ? ` · 총 ${won(total)}` : ""}` });
  }
  return sets;
}

/** 세트 보드 한 장: 사진 네 장 콜라주 + 이름 + 품목 수·합계 */
function SetBoard({ set, on, onPick }: { set: ComboSet; on: boolean; onPick: () => void }) {
  const photos = set.items.map((x) => x.item.imageUrl).filter((u): u is string => !!u).slice(0, 4);
  return (
    <button type="button" className={on ? "set-board on" : "set-board"} aria-pressed={on} onClick={onPick}>
      <span className={`set-board-photos n${photos.length}`}>
        {photos.map((u, i) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={i} src={u} alt="" loading="lazy" />
        ))}
      </span>
      <span className="set-board-title">{set.title}</span>
      <span className="set-board-sub">{set.sub}</span>
    </button>
  );
}

/**
 * 어울리는 조합: 위에 세트 보드(베스트 매치 · 프리미엄 · 인기 · 가성비), 그 아래 담기 줄, 세트의 상품(품목마다 하나).
 * 상품마다 체크가 있어 필요한 것만 골라 담을 수 있다 (처음엔 모두 체크).
 * 품목별 칩은 세트와 같은 품목을 한 번 더 나열하는 셈이라 두지 않는다 (같은 품목의 다른 상품은 다른 세트에서 보인다)
 */
export function ComboPieces({
  pieces,
  labelOf,
  room,
  roomFor,
}: {
  pieces: SetPiece[];
  labelOf: (category: string) => string;
  room?: string;
  roomFor: RoomFor;
}) {
  const sets = buildSets(pieces);
  const [key, setKey] = useState("best");
  const active = sets.find((s) => s.key === key) ?? sets[0];
  // 세트를 바꾸면 다시 모두 체크
  const [unchecked, setUnchecked] = useState<Set<string>>(new Set());
  // 세트 카드를 누르면 상세로 넘어가지 않고 간략히 보기 (보고 닫거나 그 하나만 담기)
  const [quick, setQuick] = useState<string | null>(null);
  if (!active) return null;
  const chosen = active.items.filter((x) => !unchecked.has(x.item.itemId));
  const toggle = (id: string) =>
    setUnchecked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  return (
    <>
      {sets.length > 1 && (
        <div className="set-boards">
          {sets.map((s) => (
            <SetBoard
              key={s.key}
              set={s}
              on={active.key === s.key}
              onPick={() => {
                setKey(s.key);
                setUnchecked(new Set());
              }}
            />
          ))}
        </div>
      )}
      {/* 고른 세트 이름·합계·담기를 상품 목록 위에 (목록이 길어 아래에 두면 안 보인다) */}
      <AddSetToCart
        key={`${active.key}-${chosen.length}`}
        title={active.title}
        all={active.items.length}
        chosen={chosen.map((x) => x.item)}
        allChecked={chosen.length === active.items.length}
        onToggleAll={() =>
          setUnchecked(chosen.length === active.items.length ? new Set(active.items.map((x) => x.item.itemId)) : new Set())
        }
      />
      <ShopGrid>
        {active.items.map(({ item, category }) => {
          const on = !unchecked.has(item.itemId);
          return (
            <div key={`${category}-${item.itemId}`} className={on ? "set-item" : "set-item off"}>
              <label className="set-item-check" title={on ? "담기에서 빼기" : "담기에 넣기"}>
                <input type="checkbox" checked={on} onChange={() => toggle(item.itemId)} aria-label={`${item.name} 담기 선택`} />
              </label>
              <ItemCard item={item} label={labelOf(category)} room={room} roomFor={roomFor} onQuickView={() => setQuick(item.itemId)} />
            </div>
          );
        })}
      </ShopGrid>
      {quick && <QuickView itemId={quick} room={room} roomFor={roomFor} onClose={() => setQuick(null)} />}
    </>
  );
}

/** 세트 담기 줄: 전체 선택 · 고른 개수·합계 · 담기 (이미 담긴 상품은 수량이 늘어난다) */
function AddSetToCart({
  title,
  all,
  chosen,
  allChecked,
  onToggleAll,
}: {
  title: string;
  all: number;
  chosen: Item[];
  allChecked: boolean;
  onToggleAll: () => void;
}) {
  const requireLogin = useRequireLogin();
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle");
  const total = chosen.reduce((n, i) => n + (priceOf(i) ?? 0), 0);

  async function add() {
    if (!requireLogin() || chosen.length === 0) return;
    setState("busy");
    try {
      for (const item of chosen) await addToCart(item.itemId);
      setState("done");
    } catch {
      setState("error");
    }
  }

  return (
    <div className="set-cart">
      <label className="check set-cart-all">
        <input type="checkbox" checked={allChecked} onChange={onToggleAll} />
        <span className="set-cart-text">
          <strong>{title}</strong>
          <span className="muted small-text">
            {chosen.length}/{all}개 선택{total ? ` · 총 ${won(total)}` : ""}
          </span>
        </span>
      </label>
      {state === "done" ? (
        <Link href="/cart" className="button outline">
          담았어요 · 장바구니 보기 →
        </Link>
      ) : (
        <button type="button" className="button" disabled={state === "busy" || chosen.length === 0} onClick={() => void add()}>
          {state === "busy"
            ? <Busy label="담는 중" />
            : state === "error"
              ? "다시 담기"
              : allChecked
                ? "이 세트 전체 담기"
                : `선택한 ${chosen.length}개 담기`}
        </button>
      )}
    </div>
  );
}
