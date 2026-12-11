"use client";

import { useEffect, useId, useRef, useState } from "react";
import { WORDMARK_LETTERS, WORDMARK_VIEWBOX } from "./wordmark";

/** 버섯 t 의 글자 번호와, 버섯 모양의 바닥 가운데 (작은 버섯을 그릴 때 기준점) */
const T_INDEX = 5;
const MUSHROOM_FOOT = { x: 1158, y: 260 };
/** 작은 버섯이 차례로 내려앉는 자리 (각 글자 윗면, 워드마크 좌표) */
const HOPS = [
  { x: 56, y: 82 },
  { x: 274, y: 77 },
  { x: 468, y: 77 },
  { x: 778, y: 80 },
  { x: 943, y: 81 },
  { x: 1158, y: 36 },
];
const HOPPER_SCALE = 0.6;
const HOP_MS = 460;
/** 한 번 뛸 때 높이 (워드마크 좌표) */
const JUMP = 110;
/** 위쪽 여유: 작은 버섯이 뛰어오르는 자리 */
const HEADROOM = 190;
/** 오른쪽 여유: e 옆 반짝 선 세 개 자리 */
const TAILROOM = 150;
/**
 * e 옆 반짝 선 세 개 (워드마크 좌표). e 쪽 끝은 가늘고 바깥 끝으로 갈수록 두꺼워지는 모양.
 * origin: 선이 자라 나오는 e 쪽 끝 (선 상자 안의 위치)
 */
const SPARKS = [
  { d: "M1667.5 2.5 L1655.3 -67.4 A20 20 0 0 0 1616.7 -56.6 L1642.5 9.5 A13 13 0 0 0 1667.5 2.5Z", origin: "75% 87%" },
  { d: "M1711.5 34.9 L1769.6 -17.4 A20 20 0 0 0 1740.4 -44.6 L1692.5 17.1 A13 13 0 0 0 1711.5 34.9Z", origin: "15% 86%" },
  { d: "M1724.8 79.9 L1805.7 75.8 A20 20 0 0 0 1800.3 36.2 L1721.2 54.1 A13 13 0 0 0 1724.8 79.9Z", origin: "12% 70%" },
];
const HOLD_MS = 4800;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * 머리글 로고: roomate 워드마크 위로 작은 버섯이 r → o → o → m → a 를 통통 건너뛰다가
 * t 에 내려앉으면 t 가 버섯 t 로 바뀐다. 잠시 뒤 다시 평범한 t 로 돌아가고 처음부터.
 * 움직임을 줄이도록 설정한 사람에게는 버섯 t 워드마크를 가만히 보여 준다
 */
