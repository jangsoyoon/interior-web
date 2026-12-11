import { api } from "./api";
import type { Item, RoomAnalysis } from "./room";

/**
 * 보드 API (interior-recommender /api/v1/me/boards, /api/v1/boards).
 * - 우리 집(HOME): 마음에 든 상품을 담는다
 * - 추구미(INSPIRATION): 상품도 담고, 닮고 싶은 방 사진을 올려 사진 속 가구와 닮은 상품을 찾는다
 * 보드는 기본 비공개, 주인이 공개로 바꿀 수 있다
 */

export type BoardKind = "HOME" | "INSPIRATION";
export type Visibility = "PRIVATE" | "PUBLIC";

export const boardKindName: Record<BoardKind, string> = { HOME: "우리 집", INSPIRATION: "추구미" };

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
}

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
export function addBoardPhoto(boardId: string, photo: File): Promise<RoomAnalysis> {
  const form = new FormData();
  form.append("photo", photo);
  return api.upload<RoomAnalysis>(`${mine(boardId)}/photos`, form);
}

export const removeBoardPhoto = (boardId: string, analysisId: string) =>
  api.delete<{ changed: boolean }>(`${mine(boardId)}/photos/${encodeURIComponent(analysisId)}`);

/** 추구미 사진 속 가구 하나(분석 결과 furniture 의 index 번째)와 닮은 상품 */
export const similarToBoardPiece = (boardId: string, analysisId: string, index: number, limit = 12) =>
  api.get<SimilarProducts>(
    `/api/v1/boards/${encodeURIComponent(boardId)}/photos/${encodeURIComponent(analysisId)}/furniture/${index}/similar?limit=${limit}`,
  );

export interface PublicBoard {
  board: BoardSummary;
  ownerNickname: string;
}

/** 집구경: 공개 보드 (최근 순) */
export const publicBoards = (limit = 60) => api.get<PublicBoard[]>(`/api/v1/boards?limit=${limit}`);
