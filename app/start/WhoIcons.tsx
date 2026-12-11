import { useId, type ReactNode } from "react";
import type { RoomFor } from "@/lib/room";

/**
 * 사진으로 시작하기의 그림들. 첫 화면 품목 아이콘(CategoryIcons)과 같은 결:
 * 선 없이 부드러운 그라데이션 면 + 흰 하이라이트 + 바닥 그림자, 같은 색 묶음(그레이 소파 · 원목 · 하늘색 이불 · 주황 의자 · 초록 화분)
 */
function useArt() {
  const uid = useId().replace(/:/g, "");
  const g = (n: string) => `${uid}-${n}`;
  const url = (n: string) => `url(#${g(n)})`;
  const Grad = ({ id, from, to }: { id: string; from: string; to: string }) => (
    <linearGradient id={g(id)} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor={from} />
      <stop offset="1" stopColor={to} />
    </linearGradient>
  );
  return { url, Grad };
}

/** 모든 그림에서 같은 색 (첫 화면 품목 아이콘과 같은 값) */
const C = {
  sofaTop: ["#d3d6db", "#aeb2b9"],
  sofaSeat: ["#c3c7cd", "#9fa3aa"],
  wood: ["#f2d5ad", "#d4a873"],
  woodDark: "#c49465",
  blanket: ["#c4ddf6", "#8dbbe8"],
  blanketDeep: ["#a9cdf2", "#6fa4dc"],
  orange: ["#f9c08a", "#e8915a"],
  pot: ["#f1a98a", "#d3765a"],
  leaf: "#8cc084",
  leafDeep: "#6fa86a",
  white: ["#ffffff", "#ece4d8"],
  pink: ["#f8d3cf", "#eaa59c"],
  yellow: ["#fbe3a4", "#f0c565"],
  shadow: "rgba(42,27,25,0.12)",
} as const;

const Shadow = ({ cx = 48, rx = 34 }: { cx?: number; rx?: number }) => <ellipse cx={cx} cy="66" rx={rx} ry="3.4" fill={C.shadow} />;

function Plant({ x, s = 1 }: { x: number; s?: number }) {
  const { url, Grad } = useArt();
  return (
    <g transform={`translate(${x} ${66 - 26 * s}) scale(${s})`}>
      <defs>
        <Grad id="pot" from={C.pot[0]} to={C.pot[1]} />
      </defs>
      <path d="M9 4c-6-2-8-9-6-13 4 2 7 7 6 13z" fill={C.leafDeep} />
      <path d="M9 4c1-7 5-11 9-12 1 5-3 10-9 12z" fill={C.leaf} />
      <path d="M9 4c-2-6 0-12 2-15 3 4 2 10-2 15z" fill={C.leaf} />
      <path d="M2 6h14l-2 20H4z" fill={url("pot")} />
      <rect x="1" y="4" width="16" height="4" rx="1.5" fill={C.pot[1]} />
    </g>
  );
}

