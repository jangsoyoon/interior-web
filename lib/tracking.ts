import type { Order } from "./orders";

/**
 * 배송 조회 (시연용 가짜 데이터). 실제 택배 연동이 없어서, 주문의 진짜 시각(주문·배송 시작·배송 완료)을 뼈대로
 * 허브 이동 기록을 만들어 낸다. 같은 주문은 늘 같은 택배 번호·경로가 나온다 (주문 번호로 정한다).
 * 서버의 시연 배송 일정(interior.demo-fulfillment: 배송 시작 2분 → 완료 5분)에 맞춰, 배송 시작 뒤 3분을 이동 시간으로 잡는다
 */

const SHIP_TO_DELIVER_MS = 3 * 60_000;
const PREPARE_AFTER_MS = 30_000;

export const CARRIER = "룸메이트 택배";

const DISTRICTS = ["마포", "성동", "송파", "강남", "용산", "서대문", "노원", "관악", "광진", "영등포"];

export interface TrackingStop {
  /** 지도 위에 찍는 지점 이름 */
  place: string;
  /** 경로 위 위치 (0 출발 ~ 1 도착) */
  at: number;
}

/**
 * 지점마다 도착·출발 시각(배송 시간 비율). 그 사이에는 트럭이 지점에 멈춰 있고(분류·상차),
 * 출발하면 다음 지점까지 일정한 속도로 간다. 기록(legs)과 같은 시각을 써서 트럭 위치와 기록이 어긋나지 않게
 */
const ROUTE = [
  { at: 0, arrive: 0, depart: 0.18 },
  { at: 0.48, arrive: 0.42, depart: 0.55 },
  { at: 0.72, arrive: 0.72, depart: 0.86 },
  { at: 1, arrive: 1, depart: 1 },
];

/** 시간 비율 → 경로 위 위치 */
function positionAt(time: number): number {
  for (let i = 0; i < ROUTE.length - 1; i++) {
    const here = ROUTE[i], next = ROUTE[i + 1];
    if (time <= here.depart) return here.at; // 지점에 머무는 중
    if (time < next.arrive) return here.at + ((time - here.depart) / (next.arrive - here.depart)) * (next.at - here.at);
  }
  return 1;
}

export interface TrackingEvent {
  time: Date;
  place: string;
  text: string;
}

export interface Tracking {
  trackingNo: string;
  stops: TrackingStop[];
  /** 지나간 기록 (최신이 앞) */
  events: TrackingEvent[];
  /** 배송 시간 진행 비율: 0 ~ 1. 배송 시작 전이면 0 */
  progress: number;
  /** 트럭의 경로 위 위치: 0 ~ 1 (지점에서는 멈춰 있다) */
  position: number;
  /** 지금 상태 (배송중·배송 출발…)와 가장 최근 기록 */
  headline: string;
  detail: string;
  /** 지금 있는 곳 (가장 최근 기록의 장소) */
  here: string;
  /** 도착(예정) 시각. 배송 시작 전이면 null */
  eta: Date | null;
  delivered: boolean;
}

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

export function trackingOf(order: Order, now: number = Date.now()): Tracking {
  const h = hash(order.orderId);
  const district = DISTRICTS[h % DISTRICTS.length];
  const trackingNo = String(5000_0000_0000 + (h % 1_0000_0000) * 37).padStart(12, "0").replace(/(\d{4})(\d{4})(\d{4})/, "$1-$2-$3");

  // 경로: 물류센터 → 간선 허브 → 지역 터미널 → 우리 집. 각 구간의 이동 기록
  const legs = [
    { at: 0, place: "이천 물류센터", text: "상품을 택배사에 넘겼어요 (집하)" },
    { at: 0.18, place: "이천 물류센터", text: "간선 차량에 실려 허브로 출발했어요" },
    { at: 0.42, place: "대전 중앙 HUB", text: "허브 터미널에 도착해 분류 중이에요" },
    { at: 0.55, place: "대전 중앙 HUB", text: "서울 방면으로 출발했어요" },
    { at: 0.72, place: `서울 ${district} 터미널`, text: "배송 지역 터미널에 도착했어요" },
    { at: 0.86, place: `서울 ${district}`, text: "배송 기사님이 출발했어요. 오늘 도착해요" },
    { at: 1, place: "우리 집", text: "문 앞에 놓았어요. 배송이 끝났어요" },
  ];
  const stops: TrackingStop[] = [
    { place: "이천 물류센터", at: 0 },
    { place: "대전 HUB", at: ROUTE[1].at },
    { place: `${district} 터미널`, at: ROUTE[2].at },
    { place: "우리 집", at: 1 },
  ];

  const placed = Date.parse(order.placedAt);
  const events: TrackingEvent[] = [{ time: new Date(placed), place: "룸메이트", text: "결제가 끝나 주문이 접수됐어요" }];
  if (order.status !== "PLACED" && order.status !== "CANCELLED") {
    events.push({ time: new Date(placed + PREPARE_AFTER_MS), place: "이천 물류센터", text: "상품을 포장하고 있어요" });
  }
  if (order.status === "CANCELLED") {
    return {
      trackingNo, stops, progress: 0, position: 0, eta: null, delivered: false,
      events: [{ time: new Date(order.cancelledAt ?? placed), place: "룸메이트", text: "주문이 취소됐어요" }, ...events.reverse()],
      headline: "주문 취소", detail: "취소된 주문은 배송되지 않아요", here: "",
    };
  }

  const shipped = order.shippedAt ? Date.parse(order.shippedAt) : null;
  if (shipped === null) {
    return {
      trackingNo, stops, progress: 0, position: 0, eta: null, delivered: false,
      events: events.reverse(),
      headline: order.status === "PREPARING" ? "상품 준비중" : "주문 완료",
      detail: order.status === "PREPARING" ? "물류센터에서 상품을 포장하고 있어요" : "곧 상품 준비를 시작해요",
      here: order.status === "PREPARING" ? "이천 물류센터" : "",
    };
  }

  const delivered = order.status === "DELIVERED";
  const end = delivered && order.deliveredAt ? Date.parse(order.deliveredAt) : shipped + SHIP_TO_DELIVER_MS;
  const span = Math.max(end - shipped, 1);
  // 서버가 아직 배송 완료로 넘기기 전이면 마지막 구간(문 앞) 직전에서 멈춘다
  const progress = delivered ? 1 : Math.min(Math.max((now - shipped) / span, 0), 0.97);
  for (const leg of legs) {
    if (leg.at === 1 ? delivered : leg.at <= progress) events.push({ time: new Date(shipped + span * leg.at), place: leg.place, text: leg.text });
  }
  const last = events[events.length - 1];
  return {
    trackingNo, stops, progress, position: delivered ? 1 : positionAt(progress), eta: new Date(end), delivered,
    events: events.reverse(),
    headline: delivered ? "배송 완료" : progress >= 0.86 ? "배송 출발" : "배송중",
    detail: last.text,
    here: last.place,
  };
}