export function AnimatedLogo({ size = 34 }: { size?: number }) {
  const height = Math.round(size * 0.74);
  const width = Math.round((height * (WORDMARK_VIEWBOX.width + TAILROOM)) / WORDMARK_VIEWBOX.height);
  const hopper = useRef<SVGGElement>(null);
  const word = useRef<SVGSVGElement>(null);
  const [mushroom, setMushroom] = useState(false);
  const [sparkle, setSparkle] = useState(false);

  useEffect(() => {
    const el = hopper.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setMushroom(true);
      setSparkle(true);
      return;
    }
    let alive = true;
    // 작은 버섯 = 버섯 t 를 scale 배로 줄인 것. (x, y) 에 발끝이 오도록 SVG transform 속성으로 직접 그린다 (브라우저마다 같게)
    const place = (x: number, y: number, scale: number, sx = 1, sy = 1) =>
      el.setAttribute(
        "transform",
        `translate(${x} ${y}) scale(${scale * sx} ${scale * sy}) translate(${-MUSHROOM_FOOT.x} ${-MUSHROOM_FOOT.y})`,
      );
    const tween = (ms: number, step: (k: number) => void) =>
      new Promise<void>((resolve) => {
        const start = performance.now();
        // requestAnimationFrame 은 화면에 안 보이는 창에서 멈출 수 있어 setTimeout(약 60fps)으로 돈다
        const frame = () => {
          if (!alive) return resolve();
          const k = Math.min(1, (performance.now() - start) / ms);
          step(k);
          if (k < 1) setTimeout(frame, 16);
          else resolve();
        };
        frame();
      });
    const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
    const easeOut = (k: number) => 1 - (1 - k) * (1 - k);
    // t 를 꾹 눌렀다가 통 튀어 오르게 (가장 많이 눌린 순간이 시작 뒤 약 150ms)
    const boing = () =>
      new Promise<void>((resolve) => {
        const t = word.current?.querySelector<SVGGElement>(".roomate-t");
        if (!t) return resolve();
        const a = t.animate(
          [
            { transform: "scale(1, 1)" },
            { transform: "scale(1.14, 0.72)", offset: 0.32 },
            { transform: "scale(0.94, 1.12)", offset: 0.62 },
            { transform: "scale(1.02, 0.97)", offset: 0.82 },
            { transform: "scale(1, 1)" },
          ],
          { duration: 470, easing: "ease-out" },
        );
        a.onfinish = () => resolve();
        a.oncancel = () => resolve();
      });
    // 버섯이 내려앉은 글자가 살짝 눌렸다 튀어 오른다
    const squash = (i: number) => {
      const letter = word.current?.querySelector<SVGElement>(`[data-letter="${i}"]`);
      letter?.animate(
        [{ transform: "scale(1, 1)" }, { transform: "scale(1.06, 0.88)", offset: 0.35 }, { transform: "scale(0.98, 1.04)", offset: 0.7 }, { transform: "scale(1, 1)" }],
        { duration: 320, easing: "ease-out" },
      );
    };
    const run = async () => {
      await sleep(900);
      while (alive) {
        // 1) r 위에 작은 버섯이 뽕
        el.style.opacity = "1";
        await tween(300, (k) => {
          const s = k < 0.7 ? easeOut(k / 0.7) * 1.12 : lerp(1.12, 1, (k - 0.7) / 0.3);
          place(HOPS[0].x, HOPS[0].y, HOPPER_SCALE * s);
        });
        // 2) 글자마다 통통 (x 는 고르게, y 는 포물선)
        for (let i = 0; i < HOPS.length - 1 && alive; i++) {
          const from = HOPS[i];
          const to = HOPS[i + 1];
          const top = Math.min(from.y, to.y) - JUMP;
          await tween(HOP_MS, (k) => {
            const x = lerp(from.x, to.x, k);
            const base = lerp(from.y, to.y, k);
            const y = base - 4 * k * (1 - k) * (base - top);
            // 떠날 때 늘어나고 내려앉을 때 눌린다
            const stretch = k < 0.15 ? 1 + k : k > 0.85 ? 1 - (k - 0.85) * 1.2 : 1.08;
            place(x, y, HOPPER_SCALE, 2 - stretch, stretch);
          });
          if (i + 1 !== T_INDEX) squash(i + 1);
          await tween(90, (k) => place(to.x, to.y, HOPPER_SCALE, lerp(1.15, 1, k), lerp(0.85, 1, k)));
        }
        if (!alive) break;
        // 3) t 위에 올라앉은 작은 버섯이 t 속으로 쏙 들어가고, t 가 꾹 눌렸다 튀어 오르면서 버섯 t 가 된다
        //    (모양을 바꾸는 순간을 가장 많이 눌린 때에 숨겨서 겹쳐 보이지 않게)
        const last = HOPS[HOPS.length - 1];
        const morph = boing();
        await tween(150, (k) => place(last.x, lerp(last.y, last.y + 40, k), HOPPER_SCALE, lerp(1, 1.3, k), lerp(1, 0.05, k)));
        el.style.opacity = "0";
        setMushroom(true);
        await morph;
        // 5) 다 끝나면 e 옆에 반짝 선이 하나씩
        setSparkle(true);
        await sleep(HOLD_MS);
        if (!alive) break;
        // 4) 같은 방식으로 다시 평범한 t 로
        const back = boing();
        await sleep(150);
        setMushroom(false);
        setSparkle(false);
        await back;
        await sleep(1200);
      }
    };
    void run().catch((e) => console.error("[logo]", e));
    return () => {
      alive = false;
    };
  }, []);

  return (
    <span className="animated-logo-hop" style={{ width, height }}>
      <Wordmark height={height} mushroom={mushroom} sparkle={sparkle} hopperRef={hopper} svgRef={word} />
    </span>
  );
}