/** 3단계 "누가 쓰나요" 카드 그림 */
export function WhoIcon({ kind }: { kind: RoomFor }) {
  const { url, Grad } = useArt();
  const art: Record<RoomFor, ReactNode> = {
    adult: (
      <>
        <defs>
          <Grad id="wood" from={C.wood[0]} to={C.wood[1]} />
          <Grad id="bl" from={C.blanket[0]} to={C.blanket[1]} />
          <Grad id="wh" from={C.white[0]} to={C.white[1]} />
        </defs>
        <Shadow cx={44} rx={38} />
        {/* 더블 침대 */}
        <rect x="10" y="22" width="52" height="26" rx="6" fill={url("wood")} />
        <rect x="14" y="30" width="20" height="9" rx="4" fill={url("wh")} />
        <rect x="38" y="30" width="20" height="9" rx="4" fill={url("wh")} />
        <rect x="8" y="40" width="56" height="18" rx="6" fill={url("bl")} />
        <rect x="12" y="43" width="30" height="3" rx="1.5" fill="#fff" opacity=".45" />
        <rect x="12" y="57" width="3" height="8" rx="1" fill={C.woodDark} />
        <rect x="57" y="57" width="3" height="8" rx="1" fill={C.woodDark} />
        {/* 협탁 + 스탠드 */}
        <rect x="68" y="44" width="20" height="16" rx="3" fill={url("wood")} />
        <rect x="70" y="59" width="2.5" height="6" rx="1" fill={C.woodDark} />
        <rect x="83.5" y="59" width="2.5" height="6" rx="1" fill={C.woodDark} />
        <rect x="77" y="32" width="2" height="12" fill="#b8865a" />
        <path d="M72 32h12l-3-9h-6z" fill="#fbe7c6" />
      </>
    ),
    kids: (
      <>
        <defs>
          <Grad id="wood" from={C.wood[0]} to={C.wood[1]} />
          <Grad id="yl" from={C.yellow[0]} to={C.yellow[1]} />
          <Grad id="wh" from={C.white[0]} to={C.white[1]} />
          <Grad id="or" from={C.orange[0]} to={C.orange[1]} />
        </defs>
        <Shadow cx={46} rx={38} />
        {/* 싱글 침대 (노란 이불) */}
        <rect x="8" y="26" width="8" height="34" rx="3" fill={url("wood")} />
        <rect x="12" y="36" width="14" height="8" rx="4" fill={url("wh")} />
        <rect x="10" y="42" width="40" height="16" rx="5" fill={url("yl")} />
        <path d="M34 46l1.4 2.8 3 .4-2.2 2.1.5 3-2.7-1.4-2.7 1.4.5-3-2.2-2.1 3-.4z" fill="#fff" opacity=".7" />
        <rect x="12" y="57" width="3" height="8" rx="1" fill={C.woodDark} />
        <rect x="45" y="57" width="3" height="8" rx="1" fill={C.woodDark} />
        {/* 작은 책상 + 의자 */}
        <rect x="58" y="40" width="30" height="4" rx="2" fill={url("wood")} />
        <rect x="61" y="44" width="2.5" height="21" rx="1" fill={C.woodDark} />
        <rect x="82.5" y="44" width="2.5" height="21" rx="1" fill={C.woodDark} />
        <rect x="64" y="31" width="7" height="9" rx="1.5" fill="#8fb3d9" />
        <rect x="72" y="33" width="5" height="7" rx="1.5" fill="#f0a77a" />
        <path d="M80 14l1.8 3.6 4 .6-2.9 2.8.7 4-3.6-1.9-3.6 1.9.7-4-2.9-2.8 4-.6z" fill={url("or")} />
      </>
    ),
    baby: (
      <>
        <defs>
          <Grad id="pk" from={C.pink[0]} to={C.pink[1]} />
          <Grad id="wh" from={C.white[0]} to={C.white[1]} />
        </defs>
        <Shadow cx={48} rx={32} />
        {/* 모빌 */}
        <path d="M48 4v9M36 13h24" stroke="#c9b9a6" strokeWidth="2" strokeLinecap="round" />
        <path d="M38 13v4M48 13v6M58 13v4" stroke="#c9b9a6" strokeWidth="1.4" />
        <circle cx="38" cy="19" r="3" fill="#f0c565" />
        <path d="M48 19l1.4 2.8 3 .4-2.2 2.1.5 3-2.7-1.4-2.7 1.4.5-3-2.2-2.1 3-.4z" fill="#8dbbe8" />
        <circle cx="58" cy="19" r="3" fill="#eaa59c" />
        {/* 아기 침대 (난간) */}
        <rect x="20" y="32" width="56" height="26" rx="5" fill={url("wh")} />
        {[28, 36, 44, 52, 60, 68].map((x) => (
          <rect key={x} x={x - 1.3} y="34" width="2.6" height="16" rx="1.3" fill="#e2d6c6" />
        ))}
        <rect x="20" y="48" width="56" height="10" rx="4" fill={url("pk")} />
        <rect x="24" y="50" width="22" height="2.4" rx="1.2" fill="#fff" opacity=".5" />
        <rect x="23" y="57" width="3" height="8" rx="1" fill="#d9c8b4" />
        <rect x="70" y="57" width="3" height="8" rx="1" fill="#d9c8b4" />
      </>
    ),
  };
  return (
    <svg viewBox="0 0 96 72" className="who-icon art" aria-hidden="true">
      {art[kind]}
    </svg>
  );
}

export const WHO_TEXT: Record<RoomFor, string> = {
  adult: "침실·서재 등 어른이 쓰는 방",
  kids: "공부하고 노는 초등학생 방",
  baby: "아기 침대·수납 위주의 방",
};

