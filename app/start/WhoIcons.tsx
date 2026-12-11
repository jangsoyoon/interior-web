import type { RoomFor } from "@/lib/room";

/** 3단계 "누구의 방" 카드 그림: 방을 쓰는 사람에 맞는 가구를 선으로 그린 작은 그림 (직접 그린 단순한 아이콘) */
export function WhoIcon({ kind }: { kind: RoomFor }) {
  return (
    <svg viewBox="0 0 96 72" className="who-icon" aria-hidden="true">
      {kind === "adult" && (
        <>
          {/* 더블 침대 + 협탁 + 스탠드 */}
          <rect x="10" y="38" width="52" height="16" rx="3" />
          <path d="M10 38V26a4 4 0 0 1 4-4h44a4 4 0 0 1 4 4v12" />
          <rect x="16" y="30" width="16" height="8" rx="3" className="soft" />
          <rect x="40" y="30" width="16" height="8" rx="3" className="soft" />
          <path d="M12 54v6M60 54v6" />
          <rect x="68" y="42" width="18" height="12" rx="2" />
          <path d="M70 54v6M84 54v6M77 42V30" />
          <path d="M71 30h12l-3-9h-6z" className="accent" />
        </>
      )}
      {kind === "kids" && (
        <>
          {/* 싱글 침대(별 이불) + 책상 의자 + 별 */}
          <rect x="8" y="40" width="40" height="14" rx="3" />
          <path d="M8 40V28a4 4 0 0 1 4-4h4v16M48 40v-6" />
          <rect x="14" y="33" width="12" height="7" rx="3" className="soft" />
          <path d="M10 54v6M46 54v6" />
          <path d="M58 40h28M62 40v20M82 40v20" />
          <rect x="64" y="30" width="8" height="10" rx="1" className="soft" />
          <path d="M78 14l2 4.2 4.6.6-3.3 3.2.8 4.6-4.1-2.2-4.1 2.2.8-4.6-3.3-3.2 4.6-.6z" className="accent" />
          <circle cx="56" cy="16" r="2" className="accent" />
        </>
      )}
      {kind === "baby" && (
        <>
          {/* 아기 침대(난간) + 모빌 */}
          <rect x="18" y="34" width="56" height="22" rx="3" />
          {[26, 34, 42, 50, 58, 66].map((x) => (
            <path key={x} d={`M${x} 34v22`} />
          ))}
          <path d="M20 56v6M72 56v6M46 8v10M34 18h24" />
          <circle cx="34" cy="24" r="3.5" className="accent" />
          <circle cx="46" cy="26" r="3.5" className="soft" />
          <circle cx="58" cy="24" r="3.5" className="accent" />
        </>
      )}
    </svg>
  );
}

export const WHO_TEXT: Record<RoomFor, string> = {
  adult: "침실·서재 등 어른이 쓰는 방",
  kids: "공부하고 노는 초등학생 방",
  baby: "아기 침대·수납 위주의 방",
};
