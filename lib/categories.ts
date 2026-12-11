/**
 * 쇼핑 첫 화면의 큰 분류 (오늘의집 카테고리 줄처럼). 카탈로그의 세부 품목을 사람이 찾는 단위로 묶는다.
 * 대표 사진은 그 분류에서 가장 인기 있는 상품 사진을 쓴다 (따로 아이콘 그림을 두지 않는다)
 */
export interface CategoryGroup {
  key: string;
  label: string;
  categories: string[];
  /** 카테고리 페이지 위에 보여 줄 용도별 나눔 (예: 의자 → 책상용 · 식탁용 · 스툴) */
  subs?: CategorySub[];
}

export interface CategorySub {
  label: string;
  categories: string[];
  /** 같이 보면 좋은 카테고리 (예: 책상용 의자 → 책상) */
  pair?: { label: string; href: string };
}

export const CATEGORY_GROUPS: CategoryGroup[] = [
  { key: "living", label: "소파·거실", categories: ["Sofas", "Accent Chairs", "Coffee Tables", "TV Stands"] },
  { key: "bedroom", label: "침실 가구", categories: ["Beds", "Mattresses", "Wardrobes", "Dressers", "Nightstands", "Vanities"] },
  { key: "desk", label: "책상", categories: ["Desks"] },
  { key: "dining", label: "식탁", categories: ["Tables", "Table & Chair Sets", "Table Benches"] },
  {
    key: "chair",
    label: "의자",
    categories: ["Desk Chairs", "Chairs", "Stools"],
    subs: [
      { label: "책상용 의자", categories: ["Desk Chairs"], pair: { label: "어울리는 책상 보기", href: "/category/desk" } },
      { label: "식탁 의자", categories: ["Chairs"], pair: { label: "어울리는 식탁 보기", href: "/category/dining" } },
      { label: "스툴", categories: ["Stools"] },
    ],
  },
  { key: "storage", label: "수납·선반", categories: ["Bookcases", "Shoe Cabinets", "Floating Shelves", "Buffets & Sideboards", "Bookends"] },
  {
    key: "bedding",
    label: "침구",
    categories: ["Comforter Sets", "Duvet Cover Sets", "Quilt Sets", "Throws", "Pillows", "Throw Pillow Covers"],
  },
  { key: "rug", label: "러그·커튼", categories: ["Area Rugs", "Curtains"] },
  {
    key: "decor",
    label: "데코·식물",
    categories: ["Artificial Plants", "Vases", "Candleholders", "Wall Art", "Picture Frames"],
  },
  { key: "mirror", label: "거울·시계", categories: ["Wall Mirrors", "Wall Clocks", "Desk Clocks"] },
  { key: "lighting", label: "조명", categories: ["Ceiling Lights", "String Lights"] },
  {
    key: "tableware",
    label: "그릇·식기",
    categories: [
      "Dinnerware",
      "Serveware",
      "Serving Sets",
      "Servers",
      "Serveware Accessories",
      "Serving Utensils",
      "Bread & Serving Baskets",
      "Cream & Sugar",
      "Condiment Squeeze Bottles",
      "Egg Cups",
      "Teapots & Coffee Servers",
    ],
  },
  {
    key: "glass",
    label: "컵·잔",
    categories: [
      "Cups, Mugs, & Saucers",
      "Tumblers & Water Glasses",
      "Wine & Champagne Glasses",
      "Beer Glasses",
      "Beer Mugs & Steins",
      "Cocktail Drinkware",
      "Drinking Jars",
      "Goblets & Chalices",
      "Growlers",
      "Iced Tea Glasses",
      "Liqueur & Spirits Glasses",
      "Mixed Drinkware Sets",
      "Sake Sets",
    ],
  },
  {
    key: "cutlery",
    label: "수저·커트러리",
    categories: ["Flatware Sets", "Forks", "Knives", "Spoons", "Chopsticks", "Chopstick & Cutlery Rests"],
  },
  { key: "linen", label: "테이블 패브릭", categories: ["Tablecloths", "Table Runners", "Place Mats", "Cloth Napkins"] },
];

export const groupOf = (key: string | null | undefined) => CATEGORY_GROUPS.find((g) => g.key === key) ?? null;

/**
 * 공간으로 나눈 품목 (상품 목록의 "품목" 필터: 공간을 고르면 그 공간의 품목을 체크해 고른다).
 * 한 품목이 여러 공간에 들어갈 수 있다 (러그·커튼은 거실과 침실 모두)
 */
export interface Space {
  key: string;
  label: string;
  categories: string[];
}

export const SPACES: Space[] = [
  {
    key: "living",
    label: "거실",
    categories: ["Sofas", "Accent Chairs", "Coffee Tables", "TV Stands", "Area Rugs", "Curtains", "Ceiling Lights", "Floating Shelves"],
  },
  {
    key: "bedroom",
    label: "침실·방",
    categories: [
      "Beds",
      "Mattresses",
      "Wardrobes",
      "Dressers",
      "Nightstands",
      "Vanities",
      "Comforter Sets",
      "Duvet Cover Sets",
      "Quilt Sets",
      "Throws",
      "Pillows",
      "Throw Pillow Covers",
      "Area Rugs",
      "Curtains",
    ],
  },
  { key: "study", label: "서재·작업", categories: ["Desks", "Desk Chairs", "Bookcases", "Floating Shelves", "Bookends", "Desk Clocks"] },
  {
    key: "dining",
    label: "주방·다이닝",
    categories: [
      "Tables",
      "Chairs",
      "Stools",
      "Table & Chair Sets",
      "Table Benches",
      "Buffets & Sideboards",
      "Servers",
      "Dinnerware",
      "Serveware",
      "Cups, Mugs, & Saucers",
      "Tumblers & Water Glasses",
      "Wine & Champagne Glasses",
      "Flatware Sets",
      "Teapots & Coffee Servers",
      "Tablecloths",
      "Table Runners",
      "Place Mats",
    ],
  },
  { key: "entry", label: "현관·수납", categories: ["Shoe Cabinets", "Bookcases", "Floating Shelves", "Wall Mirrors"] },
  {
    key: "decor",
    label: "데코·조명",
    categories: [
      "Wall Art",
      "Picture Frames",
      "Wall Mirrors",
      "Wall Clocks",
      "Vases",
      "Candleholders",
      "Artificial Plants",
      "String Lights",
      "Ceiling Lights",
    ],
  },
];

/** 모든 품목 (어느 공간에도 없는 세부 식기류까지) — 주소로 온 값을 검사할 때 */
/** 품목 하나의 목록 주소: 그 품목이 든 분류 페이지에서 그 품목만 골라 둔 상태 (분류에 없으면 전체 상품에서) */
export function categoryHref(category: string): string {
  const group = CATEGORY_GROUPS.find((g) => g.categories.includes(category));
  const cats = encodeURIComponent(category);
  return group ? `/category/${group.key}?cats=${cats}` : `/?cats=${cats}`;
}

export const ALL_CATEGORIES: string[] = Array.from(new Set(CATEGORY_GROUPS.flatMap((g) => g.categories)));
