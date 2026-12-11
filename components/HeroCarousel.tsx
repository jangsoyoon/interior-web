"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { listProducts } from "@/lib/shopping";

/** 첫 화면 큰 배너 한 장. 사진은 그 묶음에서 가장 인기 있는 상품 3개를 쓴다 (따로 배너 그림을 두지 않는다) */
interface Slide {
  key: string;
  eyebrow: string;
  title: string[];
  text: string;
  cta: string;
  href: string;
  categories: string[];
  tone: string;
  /** 겨울 장식 (내리는 눈 · 눈 결정 · 트리) */
  winter?: boolean;
  /** 상품 사진 대신 "빈 방 → 꾸민 방" 비포·애프터 그림 */
  beforeAfter?: boolean;
  /** 상품 사진 대신 식탁 위에 하나씩 놓이는 테이블 세팅 그림 */
  tableSetting?: boolean;
}

const SLIDES: Slide[] = [
  {
    key: "start",
    eyebrow: "THE ROOM EDIT",
    title: ["마음에 쏙 드는 공간,", "이제 우리 집으로!"],
    text: "지금 공간 사진이랑 따라 하고 싶은 인테리어 사진을 올리면, 어울리는 가구를 골라 드려요.",
    cta: "내 공간 사진으로 추천받기",
    href: "/start",
    categories: [],
    beforeAfter: true,
    tone: "cream",
  },
  {
    key: "living",
    eyebrow: "MADE IN KOREA",
    title: ["오래 쓰는", "국내 제조 가구"],
    text: "조달청 나라장터에 올라온 국내 제조 가구를 실제 계약가 그대로 모았어요.",
    cta: "기획전 보러 가기",
    href: "/category/living",
    categories: ["Sofas", "Coffee Tables", "TV Stands"],
    tone: "mint",
  },
  {
    key: "bedding",
    eyebrow: "WINTER BEDDING",
    winter: true,
    title: ["포근한 겨울,", "침구부터 바꿔요"],
    text: "이불·블랭킷·쿠션 커버로 방 분위기를 가장 쉽게 바꿀 수 있어요.",
    cta: "침구 보러 가기",
    href: "/category/bedding",
    categories: ["Comforter Sets", "Throws", "Duvet Cover Sets"],
    tone: "winter",
  },
  {
    key: "dining",
    eyebrow: "TABLE STYLING",
    title: ["그릇만 바꿔도", "식탁이 달라져요"],
    text: "오늘 저녁, 접시랑 잔 하나로 분위기를 바꿔 보세요.",
    cta: "그릇·식기 보러 가기",
    href: "/category/tableware",
    categories: [],
    tableSetting: true,
    tone: "sand",
  },
];

const INTERVAL_MS = 6500;
/** 그림이 한 바퀴 다 돌 때까지 머무는 배너 (비포·애프터 10초, 식탁 세팅 약 7초) */
/** 비포·애프터: 빈 방 → 꾸민 방 → 반반에서 4초 멈춘 뒤 다음 배너로 (CSS .mhero-ba.once 와 같은 길이) */
const BA_MS = 8500;

const durationOf = (slide: Slide) => (slide.beforeAfter ? BA_MS : slide.tableSetting ? TABLE_START_MS + TABLE_STEP_MS * (TABLE_ITEMS - 1) + TABLE_HOLD_MS : INTERVAL_MS);

