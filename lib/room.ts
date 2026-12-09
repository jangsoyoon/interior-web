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
}

export type PriceTier = "BUDGET" | "MID_RANGE" | "PREMIUM" | "LUXURY";

export interface Item {
  itemId: string;
  name: string;
  category: string;
  imageUrl: string | null;
  score: number;
  reasons: string[];
  hiddenGem: boolean;
  ratingCount: number;
  priceTier: PriceTier | null;
}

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

export function requestAnalysis(room: File, mood?: File | null): Promise<RoomAnalysis> {
  const form = new FormData();
  form.append("roomPhoto", room);
  if (mood) form.append("moodPhoto", mood);
  return api.upload<RoomAnalysis>("/api/v1/room-analyses", form);
}

export const getAnalysis = (id: string) => api.get<RoomAnalysis>(`/api/v1/room-analyses/${encodeURIComponent(id)}`);

/** fromMood: 추구미 사진 속 가구를 따를 품목 (영문 품목명). 나머지 품목은 내 방 가구에 맞춘다 */
export const getRoomSet = (id: string, roomFor: RoomFor, fromMood: string[] = [], center?: string) =>
  api.get<RoomSet>(
    `/api/v1/room-analyses/${encodeURIComponent(id)}/set?${query({
      roomFor,
      ...(center ? { center } : {}),
      ...(fromMood.length > 0 ? { fromMood: fromMood.join(",") } : {}),
    })}`,
  );

// ── 보드에 담기 ──

interface BoardSummary {
  boardId: string;
  kind: "HOME" | "INSPIRATION";
  title: string;
}

/** 첫 "우리 집" 보드에 담는다. 없으면 만든다. @return 담은 보드 이름 */
export async function saveToHomeBoard(itemId: string, analysisId: string): Promise<string> {
  const boards = await api.get<BoardSummary[]>("/api/v1/me/boards");
  const home =
    boards.find((b) => b.kind === "HOME") ?? (await api.post<BoardSummary>("/api/v1/me/boards", { kind: "HOME", title: "우리 집" }));
  await api.post(`/api/v1/me/boards/${home.boardId}/pins`, { itemId, analysisId });
  return home.title;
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
};

export const categoryName = (category: string) => CATEGORY_KO[category] ?? category;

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

/** 분석 화면에서 방금 올린 사진을 다시 보여 주려고 (서버에 다시 묻지 않음). 새로고침하면 사라진다 */
const previews = new Map<string, { room: string; mood?: string }>();
export const rememberPreview = (analysisId: string, room: string, mood?: string) => previews.set(analysisId, { room, mood });
export const previewOf = (analysisId: string) => previews.get(analysisId);
