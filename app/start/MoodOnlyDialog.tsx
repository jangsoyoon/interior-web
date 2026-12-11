"use client";

import { useEffect } from "react";
import { MoodRoomSection } from "@/components/MoodRoomSection";

/** 사진 없이 분위기만으로 꾸며 보기: 시작 화면 맨 아래로 내려가지 않고 그 자리에서 여는 창 */
export function MoodOnlyDialog({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="picker-overlay" role="presentation" onClick={onClose}>
      <section className="picker-dialog mood-only-dialog" role="dialog" aria-label="분위기만으로 꾸며 보기" onClick={(e) => e.stopPropagation()}>
        <header className="picker-head">
          <span className="mood-only-head">
            <strong>분위기만으로 꾸며 보기</strong>
            <em>원하는 분위기를 고르거나 적어 주세요. 어울리는 방 하나를 룸메이트 상품으로 꾸며 드려요.</em>
          </span>
          <button type="button" className="picker-close" aria-label="닫기" onClick={onClose}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </header>
        <MoodRoomSection compact />
      </section>
    </div>
  );
}