export function HeroCarousel() {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [images, setImages] = useState<Record<string, string[]>>({});
  const reduced = useRef(false);

  // 슬라이드마다 품목별 가장 인기 있는 상품 사진 하나씩 (3장)
  useEffect(() => {
    reduced.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let stopped = false;
    for (const slide of SLIDES) {
      Promise.all(slide.categories.map((c) => listProducts({ category: c, limit: 1 }).catch(() => [])))
        .then((lists) => {
          if (stopped) return;
          const urls = lists.map((l) => l[0]?.imageUrl).filter((u): u is string => !!u);
          setImages((prev) => ({ ...prev, [slide.key]: urls }));
        })
        .catch(() => undefined);
    }
    return () => {
      stopped = true;
    };
  }, []);

  const go = useCallback((next: number) => setIndex((next + SLIDES.length) % SLIDES.length), []);

  // 자동 넘김: 마우스를 올려도 계속 넘어간다 (점이 차오르는 대로). 키보드로 안을 돌아다닐 때만 멈추고,
  // 움직임 줄이기 설정이면 넘기지 않는다. 화살표·점을 누르면 그 배너부터 다시 센다 (index 가 바뀌어 타이머가 새로 걸린다)
  useEffect(() => {
    if (paused || reduced.current) return;
    const timer = window.setTimeout(() => go(index + 1), durationOf(SLIDES[index]));
    return () => window.clearTimeout(timer);
  }, [index, paused, go]);

  return (
    <section
      className="mhero"
      aria-roledescription="carousel"
      aria-label="기획전"
      onFocus={(e) => setPaused(e.target.matches(":focus-visible"))}
      onBlur={() => setPaused(false)}
    >
      <div className="mhero-track" style={{ transform: `translateX(-${index * 100}%)` }}>
        {SLIDES.map((slide, i) => (
          <div
            key={slide.key}
            className={`mhero-slide tone-${slide.tone}${i === index ? " active" : ""}`}
            role="group"
            aria-roledescription="slide"
            aria-label={`${i + 1} / ${SLIDES.length}`}
            aria-hidden={i !== index}
          >
            {slide.winter && <WinterDecor />}
            <div className="mhero-text">
              <p className="eyebrow-lg">
                {slide.winter && <Snowflake className="mhero-eyebrow-flake" />}
                {slide.eyebrow}
              </p>
              <h2 className="display">
                {slide.title[0]}
                <br />
                {slide.title[1]}
              </h2>
              <p className="lead-lg">{slide.text}</p>
              <Link href={slide.href} className="button large" tabIndex={i === index ? 0 : -1}>
                {slide.cta} →
              </Link>
            </div>
            {slide.beforeAfter ? (
              <RoomBeforeAfter key={i === index ? "on" : "off"} />
            ) : slide.tableSetting ? (
              <TableSetting key={i === index ? "on" : "off"} />
            ) : (
            <div className="mhero-images" aria-hidden="true">
              {(images[slide.key] ?? [null, null, null]).slice(0, 3).map((url, n) => (
                <span key={n} className={`mhero-image n${n}`}>
                  {url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={url} alt="" />
                  ) : null}
                </span>
              ))}
            </div>
            )}
          </div>
        ))}
      </div>

      {/* 넘기기 화살표는 배너 양옆 가운데, 진행 점은 아래 */}
      <button type="button" className="mhero-arrow left" aria-label="이전 배너" onClick={() => go(index - 1)}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
      </button>
      <button type="button" className="mhero-arrow right" aria-label="다음 배너" onClick={() => go(index + 1)}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
      </button>
      <div className="mhero-controls">
        <div className="mhero-dots">
          {SLIDES.map((slide, i) => (
            <button
              key={slide.key}
              type="button"
              aria-label={`${i + 1}번째 배너`}
              aria-current={i === index}
              className={i === index ? (paused ? "on paused" : "on") : undefined}
              onClick={() => go(i)}
            >
              <span style={{ animationDuration: `${durationOf(SLIDES[i])}ms` }} />
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

/** 눈 결정 아이콘 (여섯 갈래) */
function Snowflake({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
        {[0, 60, 120].map((r) => (
          <g key={r} transform={`rotate(${r} 12 12)`}>
            <path d="M12 2v20" />
            <path d="M9.5 4.5 12 7l2.5-2.5M9.5 19.5 12 17l2.5 2.5" />
          </g>
        ))}
      </g>
    </svg>
  );
}

/** 0~1 사이 고정된 값 (서버·브라우저가 같은 눈을 그리게, Math.random 대신) */
const seeded = (i: number, k: number) => {
  const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
  return x - Math.floor(x);
};

/** 소수 둘째 자리까지. 브라우저가 style 값을 반올림해 읽어서, 긴 소수는 서버 HTML과 달라 보여 hydration 경고가 난다 */
const round2 = (v: number) => Math.round(v * 100) / 100;

const FLAKES = Array.from({ length: 34 }, (_, i) => ({
  left: round2(seeded(i, 1) * 100),
  size: round2(3 + seeded(i, 2) * 6),
  duration: round2(7 + seeded(i, 3) * 8),
  delay: round2(-seeded(i, 4) * 15),
  drift: round2((seeded(i, 5) - 0.5) * 60),
  opacity: round2(0.55 + seeded(i, 6) * 0.45),
}));

/** 겨울 배너 장식: 천천히 내리는 눈 + 큰 눈 결정 몇 개 + 작은 트리 + 아래 눈 언덕 */
function WinterDecor() {
  return (
    <div className="mhero-winter" aria-hidden="true">
      {FLAKES.map((f, i) => (
        <span
          key={i}
          className="mhero-snow"
          style={
            {
              left: `${f.left}%`,
              width: f.size,
              height: f.size,
              opacity: f.opacity,
              animationDuration: `${f.duration}s`,
              animationDelay: `${f.delay}s`,
              "--drift": `${f.drift}px`,
            } as React.CSSProperties
          }
        />
      ))}
      <Snowflake className="mhero-flake big f1" />
      <Snowflake className="mhero-flake f2" />
      <Snowflake className="mhero-flake f3" />
      <svg className="mhero-tree" viewBox="0 0 40 52">
        <path d="M20 3 L29 16 H24 L33 28 H27 L37 41 H3 L13 28 H7 L16 16 H11 Z" fill="#5f9a7a" />
        <path d="M20 3 L29 16 H24 L33 28 H27 L37 41 H20 Z" fill="#4d8768" />
        <rect x="17" y="41" width="6" height="7" rx="1.5" fill="#a9774f" />
        <path d="M20 0.5 l1.4 2.9 3.2.4-2.3 2.2.6 3.2-2.9-1.5-2.9 1.5.6-3.2-2.3-2.2 3.2-.4z" fill="#f2c14e" />
        <circle cx="15" cy="23" r="1.8" fill="#e45d4f" />
        <circle cx="25" cy="31" r="1.8" fill="#f2c14e" />
        <circle cx="12" cy="36" r="1.8" fill="#fff" />
        <circle cx="27" cy="20" r="1.5" fill="#fff" />
      </svg>
      <svg className="mhero-drift" viewBox="0 0 1200 60" preserveAspectRatio="none">
        <path d="M0 40 C120 18 240 22 360 34 S600 52 760 30 S1020 12 1200 32 V60 H0 Z" fill="#fff" opacity="0.9" />
      </svg>
    </div>
  );
}

/**
 * "빈 내 방 → 룸메이트가 골라 준 가구로 꾸민 방" 비포·애프터.
 * 같은 방 그림 위에 꾸민 방을 겹쳐 두고, 가운데 선이 좌우로 오가며 꾸민 쪽을 드러낸다
 */
function RoomBeforeAfter() {
  const room = (
    <>
      <rect width="480" height="250" fill="#f1e9df" />
      <rect y="250" width="480" height="90" fill="#d8bf9d" />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <path key={i} d={`M${i * 96 - 40} 340 L${i * 96 + 20} 250`} stroke="#c9ad88" strokeWidth="2" />
      ))}
      <rect y="244" width="480" height="8" fill="#e6dacb" />
      <rect x="292" y="44" width="120" height="140" rx="6" fill="#fff" />
      <rect x="300" y="52" width="104" height="124" rx="3" fill="#dfeaf2" />
      <path d="M352 52v124M300 114h104" stroke="#fff" strokeWidth="6" />
      <path d="M300 176 L404 52 V176Z" fill="#fff" opacity="0.35" />
    </>
  );
  return (
    <div className="mhero-ba once" aria-hidden="true">
      <svg viewBox="0 0 480 340" className="mhero-ba-before">
        {room}
        <path d="M60 300 q40 -20 90 0" stroke="#c4a882" strokeWidth="3" fill="none" opacity="0.5" />
      </svg>
      <svg viewBox="0 0 480 340" className="mhero-ba-after">
        {room}
        {/* 펜던트 조명 */}
        <path d="M150 0v52" stroke="#6b5a4e" strokeWidth="2" />
        <path d="M126 76 a24 24 0 0 1 48 0z" fill="#e9b97a" />
        <ellipse cx="150" cy="90" rx="34" ry="8" fill="#fff3d6" opacity="0.7" />
        {/* 액자 */}
        <rect x="70" y="92" width="58" height="72" rx="3" fill="#8f6b4e" />
        <rect x="76" y="98" width="46" height="60" fill="#f6e3d3" />
        <circle cx="99" cy="122" r="13" fill="#e2967f" />
        <rect x="140" y="110" width="44" height="54" rx="3" fill="#8f6b4e" />
        <rect x="146" y="116" width="32" height="42" fill="#dfe9de" />
        <path d="M150 150 l10-16 8 10 6-6 6 12z" fill="#8fb08a" />
        {/* 러그 */}
        <ellipse cx="190" cy="304" rx="150" ry="26" fill="#ead8c6" />
        <ellipse cx="190" cy="304" rx="118" ry="18" fill="none" stroke="#d9b99c" strokeWidth="3" strokeDasharray="10 8" />
        {/* 소파 */}
        <rect x="52" y="196" width="230" height="54" rx="18" fill="#9fb19c" />
        <rect x="40" y="226" width="254" height="50" rx="16" fill="#8ea38b" />
        <rect x="34" y="214" width="30" height="62" rx="13" fill="#9fb19c" />
        <rect x="270" y="214" width="30" height="62" rx="13" fill="#9fb19c" />
        <rect x="74" y="206" width="52" height="34" rx="10" fill="#f3e4cf" />
        <rect x="206" y="206" width="54" height="34" rx="10" fill="#e8a98f" />
        <rect x="56" y="276" width="7" height="14" rx="2" fill="#8f6b4e" />
        <rect x="272" y="276" width="7" height="14" rx="2" fill="#8f6b4e" />
        {/* 사이드 테이블 + 조명 */}
        <rect x="318" y="236" width="54" height="8" rx="3" fill="#b88a5e" />
        <rect x="324" y="244" width="5" height="46" fill="#a07650" />
        <rect x="361" y="244" width="5" height="46" fill="#a07650" />
        <path d="M335 236 l4 -38 h12 l4 38z" fill="#f4e6cf" />
        <path d="M331 198 h28 l-6 -22 h-16z" fill="#fff" stroke="#e7d6bd" strokeWidth="2" />
        {/* 화분 */}
        <path d="M418 290 l-6 -40 h44 l-6 40z" fill="#d98d6a" />
        <path d="M434 252 C410 230 404 196 420 176 C432 196 436 222 434 252z" fill="#6f9e6d" />
        <path d="M434 252 C452 226 470 206 462 180 C446 194 438 222 434 252z" fill="#86b383" />
        <path d="M434 252 C432 222 428 196 436 168 C444 196 442 224 434 252z" fill="#5d8d5c" />
      </svg>
      <span className="mhero-ba-line" />
      <span className="mhero-ba-tag before">BEFORE</span>
      <span className="mhero-ba-tag after">AFTER</span>
    </div>
  );
}

const TABLE_ITEMS = 8;
const TABLE_START_MS = 500;
const TABLE_STEP_MS = 380;
/** 다 차린 뒤 보여 주는 시간 */
const TABLE_HOLD_MS = 4500; // 다 차린 뒤 별이 다 반짝이고(약 1.5초) 잠시 더 머문다

/** 식탁 위에 러너 → 접시 → 커트러리 → 잔 → 꽃병 → 초가 하나씩 톡톡 놓인다 (배너가 보일 때마다 빈 식탁부터) */
function TableSetting() {
  // 몇 개까지 놓였는지: 0 → 8 까지 하나씩 늘었다가, 다 차면 잠시 두고 한꺼번에 치운 뒤 다시 처음부터
  const [placed, setPlaced] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setPlaced(TABLE_ITEMS);
      return;
    }
    // 배너가 보이는 동안 한 번만: 하나씩 놓고, 다 차면 그대로 둔다 (배너는 다 찬 뒤 잠시 보여 주고 넘어간다)
    let n = 0;
    let timer: ReturnType<typeof setTimeout>;
    const step = () => {
      n += 1;
      setPlaced(n);
      if (n < TABLE_ITEMS) timer = setTimeout(step, TABLE_STEP_MS);
    };
    timer = setTimeout(step, TABLE_START_MS);
    return () => clearTimeout(timer);
  }, []);
  const item = (i: number, children: React.ReactNode) => <g className={i < placed ? "ts-item on" : "ts-item"}>{children}</g>;
  const plate = (cx: number) => (
    <>
      <ellipse cx={cx} cy="226" rx="52" ry="17" fill="#e9e1d6" />
      <ellipse cx={cx} cy="223" rx="52" ry="17" fill="#fff" />
      <ellipse cx={cx} cy="223" rx="34" ry="10.5" fill="#f6f1ea" stroke="#9fb7cf" strokeWidth="2" />
    </>
  );
  const glass = (x: number) => (
    <>
      <path d={`M${x - 11} 150 h22 c0 22 -5 34 -11 34 s-11 -12 -11 -34z`} fill="#eaf2f8" stroke="#bcd0e0" strokeWidth="2" />
      <path d={`M${x - 8} 162 h16 c-1 12 -4 19 -8 19 s-7 -7 -8 -19z`} fill="#c9475b" opacity="0.75" />
      <path d={`M${x} 184 v22`} stroke="#bcd0e0" strokeWidth="3" />
      <ellipse cx={x} cy="208" rx="12" ry="3.5" fill="#d9e6f0" />
    </>
  );
  return (
    <div className="mhero-ts" aria-hidden="true">
      <svg viewBox="0 0 480 340">
        <rect width="480" height="340" fill="#f6efe6" />
        <rect y="0" width="480" height="150" fill="#efe5d8" />
        {/* 식탁 */}
        <ellipse cx="240" cy="236" rx="226" ry="62" fill="#b98b5f" />
        <ellipse cx="240" cy="228" rx="226" ry="62" fill="#d1a676" />
        <ellipse cx="200" cy="208" rx="120" ry="18" fill="#fff" opacity="0.14" />
        <rect x="90" y="280" width="14" height="60" fill="#a77a50" />
        <rect x="376" y="280" width="14" height="60" fill="#a77a50" />
        {/* 1. 러너 */}
        {item(0, <path d="M40 214 Q240 196 440 214 L440 246 Q240 228 40 246Z" fill="#ece3d3" stroke="#d8c8ae" strokeWidth="2" strokeDasharray="5 5" />)}
        {/* 2·3. 접시 */}
        {item(1, plate(140))}
        {item(2, plate(340))}
        {/* 4. 커트러리 */}
        {item(
          3,
          <>
            <path d="M78 214 v22 M84 214 v22" stroke="#a9b2bb" strokeWidth="3" strokeLinecap="round" />
            <path d="M398 212 v26" stroke="#a9b2bb" strokeWidth="4" strokeLinecap="round" />
            <ellipse cx="398" cy="210" rx="4" ry="6" fill="#a9b2bb" />
          </>,
        )}
        {/* 5·6. 잔 */}
        {item(4, glass(186))}
        {item(5, glass(296))}
        {/* 7. 꽃병 */}
        {item(
          6,
          <>
            <path d="M232 206 c-12 0 -14 -30 -4 -40 h24 c10 10 8 40 -4 40z" fill="#9cc0d6" />
            <path d="M240 168 C236 140 222 124 210 118 M240 168 C244 136 256 120 268 116 M240 168 V112" stroke="#6f9e6d" strokeWidth="3" fill="none" />
            <circle cx="210" cy="116" r="11" fill="#f0a3a0" />
            <circle cx="268" cy="114" r="11" fill="#f5c86b" />
            <circle cx="240" cy="104" r="13" fill="#e8786a" />
            <circle cx="240" cy="104" r="5" fill="#f7d9a6" />
          </>,
        )}
        {/* 8. 초 */}
        {item(
          7,
          <>
            <rect x="106" y="160" width="12" height="40" rx="3" fill="#fff6e6" />
            <rect x="102" y="198" width="20" height="6" rx="3" fill="#c9a37a" />
            <path d="M112 146 c6 6 4 14 0 14 s-6 -8 0 -14z" fill="#f5b041" className="ts-flame" />
          </>,
        )}
        {/* 다 차리면 노란 별이 반짝반짝 (완성!) */}
        {placed >= TABLE_ITEMS && (
          <g className="ts-sparkles">
            {TABLE_SPARKLES.map((p, i) => (
              <g key={i} transform={`translate(${p.x} ${p.y}) scale(${p.r})`}>
                <path className="ts-sparkle" d={SPARKLE_PATH} style={{ animationDelay: `${0.25 + i * 0.16}s, ${0.85 + i * 0.16}s` }} />
              </g>
            ))}
          </g>
        )}
      </svg>
    </div>
  );
}

/** 끝이 뾰족한 네 갈래 별 (반지름 1 기준, 변이 안으로 휘어 있다) */
const SPARKLE_PATH = "M0 -1 C0.1 -0.32 0.32 -0.1 1 0 C0.32 0.1 0.1 0.32 0 1 C-0.1 0.32 -0.32 0.1 -1 0 C-0.32 -0.1 -0.1 -0.32 0 -1Z";
/** 차린 식탁 둘레의 별 자리 (x, y, 크기) */
const TABLE_SPARKLES = [
  { x: 148, y: 136, r: 15 },
  { x: 330, y: 128, r: 11 },
  { x: 62, y: 176, r: 9 },
  { x: 424, y: 168, r: 14 },
  { x: 282, y: 84, r: 8 },
  { x: 196, y: 92, r: 10 },
  { x: 380, y: 262, r: 8 },
];
