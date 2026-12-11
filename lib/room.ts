import { api, query } from "./api";

/** 공간 사진 분석 (파이썬 워커가 비동기로 처리) */
export type AnalysisStatus = "PENDING" | "PROCESSING" | "DONE" | "FAILED";

export interface RoomFurniture {
  category: string;
  colors: string[];
  finishes: string[];
  materials: string[];
  /** 사진 속 위치 [x0, y0, x1, y1] (0~1). 대략적인 추정이라 화면에 그리지 않는다 */
  box?: number[] | null;
  /** 어느 사진에서 찾았는지: room(우리 방) / mood(분위기 사진). 예전 분석은 null */
  source?: "room" | "mood" | null;
}

export interface RoomProfile {
  styles: string[];
  colors: string[];
  finishes: string[];
  materials: string[];
  accentColors: string[];
  furniture: RoomFurniture[];
}

export interface RoomAnalysis {
  analysisId: string;
  status: AnalysisStatus;
  profile: RoomProfile | null;
  failureReason: string | null;
  /** 분위기(추구미) 사진을 함께 올렸는지 */
  hasMoodPhoto?: boolean;
  /** "더 찾아 줘"를 했지만 사진에서 못 찾은 품목 */
  missedFinds?: string[];
  /** 무슨 공간인지 (LIVING …)와 화면 이름 (거실 …). 고르지 않았으면 없다 */
  space?: string | null;
  spaceLabel?: string | null;
  roomFor?: RoomFor | null;
}

export type PriceTier = "BUDGET" | "MID_RANGE" | "PREMIUM" | "LUXURY";

export interface Item {
  itemId: string;
  /** 누구용 상품: ADULT / KIDS / BABY (아이·아기 방 안내에 쓴다) */
  audience?: string;
  name: string;
  category: string;
  imageUrl: string | null;
  score: number;
  reasons: string[];
  hiddenGem: boolean;
  ratingCount: number;
  priceTier: PriceTier | null;
  /** 판매가 (시연용 원화). 모르면 null */
  priceKrw?: number | null;
  /** true 면 원본 가격이 없어 품목 중앙값으로 정한 예상가 */
  priceEstimated?: boolean;
}

/** 12,300 → "12,300원" */
export const won = (krw: number) => `${krw.toLocaleString("ko-KR")}원`;

export interface SetPiece {
  category: string;
  pick: Item;
  alternatives: Item[];
}

export interface RoomSet {
  recommendationId: string;
  modelVersion: string;
  analysisId: string;
  center: Item;
  centerAlternatives: Item[];
  anyPrice: SetPiece[];
  more: SetPiece[];
  samePriceCenter: Item | null;
  samePriceUsesOtherCenter: boolean;
  samePrice: SetPiece[];
  samePriceMore: SetPiece[];
}

/** 누구의 방인지: 어른 방에는 아이·아기 상품을 넣지 않는다 */
export type RoomFor = "adult" | "kids" | "baby";

export function requestAnalysis(
  room: File,
  mood?: File | null,
  info?: { space?: string; roomFor?: RoomFor },
): Promise<RoomAnalysis> {
  const form = new FormData();
  form.append("roomPhoto", room);
  if (mood) form.append("moodPhoto", mood);
  // 무슨 공간인지 · 누가 쓰는지 (분석에 함께 저장돼 "내 공간"에서 다시 볼 수 있다)
  if (info?.space) form.append("space", info.space);
  if (info?.roomFor) form.append("roomFor", info.roomFor);
  return api.upload<RoomAnalysis>("/api/v1/room-analyses", form);
}

export const getAnalysis = (id: string) => api.get<RoomAnalysis>(`/api/v1/room-analyses/${encodeURIComponent(id)}`);

/** 상품과 비슷한 상품 (같은 품목, 사진이 닮은 순) */
export const similarProducts = (itemId: string, roomFor?: RoomFor, limit = 12) =>
  api.get<{ category: string; items: Item[] }>(
    `/api/v1/products/${encodeURIComponent(itemId)}/similar?${query({ limit: String(limit), ...(roomFor ? { roomFor } : {}) })}`,
  );

/** centerProduct: 사용자가 고른 중심 상품. 주면 그 상품을 중심으로 세트를 만든다 */
export const getRoomSet = (id: string, roomFor: RoomFor, centerProduct?: string) =>
  api.get<RoomSet>(
    `/api/v1/room-analyses/${encodeURIComponent(id)}/set?${query({
      roomFor,
      ...(centerProduct ? { centerProduct } : {}),
    })}`,
  );

export interface CategoryItems {
  category: string;
  items: Item[];
}

