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
      </div>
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
