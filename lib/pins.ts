import { useEffect, useState } from "react";
import { api } from "./api";

/** 집 구경 핀: 공개 추구미 보드에 올라온 사진 한 장 */
export interface Pin {
  boardId: string;
  boardTitle: string;
  analysisId: string;
  imageUrl: string;
  credit: { authorName: string; authorUrl: string; pageUrl: string } | null;
  owner: { memberId: string; nickname: string };
  saveCount: number;
  addedAt: string;
  /** MY_HOME = 올린 사람의 실제 집 사진, STYLE = 마음에 들어 모은 스타일 사진 */
  photoKind?: "MY_HOME" | "STYLE";
}

export interface PinDetail {
  pin: Pin;
  following: boolean;
  mine: boolean;
  moreFromOwner: Pin[];
}

/**
 * 한 번 받은 핀을 기억해 둔다: 피드에서 사진을 누르면 핀 화면이 서버 응답을 기다리지 않고
 * 바로 사진부터 그릴 수 있게 (나머지는 뒤에서 채운다)
 */
const seen = new Map<string, Pin>();
const keyOf = (boardId: string, analysisId: string) => `${boardId}/${analysisId}`;

function remember<T extends Pin[]>(pins: T): T {
  pins.forEach((p) => seen.set(keyOf(p.boardId, p.analysisId), p));
  return pins;
}

export const cachedPin = (boardId: string, analysisId: string): Pin | null => seen.get(keyOf(boardId, analysisId)) ?? null;

export const pinFeed = (sort: "popular" | "recent", limit = 60) => api.get<Pin[]>(`/api/v1/pins?sort=${sort}&limit=${limit}`).then(remember);

export const getPin = (boardId: string, analysisId: string) =>
  api.get<PinDetail>(`/api/v1/pins/${encodeURIComponent(boardId)}/${encodeURIComponent(analysisId)}`).then((d) => {
    remember([d.pin, ...d.moreFromOwner]);
    return d;
  });

/** 비슷한 분위기의 사진: 오래 걸려서 핀 화면이 뜬 뒤 따로 부른다 */
export const similarPins = (boardId: string, analysisId: string) =>
  api.get<Pin[]>(`/api/v1/pins/${encodeURIComponent(boardId)}/${encodeURIComponent(analysisId)}/similar`).then(remember);

export const pinHref = (p: Pick<Pin, "boardId" | "analysisId">) => `/pins/${encodeURIComponent(p.boardId)}/${encodeURIComponent(p.analysisId)}`;

/** 핀을 내 추구미 보드에 저장. @return 새로 저장했으면 true */
export const savePin = (targetBoardId: string, pin: Pick<Pin, "boardId" | "analysisId">) =>
  api
    .post<{ saved: boolean }>(`/api/v1/me/boards/${encodeURIComponent(targetBoardId)}/saved-photos`, {
      sourceBoardId: pin.boardId,
      analysisId: pin.analysisId,
    })
    .then((r) => r.saved);

export const followMember = (memberId: string) => api.put<unknown>(`/api/v1/me/follows/${encodeURIComponent(memberId)}`);
export const unfollowMember = (memberId: string) => api.delete<unknown>(`/api/v1/me/follows/${encodeURIComponent(memberId)}`);

export interface MemberPins {
  memberId: string;
  nickname: string;
  following: boolean;
  mine: boolean;
  pins: Pin[];
}

export const memberHref = (memberId: string) => `/members/${encodeURIComponent(memberId)}`;

export const memberPins = (memberId: string) =>
  api.get<MemberPins>(`/api/v1/members/${encodeURIComponent(memberId)}/pins`).then((m) => {
    remember(m.pins);
    return m;
  });


/**
 * 내 보드에 담긴 사진 (피드 카드의 "저장됨"). 한 번 받아 두고 여러 카드가 같이 쓴다.
 * 저장하면 markSaved 로 바로 더하고 저장 수도 +1 해서, 새로 고치지 않아도 모든 카드가 함께 바뀐다
 */
let mySaved: Set<string> | null = null;
let mySavedFor: string | null = null;
let loading: Promise<void> | null = null;
const extraSaves = new Map<string, number>();
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

function loadMySaved(memberKey: string) {
  if (mySavedFor === memberKey && (mySaved || loading)) return;
  mySavedFor = memberKey;
  mySaved = null;
  loading = api
    .get<string[]>("/api/v1/me/saved-photos")
    .then((ids) => {
      if (mySavedFor === memberKey) mySaved = new Set(ids);
    })
    .catch(() => {
      if (mySavedFor === memberKey) mySaved = new Set();
    })
    .finally(() => {
      loading = null;
      notify();
    });
}

export function markSaved(pin: Pick<Pin, "analysisId">, newlySaved: boolean) {
  (mySaved ??= new Set()).add(pin.analysisId);
  if (newlySaved) extraSaves.set(pin.analysisId, (extraSaves.get(pin.analysisId) ?? 0) + 1);
  notify();
}

/** 저장 해제: 내 보드들에 저장해 둔 그 사진을 모두 뺀다. @return 뺀 보드 수 */
export const unsavePin = (pin: Pick<Pin, "analysisId">) =>
  api.delete<{ removedFrom: number }>(`/api/v1/me/saved-photos/${encodeURIComponent(pin.analysisId)}`).then((r) => r.removedFrom);

export function markUnsaved(pin: Pick<Pin, "analysisId">, removedFrom: number) {
  mySaved?.delete(pin.analysisId);
  if (removedFrom > 0) extraSaves.set(pin.analysisId, (extraSaves.get(pin.analysisId) ?? 0) - removedFrom);
  notify();
}

/** @param memberKey 로그인한 회원 (interactionKey). 없으면 아무것도 저장하지 않은 것으로 본다 */
export function useSavedPin(pin: Pick<Pin, "analysisId" | "saveCount">, memberKey: string | null | undefined) {
  const [, rerender] = useState(0);
  useEffect(() => {
    const listener = () => rerender((n) => n + 1);
    listeners.add(listener);
    if (memberKey) loadMySaved(memberKey);
    return () => {
      listeners.delete(listener);
    };
  }, [memberKey]);
  return {
    saved: !!memberKey && mySavedFor === memberKey && !!mySaved?.has(pin.analysisId),
    saveCount: Math.max(0, pin.saveCount + (extraSaves.get(pin.analysisId) ?? 0)),
  };
}
