import Link from "next/link";
import { Logo } from "./Logo";
import { SITE } from "@/lib/site";

const MENU: { label: string; href: string; strong?: boolean }[] = [
  { label: "쇼핑", href: "/" },
  { label: "장바구니", href: "/cart" },
  { label: "집 구경", href: "/homes" },
  { label: "주문 내역", href: "/me?tab=orders" },
  { label: "내 집 꾸미기", href: "/start" },
  { label: "북마크", href: "/me?tab=bookmarks" },
  { label: "내 보드", href: "/boards" },
  { label: "이용약관", href: "/terms" },
  { label: "제휴 문의", href: `mailto:${SITE.email}?subject=${encodeURIComponent("[제휴 문의]")}` },
  { label: "개인정보처리방침", href: "/privacy", strong: true },
];

const Chevron = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className="footer-chevron">
    <path d="M9 5l7 7-7 7" />
  </svg>
);

/** 바닥글 (오늘의집처럼 세 칸): 고객센터 카드 · 메뉴 · 서비스 정보 */
export function Footer() {
  return (
    <footer className="footer">
      <div className="footer-grid">
        <section className="footer-help" aria-label="고객센터">
          <a href={`mailto:${SITE.email}`} className="footer-help-title">
            고객센터 <Chevron />
          </a>
          <a href={`mailto:${SITE.email}`} className="footer-card">
            <span>
              <strong>이메일 문의</strong>
              <span className="footer-card-sub">{SITE.email}</span>
              <span className="footer-card-sub">24시간 접수 · 평일 순서대로 답변</span>
            </span>
            <Chevron />
          </a>
          <div className="footer-card static">
            <span>
              <strong>유선 상담 {SITE.phone}</strong>
              <span className="footer-card-sub">평일 10:00 – 18:00 · 주말·공휴일 휴무</span>
              <span className="footer-card-sub">시연용 번호라 실제로 연결되지 않아요</span>
            </span>
          </div>
        </section>

        <nav className="footer-menu" aria-label="바닥글 메뉴">
          {MENU.map((m) =>
            m.href.startsWith("mailto:") ? (
              <a key={m.label} href={m.href}>
                {m.label}
              </a>
            ) : (
              <Link key={m.label} href={m.href} className={m.strong ? "strong" : undefined}>
                {m.label}
              </Link>
            ),
          )}
        </nav>

        <section className="footer-about" aria-label="서비스 정보">
          {/* 버섯집 로고 + 이름, 그 옆에 한 줄 소개 (세로 가운데 정렬) */}
          <div className="footer-about-main">
            <span className="footer-brand">
              <Logo size={26} wordmark={false} />
              <strong>{SITE.name}</strong>
            </span>
            <span className="footer-tagline">{SITE.tagline}</span>
          </div>
          <p>
            상품 정보는 Amazon Reviews 2023 공개 데이터셋(연구용)과 조달청 나라장터 종합쇼핑몰 공공데이터를 바탕으로 해요. 집 구경 사진 일부는 Unsplash 작가가 제공했어요.
          </p>
          <p>
            {SITE.name}은 학습용 프로젝트로, 실제 판매·결제·배송이 이루어지지 않습니다. 화면에 보이는 가격·리뷰·주문 상태는 시연용이에요.
          </p>
          <p className="footer-copy">
            Copyright {SITE.since}. {SITE.englishName}. All rights reserved.
          </p>
        </section>
      </div>
    </footer>
  );
}
