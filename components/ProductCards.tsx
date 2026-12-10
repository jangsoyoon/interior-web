"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { priceTierName, productHref, saveToHomeBoard, type Item, type RoomFor, type SetPiece } from "@/lib/room";
import { useSession } from "@/lib/session";

/**
 * 상품 카드. 사진·이름을 누르면 상세 화면(그 상품과 어울리는 조합)으로 간다.
 * room 이 있으면 그 방 기준으로 상세를 연다 (어울리는 조합도 그 방 기준)
 */
export function ItemCard({
  item,
  label,
  highlight,
  room,
  roomFor,
  footer,
}: {
  item: Item;
  label: string;
  highlight?: boolean;
  room?: string;
  roomFor: RoomFor;
  footer?: React.ReactNode;
}) {
  const router = useRouter();
  const { member } = useSession();
  const [saved, setSaved] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const href = productHref(item.itemId, room, roomFor);

  useEffect(() => setSaved(null), [item.itemId]);

  async function save() {
    if (!member) {
      router.push(`/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`);
      return;
    }
    setBusy(true);
    try {
      setSaved(`${await saveToHomeBoard(item.itemId, room)} 보드에 담았어요`);
    } catch (e) {
      setSaved(e instanceof Error ? e.message : "담지 못했어요");
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className={highlight ? "card highlight" : "card"}>
      <Link href={href} className="card-image">
        {item.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={item.imageUrl} alt={item.name} loading="lazy" />
        ) : (
          <span className="muted small-text">사진 없음</span>
        )}
      </Link>
      <div className="card-body">
        <p className="eyebrow">{label}</p>
        <h3 className="card-name" title={item.name}>
          <Link href={href}>{item.name}</Link>
        </h3>
        <div className="card-meta">
          {item.priceTier && <span className="tag">{priceTierName[item.priceTier]}</span>}
          {item.hiddenGem && <span className="tag mint">숨은 명품</span>}
          {item.ratingCount > 0 && <span className="muted small-text">평가 {item.ratingCount.toLocaleString()}개</span>}
        </div>
        {item.reasons.length > 0 && <p className="card-reason">{item.reasons.slice(0, 2).join(" · ")}</p>}
        <div className="card-actions">
          <button className="button small" disabled={busy} onClick={() => void save()}>
            {busy ? "담는 중…" : "담기"}
          </button>
          {footer}
        </div>
        {saved && <p className="notice small-text">{saved}</p>}
      </div>
    </article>
  );
}

/** 품목 하나: 추천 1개 + 다른 후보로 바꿔 보기 */
export function PieceCard({
  piece,
  label,
  room,
  roomFor,
}: {
  piece: SetPiece;
  label: string;
  room?: string;
  roomFor: RoomFor;
}) {
  const options = [piece.pick, ...piece.alternatives];
  const [index, setIndex] = useState(0);
  const item = options[index];
  return (
    <ItemCard
      item={item}
      label={label}
      room={room}
      roomFor={roomFor}
      footer={
        options.length > 1 && (
          <button className="link-plain small-text" onClick={() => setIndex((i) => (i + 1) % options.length)}>
            다른 후보 보기 ({index + 1}/{options.length})
          </button>
        )
      }
    />
  );
}