/** 추구미 사진 속 그 품목 가구와 닮은 상품 (닮은 순) */
export const similarToMoodPiece = (id: string, category: string, roomFor: RoomFor) =>
  api.get<CategoryItems>(
    `/api/v1/room-analyses/${encodeURIComponent(id)}/mood-pieces/similar?${query({ category, roomFor, limit: "12" })}`,
  );

/** 내 방에 어울리는 그 품목 상품 (어울리는 순) */
export const recommendForRoom = (id: string, category: string, roomFor: RoomFor) =>
  api.get<CategoryItems>(
    `/api/v1/room-analyses/${encodeURIComponent(id)}/recommendations?${query({ category, roomFor, limit: "12" })}`,
  );

/** 함께 둘 품목이 정해진 품목 (중심 가구로 고를 수 있는 품목) */
export const anchorCategories = () => api.get<string[]>("/api/v1/categories/anchors");

// ── 상품 상세 ──

export interface ProductDetail {
  itemId: string;
  name: string;
  category: string;
  imageUrl: string | null;
  ratingCount: number;
  priceTier: PriceTier | null;
  brand: string | null;
  styles: string[];
  colors: string[];
  materials: string[];
  finishes: string[];
  audience: "ADULT" | "KIDS" | "BABY";
  priceKrw?: number | null;
  priceEstimated?: boolean;
  /** 상품 설명에서 뽑은 크기·수납·조립 (없으면 null) */
  spec?: ProductSpecInfo | null;
}

export interface ProductSpecInfo {
  widthCm: number | null;
  depthCm: number | null;
  heightCm: number | null;
  drawers: number | null;
  shelves: number | null;
  doors: number | null;
  seats: number | null;
  assembly: "none" | "easy" | "hard" | null;
}

export const getProduct = (itemId: string) => api.get<ProductDetail>(`/api/v1/products/${encodeURIComponent(itemId)}`);

interface Recommendation {
  recommendationId: string;
  groups: { category: string; items: Item[] }[];
}

/** 방 사진 없이 상품만으로: 이 상품과 함께 둘 품목마다 어울리는 상품 */
export const recommendWith = (anchorItemId: string, roomFor: RoomFor) =>
  api.post<Recommendation>("/api/v1/recommendations", { anchorItemId, topN: 4, roomFor });

/** 상품 상세 주소. 방 분석에서 들어왔으면 그 방 기준으로 어울리는 조합을 보여 준다 */
export function productHref(itemId: string, room?: string, roomFor?: RoomFor) {
  const q = new URLSearchParams();
  if (room) q.set("room", room);
  if (roomFor && roomFor !== "adult") q.set("for", roomFor);
  const s = q.toString();
  return `/products/${encodeURIComponent(itemId)}${s ? `?${s}` : ""}`;
}

// ── 화면 표시용 이름 ──

const CATEGORY_KO: Record<string, string> = {
  // 침실·서재
  Beds: "침대",
  Nightstands: "협탁",
  Dressers: "서랍장",
  Vanities: "화장대",
  Desks: "책상",
  "Desk Chairs": "책상 의자",
  Bookcases: "책장",
  "Floating Shelves": "벽 선반",
  Bookends: "북엔드",
  Mattresses: "매트리스",
  Wardrobes: "옷장",
  "Shoe Cabinets": "신발장",
  // 거실
  Sofas: "소파",
  "Accent Chairs": "1인 소파·라운지 체어",
  "Coffee Tables": "거실 테이블",
  "TV Stands": "TV 거실장",
  "Ceiling Lights": "천장 조명",
  Stools: "스툴",
  Pillows: "베개",
  // 침구
  "Duvet Cover Sets": "이불 커버",
  "Comforter Sets": "이불",
  "Quilt Sets": "퀼트 이불",
  Throws: "블랭킷",
  "Throw Pillow Covers": "쿠션 커버",
  // 소품
  "Wall Art": "벽 그림",
  "Wall Mirrors": "벽 거울",
  "Wall Clocks": "벽시계",
  "Desk Clocks": "탁상시계",
  "String Lights": "줄 조명",
  "Picture Frames": "액자",
  Candleholders: "캔들 홀더",
  Vases: "화병",
  Curtains: "커튼",
  "Area Rugs": "러그",
  "Artificial Plants": "조화",
  // 다이닝
  Tables: "식탁",
  Chairs: "의자",
  "Table & Chair Sets": "식탁 세트",
  "Table Benches": "식탁 벤치",
  "Buffets & Sideboards": "수납장",
  Servers: "서빙 카트",
  Tablecloths: "식탁보",
  "Table Runners": "테이블 러너",
  "Place Mats": "식탁 매트",
  "Cloth Napkins": "천 냅킨",
  Dinnerware: "식기",
  Serveware: "서빙 그릇",
  "Serving Sets": "서빙 세트",
  "Flatware Sets": "커트러리 세트",
  "Cups, Mugs, & Saucers": "컵·머그",
  "Tumblers & Water Glasses": "물컵",
  "Wine & Champagne Glasses": "와인잔",
  "Teapots & Coffee Servers": "티팟·커피 서버",
  "Beer Glasses": "맥주잔",
  "Beer Mugs & Steins": "맥주 머그",
  "Bread & Serving Baskets": "빵 바구니",
  "Chopstick & Cutlery Rests": "수저 받침",
  Chopsticks: "젓가락",
  "Cocktail Drinkware": "칵테일잔",
  "Condiment Squeeze Bottles": "소스 통",
  "Cream & Sugar": "크림·설탕 용기",
  "Drinking Jars": "유리병 컵",
  "Egg Cups": "에그컵",
  Forks: "포크",
  Knives: "나이프",
  Spoons: "숟가락",
  "Goblets & Chalices": "고블릿잔",
  Growlers: "그라울러",
  "Iced Tea Glasses": "아이스티잔",
  "Liqueur & Spirits Glasses": "리큐어잔",
  "Mixed Drinkware Sets": "잔 세트",
  "Sake Sets": "사케 세트",
  "Serveware Accessories": "서빙 소품",
  "Serving Utensils": "서빙 도구",
};

