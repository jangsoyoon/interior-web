"use client";

import { useState } from "react";
import type { Item, RoomFor, SetPiece } from "@/lib/room";
import { ShopCard } from "./ShopCard";

/** 추천 상품 카드 (어울리는 조합·세트). 쇼핑 카드와 같은 모양에 추천 이유를 붙인다 */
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
  return <ShopCard product={item} label={label} highlight={highlight} room={room} roomFor={roomFor} footer={footer} />;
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
            다른 후보 ({index + 1}/{options.length})
          </button>
        )
      }
    />
  );
}