/** 3단계 "어떤 공간인가요?" 카드 그림 */
export type SpaceKey = "living" | "bedroom" | "dining" | "workspace" | "other";

export const SPACE_NAME: Record<SpaceKey, string> = {
  living: "거실",
  bedroom: "침실",
  dining: "다이닝·주방",
  workspace: "서재·작업실",
  other: "그 밖의 공간",
};

export function SpaceIcon({ kind }: { kind: SpaceKey }) {
  const { url, Grad } = useArt();
  const art: Record<SpaceKey, ReactNode> = {
    living: (
      <>
        <defs>
          <Grad id="top" from={C.sofaTop[0]} to={C.sofaTop[1]} />
          <Grad id="seat" from={C.sofaSeat[0]} to={C.sofaSeat[1]} />
          <Grad id="or" from={C.orange[0]} to={C.orange[1]} />
        </defs>
        <Shadow cx={40} rx={34} />
        <rect x="14" y="56" width="3" height="9" rx="1" fill="#d9b88f" />
        <rect x="61" y="56" width="3" height="9" rx="1" fill="#d9b88f" />
        <rect x="12" y="26" width="54" height="22" rx="7" fill={url("top")} />
        <rect x="10" y="42" width="58" height="15" rx="6" fill={url("seat")} />
        <rect x="6" y="36" width="11" height="21" rx="5" fill={url("top")} />
        <rect x="61" y="36" width="11" height="21" rx="5" fill={url("top")} />
        <rect x="44" y="31" width="14" height="11" rx="4" fill={url("or")} />
        <rect x="20" y="44" width="34" height="3" rx="1.5" fill="#fff" opacity=".35" />
        <Plant x={76} s={1} />
      </>
    ),
    bedroom: (
      <>
        <defs>
          <Grad id="wood" from={C.wood[0]} to={C.wood[1]} />
          <Grad id="bl" from={C.blanket[0]} to={C.blanket[1]} />
          <Grad id="wh" from={C.white[0]} to={C.white[1]} />
        </defs>
        <Shadow cx={46} rx={38} />
        <rect x="14" y="20" width="60" height="28" rx="6" fill={url("wood")} />
        <rect x="18" y="29" width="24" height="10" rx="4.5" fill={url("wh")} />
        <rect x="46" y="29" width="24" height="10" rx="4.5" fill={url("wh")} />
        <rect x="11" y="40" width="66" height="18" rx="6" fill={url("bl")} />
        <rect x="15" y="43" width="36" height="3" rx="1.5" fill="#fff" opacity=".45" />
        <rect x="15" y="57" width="3" height="8" rx="1" fill={C.woodDark} />
        <rect x="70" y="57" width="3" height="8" rx="1" fill={C.woodDark} />
        <path d="M84 10a7 7 0 1 0 6 10 6 6 0 0 1-6-10z" fill="#f0c565" />
      </>
    ),
    dining: (
      <>
        <defs>
          <Grad id="wood" from={C.wood[0]} to={C.wood[1]} />
          <Grad id="or" from={C.orange[0]} to={C.orange[1]} />
          <Grad id="wh" from={C.white[0]} to={C.white[1]} />
        </defs>
        <Shadow cx={48} rx={40} />
        {/* 펜던트 조명 */}
        <rect x="47" y="0" width="2" height="10" fill="#c9b9a6" />
        <path d="M38 18h20a10 8 0 0 0-20 0z" fill="#f0c565" />
        {/* 의자 둘 (뒤) */}
        <rect x="12" y="26" width="14" height="18" rx="5" fill={url("or")} />
        <rect x="70" y="26" width="14" height="18" rx="5" fill={url("or")} />
        <rect x="14" y="44" width="2.5" height="21" rx="1" fill="#c9865a" />
        <rect x="79.5" y="44" width="2.5" height="21" rx="1" fill="#c9865a" />
        {/* 식탁 */}
        <rect x="26" y="40" width="3" height="25" rx="1.2" fill={C.woodDark} />
        <rect x="67" y="40" width="3" height="25" rx="1.2" fill={C.woodDark} />
        <ellipse cx="48" cy="39" rx="28" ry="6" fill="#c9965f" />
        <ellipse cx="48" cy="37.5" rx="28" ry="6" fill={url("wood")} />
        <ellipse cx="40" cy="35" rx="6" ry="1.8" fill={url("wh")} stroke="#e5dccf" strokeWidth=".8" />
        <ellipse cx="56" cy="35" rx="6" ry="1.8" fill={url("wh")} stroke="#e5dccf" strokeWidth=".8" />
      </>
    ),
    workspace: (
      <>
        <defs>
          <Grad id="wood" from={C.wood[0]} to={C.wood[1]} />
          <Grad id="mon" from="#8f97a3" to="#5f6773" />
          <Grad id="or" from={C.orange[0]} to={C.orange[1]} />
        </defs>
        <Shadow cx={46} rx={40} />
        <rect x="10" y="38" width="3" height="27" rx="1.2" fill={C.woodDark} />
        <rect x="59" y="38" width="3" height="27" rx="1.2" fill={C.woodDark} />
        <rect x="6" y="34" width="60" height="5" rx="2.5" fill={url("wood")} />
        <rect x="18" y="14" width="30" height="20" rx="3" fill={url("mon")} />
        <rect x="20" y="16" width="26" height="15" rx="2" fill="#bcd6f0" />
        <rect x="20" y="16" width="26" height="5" rx="2" fill="#fff" opacity=".35" />
        <rect x="52" y="26" width="2" height="8" fill="#b8865a" />
        <path d="M48 26h10l-2-7h-6z" fill="#fbe7c6" />
        {/* 의자 */}
        <rect x="72" y="26" width="16" height="20" rx="6" fill={url("or")} />
        <rect x="70" y="44" width="20" height="7" rx="3.5" fill={C.orange[1]} />
        <rect x="79" y="51" width="2.5" height="11" fill="#9aa0a8" />
        <rect x="73" y="62" width="14" height="3" rx="1.5" fill="#9aa0a8" />
      </>
    ),
    other: (
      <>
        <defs>
          <Grad id="wood" from={C.wood[0]} to={C.wood[1]} />
          <Grad id="sh" from="#faf5ec" to="#e3d8c6" />
        </defs>
        <Shadow cx={48} rx={36} />
        {/* 문 */}
        <rect x="18" y="8" width="30" height="57" rx="3" fill={url("wood")} />
        <rect x="22" y="13" width="22" height="20" rx="2" fill="#fff" opacity=".22" />
        <rect x="22" y="38" width="22" height="22" rx="2" fill="#fff" opacity=".22" />
        <circle cx="42" cy="38" r="2" fill="#9a6b42" />
        {/* 작은 선반 + 화분 */}
        <rect x="56" y="34" width="26" height="31" rx="3" fill={url("sh")} />
        <rect x="59" y="38" width="20" height="10" rx="1.5" fill="#efe6d7" />
        <rect x="61" y="40" width="4" height="8" rx="1" fill="#8fb3d9" />
        <rect x="66" y="41" width="4" height="7" rx="1" fill="#f0a77a" />
        <rect x="59" y="51" width="20" height="10" rx="1.5" fill="#efe6d7" />
        <Plant x={62} s={0.7} />
      </>
    ),
  };
  return (
    <svg viewBox="0 0 96 72" className="who-icon art space-icon" aria-hidden="true">
      {art[kind]}
    </svg>
  );
}