/** 검색에서 같은 품목으로 찾을 다른 말 */
const CATEGORY_ALIASES: Record<string, string[]> = {
  Beds: ["베드", "침대 프레임"],
  Sofas: ["쇼파", "카우치"],
  Wardrobes: ["장롱", "붙박이장"],
  "Coffee Tables": ["소파 테이블", "좌식 테이블"],
  "TV Stands": ["거실장", "티비장", "TV장"],
  "Ceiling Lights": ["조명", "LED", "방등", "거실등"],
  Mattresses: ["토퍼"],
  "Area Rugs": ["카펫", "러그", "매트"],
  "Desk Chairs": ["사무용 의자", "컴퓨터 의자", "의자"],
  Chairs: ["식탁 의자", "다이닝 의자"],
  Desks: ["데스크", "컴퓨터 책상"],
  Bookcases: ["선반", "책꽂이"],
  "Buffets & Sideboards": ["찬장", "사이드보드"],
  Curtains: ["커텐", "블라인드"],
  "Comforter Sets": ["이불 세트"],
  "Throw Pillow Covers": ["쿠션"],
  "Wall Art": ["그림", "포스터", "액자"],
  Dinnerware: ["그릇", "접시", "식기 세트"],
  "Flatware Sets": ["수저", "포크", "나이프", "커트러리"],
  Tables: ["테이블", "다이닝 테이블"],
  Nightstands: ["사이드 테이블", "침대 협탁"],
};

/** 검색어로 품목 찾기 (한글 이름·다른 말·영문 이름). 앞에서부터 맞을수록 먼저 */
export function searchCategories(query: string, categories: string[]): string[] {
  const q = query.trim().toLowerCase().replace(/\s+/g, "");
  if (!q) return [];
  const score = (c: string) => {
    const names = [categoryName(c), ...(CATEGORY_ALIASES[c] ?? []), c].map((n) => n.toLowerCase().replace(/\s+/g, ""));
    const best = Math.min(...names.map((n) => (n.startsWith(q) ? 0 : n.includes(q) ? 1 : 9)));
    return best;
  };
  return categories
    .map((c) => [c, score(c)] as const)
    .filter(([, s]) => s < 9)
    .sort((a, b) => a[1] - b[1])
    .map(([c]) => c);
}

export const categoryName = (category: string) => CATEGORY_KO[category] ?? category;

/** 브랜드 페이지 주소 */
export const brandHref = (brand: string) => `/brand/${encodeURIComponent(brand)}`;

/** 태그 페이지 (/tag/Contemporary): 상품 상세의 태그 칩을 누르면 온다 */
export const tagHref = (tag: string) => `/tag/${encodeURIComponent(tag)}`;

