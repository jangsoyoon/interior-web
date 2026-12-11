"use client";

import { useEffect } from "react";

/**
 * 스크롤해서 화면에 들어온 .reveal 요소에 .shown 을 붙인다 (아래에서 살짝 올라오며 나타남).
 * 움직임 줄이기 설정이면 바로 보이게 둔다 (CSS 에서 처리). deps 가 바뀌면 새로 생긴 요소도 다시 찾는다
 */
export function useReveal(deps: unknown[] = []) {
  useEffect(() => {
    const targets = Array.from(document.querySelectorAll<HTMLElement>(".reveal:not(.shown)"));
    if (!("IntersectionObserver" in window)) {
      targets.forEach((t) => t.classList.add("shown"));
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.classList.add("shown");
            observer.unobserve(e.target);
          }
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 },
    );
    targets.forEach((t) => observer.observe(t));
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}
