"use client";

import { useState } from "react";

export const PRICE_MAX = 1_000_000;
const STEP = 10_000;

/** 1,234,000 → "123.4만원", 1,000,000 이상 끝값은 "100만원+" */
export function manwon(krw: number, top = false): string {
  if (top && krw >= PRICE_MAX) return "100만원+";
  const m = krw / 10_000;
  return `${Number.isInteger(m) ? m : m.toFixed(1)}만원`;
}

/** 가격대 이름 (필터 칩·버튼): "5만~30만원", "30만원 이상", "10만원 이하" */
export function priceLabel(min?: number, max?: number): string {
  if (min == null && max == null) return "가격";
  if (min == null) return `${manwon(max!)} 이하`;
  if (max == null) return `${manwon(min)} 이상`;
  return `${(min / 10_000).toLocaleString()}만~${manwon(max)}`;
}

/**
 * 가격 범위 슬라이더 (손잡이 둘). 끌어서 정한 뒤 "적용"을 눌러야 목록이 바뀐다 (끄는 동안 계속 불러오지 않게).
 * 오른쪽 끝(100만원)은 "그 이상 모두"로 본다
 */
export function PriceSlider({
  min,
  max,
  onApply,
}: {
  min?: number;
  max?: number;
  onApply: (min: number | undefined, max: number | undefined) => void;
}) {
  const [lo, setLo] = useState(min ?? 0);
  const [hi, setHi] = useState(max ?? PRICE_MAX);
  // 직접 입력 중인 글자 (null 이면 슬라이더 값을 그대로 보여 준다). 칸을 벗어나거나 Enter 를 누르면 값에 반영한다
  const [loText, setLoText] = useState<string | null>(null);
  const [hiText, setHiText] = useState<string | null>(null);
  // "직접 입력"을 누르면 입력칸이 열린다
  const [custom, setCustom] = useState(false);
  const toManwon = (text: string) => {
    const n = parseInt(text.replace(/[^\d]/g, ""), 10);
    return Number.isNaN(n) ? null : n * 10_000;
  };
  const commitLo = () => {
    if (loText === null) return;
    const v = toManwon(loText) ?? 0;
    setLo(Math.max(0, Math.min(v, hi - STEP)));
    setLoText(null);
  };
  const commitHi = () => {
    if (hiText === null) return;
    const v = toManwon(hiText) ?? PRICE_MAX; // 비우면 제한 없음
    setHi(Math.min(PRICE_MAX, Math.max(v, lo + STEP)));
    setHiText(null);
  };
  const left = (lo / PRICE_MAX) * 100;
  const right = 100 - (hi / PRICE_MAX) * 100;
  const presets: [string, number, number][] = [
    ["~5만", 0, 50_000],
    ["5~10만", 50_000, 100_000],
    ["10~30만", 100_000, 300_000],
    ["30~50만", 300_000, 500_000],
    ["50만~", 500_000, PRICE_MAX],
  ];

  return (
    <div className="price-slider">
      <p className="price-slider-value">
        <strong>{manwon(lo)}</strong>
        <span aria-hidden="true">–</span>
        <strong>{manwon(hi, true)}</strong>
      </p>
      <div className="range-track">
        <span className="range-fill" style={{ left: `${left}%`, right: `${right}%` }} />
        <input
          type="range"
          aria-label="최소 가격"
          min={0}
          max={PRICE_MAX}
          step={STEP}
          value={lo}
          onChange={(e) => setLo(Math.min(Number(e.target.value), hi - STEP))}
        />
        <input
          type="range"
          aria-label="최대 가격"
          min={0}
          max={PRICE_MAX}
          step={STEP}
          value={hi}
          onChange={(e) => setHi(Math.max(Number(e.target.value), lo + STEP))}
        />
      </div>
      <div className="range-scale" aria-hidden="true">
        <span>0원</span>
        <span>50만원</span>
        <span>100만원+</span>
      </div>
      <div className="price-presets">
        {presets.map(([label, a, b]) => (
          <button
            key={label}
            type="button"
            className={lo === a && hi === b ? "on" : undefined}
            onClick={() => {
              setLo(a);
              setHi(b);
            }}
          >
            {label}
          </button>
        ))}
        <button type="button" className={custom ? "custom on" : "custom"} aria-expanded={custom} onClick={() => setCustom(!custom)}>
          직접 입력
        </button>
      </div>
      {/* 직접 입력 (만원 단위). 최대를 비우면 제한 없음 */}
      {custom && (
        <div className="price-inputs">
          <label className="price-input">
            <input
              autoFocus
              inputMode="numeric"
              aria-label="최소 가격 (만원)"
              placeholder="최소"
              value={loText ?? (lo > 0 ? String(lo / 10_000) : "")}
              onChange={(e) => setLoText(e.target.value.replace(/[^\d]/g, "").slice(0, 3))}
              onBlur={commitLo}
              onKeyDown={(e) => e.key === "Enter" && commitLo()}
            />
            <span className="price-input-unit">만원</span>
          </label>
          <span className="price-input-sep" aria-hidden="true">~</span>
          <label className="price-input">
            <input
              inputMode="numeric"
              aria-label="최대 가격 (만원, 비우면 제한 없음)"
              placeholder="최대"
              value={hiText ?? (hi >= PRICE_MAX ? "" : String(hi / 10_000))}
              onChange={(e) => setHiText(e.target.value.replace(/[^\d]/g, "").slice(0, 3))}
              onBlur={commitHi}
              onKeyDown={(e) => e.key === "Enter" && commitHi()}
            />
            <span className="price-input-unit">만원</span>
          </label>
        </div>
      )}
      <div className="price-actions">
        <button
          type="button"
          className="filter-reset"
          onClick={() => {
            setLo(0);
            setHi(PRICE_MAX);
            onApply(undefined, undefined);
          }}
        >
          초기화
        </button>
        <button
          type="button"
          className="button small"
          onClick={() => onApply(lo > 0 ? lo : undefined, hi < PRICE_MAX ? hi : undefined)}
        >
          적용
        </button>
      </div>
    </div>
  );
}
