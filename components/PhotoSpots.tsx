"use client";

import { useEffect, useRef, useState } from "react";

/** 한글 조사: 받침이 있으면 a, 없으면 b */
export function josa(word: string, a: string, b: string) {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  return code >= 0 && code <= 11171 && code % 28 !== 0 ? a : b;
}

/** 분석이 준 가구 위치 [x0, y0, x1, y1] (0~1) 가 쓸 만한지 */
export function validBox(box: number[] | null | undefined): box is number[] {
  return !!box && box.length === 4 && box[0] < box[2] && box[1] < box[3];
}

/** 틀 비율을 아직 재지 못했을 때 쓰는 값 (CSS .flow-frame 의 기본 4:3) */
const DEFAULT_FRAME_RATIO = 4 / 3;

export interface Spot {
  key: string;
  box: number[];
  label: string;
  on: boolean;
  onPick: () => void;
}

/**
 * 사진 + 가구마다 + 점 (추구미 사진, 보드 사진).
 * 사진은 틀 안에 비율을 지켜(contain) 들어가서 위·아래나 양옆에 여백이 생긴다.
 * 사진 비율로 실제 사진이 차지하는 영역을 구해 그 안에서 위치를 잡는다 (틀 크기가 바뀌어도 % 라 그대로 맞는다).
 * 위치(box)는 대략적인 추정이라 테두리는 그리지 않고 가운데에 점(+)만 찍는다
 */
export function PhotoSpots({ src, alt, spots }: { src: string; alt: string; spots: Spot[] }) {
  const [ratio, setRatio] = useState<number | null>(null);
  const [frameRatio, setFrameRatio] = useState(DEFAULT_FRAME_RATIO);
  const [broken, setBroken] = useState(false);
  const img = useRef<HTMLImageElement>(null);

  // 틀 비율은 화면마다 다르다 (목록은 4:3 틀, 보드·핀 창은 사진 비율 그대로). 실제로 그려진 크기를 재서 쓴다
  useEffect(() => {
    const el = img.current;
    if (!el) return;
    const measure = () => el.clientWidth > 0 && el.clientHeight > 0 && setFrameRatio(el.clientWidth / el.clientHeight);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [ratio]);

  if (broken) return <div className="flow-empty">사진을 불러오지 못했어요</div>;

  const FRAME_RATIO = frameRatio;
  // 사진이 실제로 차지하는 영역 (틀 기준 %). 틀과 사진 비율이 같으면 여백 없이 0~100%
  const area = !ratio
    ? null
    : ratio > FRAME_RATIO
      ? { left: 0, width: 100, height: (FRAME_RATIO / ratio) * 100, top: (100 - (FRAME_RATIO / ratio) * 100) / 2 }
      : { top: 0, height: 100, width: (ratio / FRAME_RATIO) * 100, left: (100 - (ratio / FRAME_RATIO) * 100) / 2 };

  return (
    <div className="mood-photo">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={img}
        src={src}
        alt={alt}
        onLoad={(e) => setRatio(e.currentTarget.naturalWidth / e.currentTarget.naturalHeight)}
        onError={() => setBroken(true)}
      />
      {area &&
        spots.map((spot) => {
          const [x0, y0, x1, y1] = spot.box;
          return (
            <button
              key={spot.key}
              type="button"
              aria-pressed={spot.on}
              aria-label={`${spot.label}${josa(spot.label, "과", "와")} 닮은 상품 보기`}
              className={spot.on ? "spot on" : "spot"}
              style={{
                left: `${area.left + ((x0 + x1) / 2) * area.width}%`,
                top: `${area.top + ((y0 + y1) / 2) * area.height}%`,
              }}
              onClick={spot.onPick}
            >
              <span className="spot-dot" aria-hidden="true">
                {spot.on ? "✓" : "+"}
              </span>
              <span className="spot-name">{spot.label}</span>
            </button>
          );
        })}
    </div>
  );
}
