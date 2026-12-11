import { api } from "./api";
import type { Item, RoomAnalysis } from "./room";

/**
 * 보드 API (interior-recommender /api/v1/me/boards, /api/v1/boards).
 * - 우리 집(HOME): 마음에 든 상품을 담는다
 * - 추구미(INSPIRATION): 상품도 담고, 좋아하는 인테리어 사진을 올려 사진 속 가구와 닮은 상품을 찾는다
 * 보드는 기본 비공개, 주인이 공개로 바꿀 수 있다
 */

export type BoardKind = "HOME" | "INSPIRATION";
export type Visibility = "PRIVATE" | "PUBLIC";

export const boardKindName: Record<BoardKind, string> = { HOME: "우리 집", INSPIRATION: "스타일" };

export interface BoardSummary {
  boardId: string;
  kind: BoardKind;
  title: string;
  visibility: Visibility;
  pinCount: number;
  photoCount: number;
  coverImageUrl: string | null;
  createdAt: string;
}

export interface BoardProduct {
  itemId: string;
  name: string;
  category: string;
  imageUrl: string | null;
  ratingCount: number;
  styles: string[];
  colors: string[];
}

export interface BoardPhoto {
  analysisId: string;
  /** 사진 주소. 올린 사진은 우리 서버, 외부 사진(Unsplash)은 원본 주소 */
  url: string;
  addedAt: string;
  /** 외부 사진의 출처. 화면에 작가와 Unsplash 를 꼭 밝힌다 */
  credit?: { authorName: string; authorUrl: string; pageUrl: string } | null;
  /** MY_HOME = 올린 사람의 실제 집 사진, STYLE = 따라 하고 싶은 스타일 사진 */
  photoKind?: BoardPhotoKind;
  /** 다른 보드에서 저장해 온 사진 (사진 종류를 바꿀 수 없다) */
  saved?: boolean;
  /** 집 구경에 올린 사진 (보드는 나만 보는 아카이브, 공개는 사진마다) */
  shared?: boolean;
}

export type BoardPhotoKind = "MY_HOME" | "STYLE";

export interface Board {
  boardId: string;
  kind: BoardKind;
  title: string;
  visibility: Visibility;
  /** 보는 사람이 주인인지 */
  editable: boolean;
  createdAt: string;
  items: BoardProduct[];
  photos: BoardPhoto[];
  owner: { memberId: string; nickname: string; following: boolean } | null;
}

export interface SimilarProducts {
  category: string;
  imageCompared: boolean;
  items: Item[];
}

const mine = (boardId: string) => `/api/v1/me/boards/${encodeURIComponent(boardId)}`;

export const myBoards = () => api.get<BoardSummary[]>("/api/v1/me/boards");

export const createBoard = (kind: BoardKind, title: string) => api.post<Board>("/api/v1/me/boards", { kind, title });

export const getBoard = (boardId: string) => api.get<Board>(`/api/v1/boards/${encodeURIComponent(boardId)}`);

export const renameBoard = (boardId: string, title: string) => api.patch<Board>(mine(boardId), { title });

export const setVisibility = (boardId: string, visibility: Visibility) => api.patch<Board>(mine(boardId), { visibility });

export const deleteBoard = (boardId: string) => api.delete<void>(mine(boardId));

/** @return 새로 담았으면 true (이미 담긴 상품이면 false) */
export const pinProduct = (boardId: string, itemId: string, analysisId?: string) =>
  api.post<{ changed: boolean }>(`${mine(boardId)}/pins`, { itemId, analysisId }).then((r) => r.changed);

export const unpinProduct = (boardId: string, itemId: string) =>
  api.delete<{ changed: boolean }>(`${mine(boardId)}/pins/${encodeURIComponent(itemId)}`);

/** 추구미 사진 올리기. 분석은 비동기라 대기 상태의 분석이 돌아온다 */
export function addBoardPhoto(boardId: string, photo: File, kind: BoardPhotoKind = "STYLE", shared = false): Promise<RoomAnalysis> {
  const form = new FormData();
  form.append("photo", photo);
  form.append("kind", kind.toLowerCase());
  form.append("shared", String(shared));
  return api.upload<RoomAnalysis>(`${mine(boardId)}/photos`, form);
}