/** 분석 태그(스타일·색·마감·소재)의 한글 이름. 표준 값 목록은 interior-data/scripts/pilot_vision.py */
const TAG_KO: Record<string, string> = {
  // 스타일
  Modern: "모던",
  Contemporary: "컨템포러리",
  "Mid-Century Modern": "미드센추리",
  Minimalist: "미니멀",
  Classic: "클래식",
  Traditional: "트래디셔널",
  Transitional: "트랜지셔널",
  Farmhouse: "팜하우스",
  Industrial: "인더스트리얼",
  Vintage: "빈티지",
  Bohemian: "보헤미안",
  Asian: "아시안",
  "Art Deco": "아르데코",
  "French Country": "프렌치 컨트리",
  Casual: "캐주얼",
  // 색
  White: "화이트",
  Black: "블랙",
  Gray: "그레이",
  Silver: "실버",
  Gold: "골드",
  Brown: "브라운",
  Beige: "베이지",
  Blue: "블루",
  Green: "그린",
  Red: "레드",
  Pink: "핑크",
  Yellow: "옐로",
  Orange: "오렌지",
  Purple: "퍼플",
  Clear: "투명",
  Multicolor: "여러 색",
  // 마감
  "Light Wood": "밝은 원목",
  "Medium Wood": "중간 톤 원목",
  "Dark Wood": "어두운 원목",
  Matte: "무광",
  Glossy: "유광",
  Metallic: "메탈릭",
  Distressed: "빈티지 가공",
  // 소재
  "Stainless Steel": "스테인리스",
  Steel: "스틸",
  Iron: "철제",
  Aluminum: "알루미늄",
  Brass: "황동",
  Copper: "구리",
  Metal: "메탈",
  Glass: "유리",
  Crystal: "크리스털",
  Porcelain: "자기",
  Stoneware: "석기",
  Ceramic: "세라믹",
  Stone: "스톤",
  Melamine: "멜라민",
  Bamboo: "대나무",
  "Natural Fiber": "천연 섬유",
  Wood: "원목",
  Silicone: "실리콘",
  Leather: "가죽",
  Plastic: "플라스틱",
  Cotton: "면",
  Linen: "린넨",
  Polyester: "폴리에스터",
  Fabric: "패브릭",
  Paper: "종이",
};

export const tagName = (tag: string) => TAG_KO[tag] ?? tag;

export const priceTierName: Record<PriceTier, string> = {
  BUDGET: "가성비",
  MID_RANGE: "중간 가격",
  PREMIUM: "프리미엄",
  LUXURY: "고가",
};

export const roomForName: Record<RoomFor, string> = { adult: "어른 방", kids: "아이 방", baby: "아기 방" };

/** 방금 올린 사진 (브라우저 안 주소). 바로 보여 주려고 들고 있고, 새로고침하면 사라져서 그때는 서버 사진을 쓴다 */
const previews = new Map<string, { room: string; mood?: string }>();
export const rememberPreview = (analysisId: string, room: string, mood?: string) => previews.set(analysisId, { room, mood });
export const previewOf = (analysisId: string) => previews.get(analysisId);

/** 결과 화면에 그릴 사진 주소. 방금 올린 사진이 있으면 그것을, 없으면(새로고침) 서버에 저장된 사진을 쓴다 */
export function photoUrl(analysis: RoomAnalysis, kind: "room" | "mood"): string | null {
  const local = previews.get(analysis.analysisId)?.[kind];
  if (local) return local;
  if (kind === "mood" && !analysis.hasMoodPhoto) return null;
  return `/api/v1/room-analyses/${encodeURIComponent(analysis.analysisId)}/photos/${kind}`;
}

/**
 * 시작 화면에서 "맞춤 아이템 보기"를 누르면 업로드를 기다리지 않고 바로 /rooms/new 로 넘어간다.
 * 업로드 약속(Promise)은 여기 잠시 두고, /rooms/new 가 받아서 끝나면 결과 주소로 바꾼다.
 * (같은 탭 안 화면 이동에서만 유지된다. 새로고침하면 없어지고 /start 로 돌아간다.)
 */
type PendingAnalysis = { promise: Promise<RoomAnalysis>; roomFor: RoomFor; retry: () => PendingAnalysis };
let pendingAnalysis: PendingAnalysis | null = null;

function upload(room: File, mood: File | null, info: { space?: string; roomFor: RoomFor }): PendingAnalysis {
  const promise = requestAnalysis(room, mood, info).then((analysis) => {
    rememberPreview(analysis.analysisId, URL.createObjectURL(room), mood ? URL.createObjectURL(mood) : undefined);
    return analysis;
  });
  promise.catch(() => undefined);
  return { promise, roomFor: info.roomFor, retry: () => upload(room, mood, info) };
}

export function startAnalysis(room: File, mood: File | null, info: { space?: string; roomFor: RoomFor }): void {
  pendingAnalysis = upload(room, mood, info);
}

export function takePendingAnalysis(): PendingAnalysis | null {
  const pending = pendingAnalysis;
  pendingAnalysis = null;
  return pending;
}
