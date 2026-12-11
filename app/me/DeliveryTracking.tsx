"use client";

import { useEffect, useState } from "react";
import type { Order } from "@/lib/orders";
import { CARRIER, trackingOf } from "@/lib/tracking";
import { OrderLines } from "@/components/OrderLines";

const time = (d: Date) =>
  `${d.getMonth() + 1}.${String(d.getDate()).padStart(2, "0")} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;

/** 접었을 때 보이는 상품 줄 수 */
const FOLDED_LINES = 1;

const clock = (d: Date) => d.toLocaleTimeString("ko-KR", { hour: "numeric", minute: "2-digit" });

/**
 * 배송 조회 (시연용 가짜 경로). 물류센터 → 허브 → 지역 터미널 → 우리 집 경로 위에 트럭이 지금 위치에 있고,
 * 아래에 이동 기록이 최신순으로 쌓인다. 배송 중에는 1초마다 트럭이 움직인다 (주문 목록은 마이페이지가 주기적으로 다시 읽는다)
 */
export function DeliveryTracking({ order, onClose }: { order: Order; onClose: () => void }) {
  const [now, setNow] = useState(() => Date.now());
  const moving = order.status === "SHIPPING";

  useEffect(() => {
    if (!moving) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [moving]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const t = trackingOf(order, now);
  const pct = `${(t.position * 100).toFixed(2)}%`;
  const [copied, setCopied] = useState(false);
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="picker-overlay checkout-overlay" role="presentation" onClick={onClose}>
      <section className="checkout-sheet tracking-sheet" role="dialog" aria-label="배송 조회" onClick={(e) => e.stopPropagation()}>
        <header className="checkout-bar">
          <h2>배송 조회</h2>
          <button type="button" className="picker-close" aria-label="닫기" onClick={onClose}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </header>

        <div className="checkout-body">
          {/* 무엇이 오는지 먼저. 상품이 많으면 접어 두어 배송 위치가 묻히지 않게 */}
          <section className="tracking-products">
            <OrderLines lines={expanded ? order.lines : order.lines.slice(0, FOLDED_LINES)} />
            {order.lines.length > FOLDED_LINES && (
              <button
                type="button"
                className={expanded ? "tracking-products-toggle open" : "tracking-products-toggle"}
                aria-expanded={expanded}
                onClick={() => setExpanded((v) => !v)}
              >
                {expanded ? "접기" : `상품 ${order.lines.length - FOLDED_LINES}개 더 보기`}
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M6 9l6 6 6-6" />
                </svg>
              </button>
            )}
          </section>

          <section className="tracking-hero">
            <p className={t.delivered ? "tracking-status done" : "tracking-status"}>{t.headline}</p>
            <p className="tracking-detail">{t.detail}</p>
            {t.eta && (
              <p className="tracking-eta">
                {t.delivered ? `${clock(t.eta)} 도착` : `오늘 ${clock(t.eta)}쯤 도착 예정`}
              </p>
            )}

            <div className="tracking-route" aria-label={`배송 경로, 지금 ${t.here || "출발 전"}`}>
              <div className="tracking-line">
                <span className="tracking-line-fill" style={{ width: pct }} />
              </div>
              {t.stops.map((s, i) => (
                <span
                  key={s.place}
                  className={[
                    "tracking-stop",
                    s.at <= t.position && t.progress > 0 ? "passed" : "",
                    i === 0 ? "first" : i === t.stops.length - 1 ? "last" : "",
                  ].join(" ")}
                  style={{ left: `${s.at * 100}%` }}
                >
                  <span className="tracking-dot" />
                  <span className="tracking-stop-name">{s.place}</span>
                </span>
              ))}
              {!t.delivered && t.progress > 0 && (
                <span className="tracking-truck" style={{ left: pct }} aria-hidden="true">
                  <svg viewBox="0 0 32 32">
                    <path d="M3 9.5h15v12H3zM18 13.5h5.5l4.5 4.6v3.4H18z" />
                    <circle cx="9" cy="23" r="2.6" />
                    <circle cx="23" cy="23" r="2.6" />
                  </svg>
                </span>
              )}
            </div>
          </section>

          <section className="checkout-block">
            <dl className="checkout-amounts">
              <div>
                <dt>택배사</dt>
                <dd>{CARRIER}</dd>
              </div>
              <div>
                <dt>운송장 번호</dt>
                <dd className="tracking-no">
                  {t.trackingNo}
                  <button
                    type="button"
                    className="link-button"
                    onClick={() => {
                      void navigator.clipboard?.writeText(t.trackingNo.replaceAll("-", ""));
                      setCopied(true);
                      setTimeout(() => setCopied(false), 1500);
                    }}
                  >
                    {copied ? "복사됨" : "복사"}
                  </button>
                </dd>
              </div>
            </dl>
          </section>

          <section className="checkout-block">
            <h3 className="checkout-block-title">배송 기록</h3>
            <ol className="tracking-events">
              {t.events.map((e, i) => (
                <li key={`${e.time.getTime()}-${e.text}`} className={i === 0 ? "now" : undefined}>
                  <span className="tracking-event-dot" />
                  <div>
                    <p className="tracking-event-text">{e.text}</p>
                    <p className="tracking-event-meta">
                      {time(e.time)} · {e.place}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <footer className="tracking-foot">시연용 배송 정보예요. 실제 택배사와 연결되어 있지 않아요.</footer>
      </section>
    </div>
  );
}