/** 사진 올리는 칸의 빈 그림 (같은 결): 내 공간(창문·조명·소파·화분) / 원하는 스타일(사진 카드 두 장 + 하트) */
export function DropArt({ kind }: { kind: "room" | "mood" }) {
  const { url, Grad } = useArt();
  if (kind === "mood") {
    return (
      <svg viewBox="0 0 180 130" className="drop-art art" aria-hidden="true">
        <defs>
          <Grad id="p1" from="#e9eef3" to="#cfdbe6" />
          <Grad id="p2" from="#f8e1d1" to="#efc3a5" />
          <Grad id="pk" from="#f6b8ad" to="#e2786a" />
        </defs>
        <ellipse cx="90" cy="120" rx="58" ry="4" fill={C.shadow} />
        <g transform="rotate(-8 64 66)">
          <rect x="34" y="26" width="58" height="72" rx="7" fill="#fff" />
          <rect x="40" y="32" width="46" height="44" rx="4" fill={url("p1")} />
          <rect x="46" y="56" width="22" height="12" rx="4" fill="#b8bfc8" />
          <rect x="70" y="50" width="8" height="18" rx="2" fill="#d4a873" />
          <rect x="44" y="82" width="28" height="4" rx="2" fill="#efe6d7" />
        </g>
        <g transform="rotate(7 116 60)">
          <rect x="88" y="20" width="58" height="72" rx="7" fill="#fff" />
          <rect x="94" y="26" width="46" height="44" rx="4" fill={url("p2")} />
          <circle cx="106" cy="38" r="5" fill="#fff" opacity=".7" />
          <path d="M96 66l13-12 9 7 10-8 12 13z" fill="#d6a66e" />
          <rect x="98" y="76" width="28" height="4" rx="2" fill="#efe6d7" />
        </g>
        <path d="M90 116s-11-6.6-13.6-13.2C74.6 98.1 77.6 92.8 82.7 92.8c3.2 0 5.6 1.7 7.3 4.1 1.7-2.4 4.1-4.1 7.3-4.1 5.1 0 8.1 5.3 6.3 10C100.9 109.4 90 116 90 116z" fill={url("pk")} />
        <path d="M152 14l2.2 4.4 4.8.7-3.5 3.4.8 4.8-4.3-2.3-4.3 2.3.8-4.8-3.5-3.4 4.8-.7z" fill="#f0c565" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 180 130" className="drop-art art" aria-hidden="true">
      <defs>
        <Grad id="win" from="#e6f0f8" to="#c8dced" />
        <Grad id="top" from={C.sofaTop[0]} to={C.sofaTop[1]} />
        <Grad id="seat" from={C.sofaSeat[0]} to={C.sofaSeat[1]} />
        <Grad id="or" from={C.orange[0]} to={C.orange[1]} />
        <Grad id="wh" from={C.white[0]} to={C.white[1]} />
      </defs>
      <ellipse cx="90" cy="122" rx="74" ry="4" fill={C.shadow} />
      {/* 창문 */}
      <rect x="106" y="16" width="44" height="38" rx="4" fill="#fff" />
      <rect x="110" y="20" width="17" height="14" rx="1.5" fill={url("win")} />
      <rect x="129" y="20" width="17" height="14" rx="1.5" fill={url("win")} />
      <rect x="110" y="36" width="17" height="14" rx="1.5" fill={url("win")} />
      <rect x="129" y="36" width="17" height="14" rx="1.5" fill={url("win")} />
      {/* 펜던트 조명 */}
      <rect x="61" y="0" width="2" height="22" fill="#c9b9a6" />
      <path d="M50 34h24a12 10 0 0 0-24 0z" fill="#f0c565" />
      <ellipse cx="62" cy="36" rx="10" ry="2" fill="#fbe7c6" opacity=".8" />
      {/* 소파 */}
      <rect x="24" y="112" width="3" height="9" rx="1" fill="#d9b88f" />
      <rect x="99" y="112" width="3" height="9" rx="1" fill="#d9b88f" />
      <rect x="22" y="78" width="82" height="26" rx="8" fill={url("top")} />
      <rect x="20" y="96" width="86" height="17" rx="7" fill={url("seat")} />
      <rect x="14" y="88" width="13" height="25" rx="6" fill={url("top")} />
      <rect x="99" y="88" width="13" height="25" rx="6" fill={url("top")} />
      <rect x="34" y="84" width="18" height="13" rx="4.5" fill={url("wh")} />
      <rect x="74" y="84" width="18" height="13" rx="4.5" fill={url("or")} />
      <rect x="32" y="99" width="50" height="3" rx="1.5" fill="#fff" opacity=".35" />
      {/* 화분 */}
      <g transform="translate(126 80) scale(1.5)">
        <path d="M9 4c-6-2-8-9-6-13 4 2 7 7 6 13z" fill={C.leafDeep} />
        <path d="M9 4c1-7 5-11 9-12 1 5-3 10-9 12z" fill={C.leaf} />
        <path d="M9 4c-2-6 0-12 2-15 3 4 2 10-2 15z" fill={C.leaf} />
        <path d="M2 6h14l-2 20H4z" fill={C.pot[0]} />
        <rect x="1" y="4" width="16" height="4" rx="1.5" fill={C.pot[1]} />
      </g>
    </svg>
  );
}
