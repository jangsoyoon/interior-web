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
}

const SLIDES: Slide[] = [
  {
    key: "start",
    eyebrow: "THE ROOM EDIT",
    title: ["내 방에,", "내 취향을 더해요."],
    text: "내 방과 추구미 사진을 올리면 공간에 어울리는 가구를 골라 드려요.",
    cta: "내 방 사진으로 추천받기",
    href: "/start",
    categories: ["Beds", "Nightstands", "Dressers"],
    tone: "cream",
  },
  {
    key: "living",
    eyebrow: "NEW · 국산 가구",
    title: ["거실을 채우는", "소파와 테이블"],
    text: "조달청 나라장터의 국내 제조 가구를 실제 계약가로 만나 보세요.",
    cta: "소파·거실 보기",
    href: "/category/living",
    categories: ["Sofas", "Coffee Tables", "TV Stands"],
    tone: "mint",
  },
  {
    key: "bedding",
    eyebrow: "WINTER BEDDING",
    title: ["포근한 겨울,", "침구부터 바꿔요"],
    text: "이불·블랭킷·쿠션 커버로 방 분위기를 가장 쉽게 바꿀 수 있어요.",
    cta: "침구 보러 가기",
    href: "/category/bedding",
    categories: ["Comforter Sets", "Throws", "Duvet Cover Sets"],
    tone: "rose",
  },
  {
    key: "dining",
    eyebrow: "TABLE STYLING",
    title: ["식탁 위의", "작은 변화"],
    text: "그릇과 잔, 테이블 러너만 바꿔도 식사 시간이 달라져요.",
    cta: "그릇·식기 보기",
    href: "/category/tableware",
    categories: ["Dinnerware", "Serveware", "Table Runners"],
    tone: "sand",
  },
];

const INTERVAL_MS = 5500;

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
    const timer = window.setTimeout(() => go(index + 1), INTERVAL_MS);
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
            <div className="mhero-text">
              <p className="eyebrow-lg">{slide.eyebrow}</p>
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
              <span style={{ animationDuration: `${INTERVAL_MS}ms` }} />
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