/** 내가 올린 사진이 실제 집 사진인지 스타일 사진인지 고친다 */
/** 사진 종류나 집 구경 공개를 바꾼다 (보낸 것만 바뀐다) */
export const markBoardPhoto = (boardId: string, analysisId: string, change: { kind?: BoardPhotoKind; shared?: boolean }) =>
  api.patch<{ changed: boolean }>(`${mine(boardId)}/photos/${encodeURIComponent(analysisId)}`, {
    kind: change.kind?.toLowerCase(),
    shared: change.shared,
  });

export const removeBoardPhoto = (boardId: string, analysisId: string) =>
  api.delete<{ changed: boolean }>(`${mine(boardId)}/photos/${encodeURIComponent(analysisId)}`);

/** 추구미 사진 속 가구 하나(분석 결과 furniture 의 index 번째)와 닮은 상품 */
/** 사진에서 품목 하나를 더 찾아 달라 (+ 로 안 찍힌 이불·조명 등). index 가 오면 이미 있는 가구, null 이면 찾는 중 */
export const findInBoardPhoto = (boardId: string, analysisId: string, category: string) =>
  api.post<{ index: number | null }>(`/api/v1/boards/${encodeURIComponent(boardId)}/photos/${encodeURIComponent(analysisId)}/find`, { category });

/**
 * 사진 속 가구 하나와 닮은 상품. inRoom(내 공간 사진의 분석)을 주면 그 공간 가구와 어울리는 상품을 앞세우고,
 * roomFor(그 공간을 쓰는 사람)에 맞지 않는 상품은 거른다 (사진 ↔ 내 공간 비교의 [찾아보기])
 */
export const similarToBoardPiece = (
  boardId: string,
  analysisId: string,
  index: number,
  limit = 12,
  room?: { inRoom: string; roomFor?: string | null },
) =>
  api.get<SimilarProducts>(
    `/api/v1/boards/${encodeURIComponent(boardId)}/photos/${encodeURIComponent(analysisId)}/furniture/${index}/similar?limit=${limit}` +
      (room ? `&inRoom=${encodeURIComponent(room.inRoom)}${room.roomFor ? `&roomFor=${room.roomFor}` : ""}` : ""),
  );

/** 비교 팝업의 [찾아보기] → 그 사진 창이 "내 공간에 맞춘 ○○"을 보여 준다 */
export const FIND_IN_ROOM_EVENT = "roomate:find-in-room";
export interface FindInRoom {
  /** 어느 사진의 가구인지 */
  analysisId: string;
  category: string;
  /** 내 공간 사진의 분석 · 이름 · 쓰는 사람 */
  roomAnalysisId: string;
  spaceName: string;
  roomFor: string | null;
}
export function findInRoom(detail: FindInRoom) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<FindInRoom>(FIND_IN_ROOM_EVENT, { detail }));
}

export interface PublicBoard {
  board: BoardSummary;
  ownerNickname: string;
}

/** 집 구경: 공개 보드 (최근 순) */
export const publicBoards = (limit = 60) => api.get<PublicBoard[]>(`/api/v1/boards?limit=${limit}`);


/** 보드 사진이 다른 보드에 저장된 수 (사진별 + 합계). 내가 처음 올린 사진만 센다 */
export type BoardSaves = { total: number; byPhoto: Record<string, number> };

export function boardSaves(boardId: string): Promise<BoardSaves> {
  return api.get<BoardSaves>(`/api/v1/boards/${encodeURIComponent(boardId)}/saves`);
}

/** 사진 ↔ 내 공간 비교 결과 (서버가 사진과 내 공간 사진의 분석을 견준다) */
export interface TasteTag {
  aspect: "style" | "color" | "material";
  value: string;
  /** 그 태그가 나온 사진 수 (내 공간에만 있으면 0) */
  count: number;
}
export interface PieceSuggestion {
  category: string;
  count: number;
  materials: string[];
  colors: string[];
}
export interface TasteComparison {
  spaceId: string;
  spaceName: string;
  spaceLabel: string | null;
  ready: boolean;
  message: string | null;
  pendingPhotos: number;
  matchPercent: number;
  shared: TasteTag[];
  missing: TasteTag[];
  roomOnly: TasteTag[];
  suggestions: PieceSuggestion[];
}

/** 사진 한 장(보드 사진·집 구경 사진)과 내 공간을 견준다 */
export const compareTaste = (boardId: string, analysisId: string, spaceId: string) =>
  api.get<TasteComparison>(
    `/api/v1/me/taste/compare?boardId=${encodeURIComponent(boardId)}&analysisId=${encodeURIComponent(analysisId)}&spaceId=${encodeURIComponent(spaceId)}`,
  );