/**
 * roomate 워드마크. mushroom 이면 t 가 버섯 t, 아니면 평범한 t (버섯 t 의 발을 그대로 쓰고 위에 기둥·가로획).
 * hopperRef 를 주면 글자 위를 건너뛰는 작은 버섯을 함께 그린다
 */
export function Wordmark({
  height,
  mushroom = true,
  hopperRef,
  svgRef,
  sparkle = false,
}: {
  height: number;
  mushroom?: boolean;
  /** e 옆 반짝 선 세 개 */
  sparkle?: boolean;
  hopperRef?: React.Ref<SVGGElement>;
  svgRef?: React.Ref<SVGSVGElement>;
}) {
  const uid = useId().replace(/:/g, "");
  const clip = `wordmark-t-${uid}`;
  const shineClip = `wordmark-shine-${uid}`;
  const shineFill = `wordmark-shine-fill-${uid}`;
  const headroom = hopperRef ? HEADROOM : 0;
  const tailroom = hopperRef ? TAILROOM : 0;
  const vbWidth = WORDMARK_VIEWBOX.width + tailroom;
  const t = WORDMARK_LETTERS[T_INDEX];
  return (
    <svg
      ref={svgRef}
      className={["roomate-word", mushroom && "mushroomed", sparkle && "sparkled"].filter(Boolean).join(" ")}
      height={Math.round((height * (WORDMARK_VIEWBOX.height + headroom)) / WORDMARK_VIEWBOX.height)}
      width={Math.round((height * vbWidth) / WORDMARK_VIEWBOX.height)}
      viewBox={`0 ${-headroom} ${vbWidth} ${WORDMARK_VIEWBOX.height + headroom}`}
      style={headroom ? { marginTop: -Math.round((height * headroom) / WORDMARK_VIEWBOX.height) } : undefined}
      aria-hidden="true"
    >
      <defs>
        <clipPath id={clip}>
          <rect x="1036" y="143" width="300" height="200" />
        </clipPath>
        {/* 완성 순간 빛줄기: 글자 모양 안에서만 보이게 */}
        <clipPath id={shineClip}>
          {WORDMARK_LETTERS.map((d, i) => (
            <path key={i} d={d} clipRule="evenodd" />
          ))}
        </clipPath>
        <linearGradient id={shineFill} x1="0" x2="1" y1="0" y2="0">
          {/* 가장자리로 갈수록 부드럽게 옅어지게 (띠 끝이 선처럼 보이지 않게) */}
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.2" stopColor="#fff" stopOpacity="0.06" />
          <stop offset="0.38" stopColor="#fff" stopOpacity="0.28" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0.42" />
          <stop offset="0.62" stopColor="#fff" stopOpacity="0.28" />
          <stop offset="0.8" stopColor="#fff" stopOpacity="0.06" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      {WORDMARK_LETTERS.map((d, i) => (i === T_INDEX ? null : <path key={i} data-letter={i} className="roomate-letter" d={d} fillRule="evenodd" />))}
      <g className="roomate-t" data-letter={T_INDEX}>
        <g className="roomate-t-plain">
          <path d={t} fillRule="evenodd" clipPath={`url(#${clip})`} />
          <rect x="1119" y="34" width="78" height="125" rx="39" />
          <rect x="1076" y="88" width="169" height="50" rx="25" />
        </g>
        <path className="roomate-t-mushroom" d={t} fillRule="evenodd" />
      </g>
      {tailroom > 0 && (
        <g clipPath={`url(#${shineClip})`}>
          <g transform="skewX(-20)">
            <rect className="roomate-shine" x="0" y="-40" width="300" height="360" fill={`url(#${shineFill})`} />
          </g>
        </g>
      )}
      {tailroom > 0 && (
        // 반짝 선은 좁히기 전 좌표로 그려 두고, e 가 옮겨 간 만큼 왼쪽으로 민다
        <g className="roomate-sparks" transform="translate(-230 0)">
          {SPARKS.map((l, i) => (
            <path key={i} d={l.d} style={{ transformOrigin: l.origin, transitionDelay: sparkle ? `${i * 140}ms` : "0ms" }} />
          ))}
        </g>
      )}
      {hopperRef && (
        <g ref={hopperRef} className="roomate-hopper" style={{ opacity: 0 }}>
          <path d={t} fillRule="evenodd" />
        </g>
      )}
    </svg>
  );
}
