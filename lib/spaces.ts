import { api } from "./api";
import type { RoomFor } from "./room";

/** 공간 종류 (백엔드 SpaceType 과 같은 이름, 소문자) */
export type SpaceKind = "living" | "bedroom" | "dining" | "workspace" | "other";

export const SPACE_LABEL: Record<SpaceKind, string> = {
  living: "거실",
  bedroom: "침실",
  dining: "다이닝·주방",
  workspace: "서재·작업실",
  other: "기타",
};

/** 내 공간 하나 (마이페이지·결과 화면) */
export interface MySpace {
  spaceId: string;
  analysisId: string;
  name: string;
  /** "BEDROOM" 등 (모르면 null) */
  space: string | null;
  spaceLabel: string | null;
  roomFor: RoomFor | null;
  savedAt: string;
  /** 주인만 볼 수 있는 사진 주소 */
  photoUrl: string;
  /** 집 구경에 올렸는지 */
  shared?: boolean;
}

export const spaceKindOf = (space: string | null | undefined): SpaceKind | null =>
  space && (space.toLowerCase() as SpaceKind) in SPACE_LABEL ? (space.toLowerCase() as SpaceKind) : null;

/** 이름을 비우면 서버가 "우리 집 침실"처럼 붙인다 */
export const defaultSpaceName = (kind: SpaceKind | null) => (kind && kind !== "other" ? `우리 집 ${SPACE_LABEL[kind]}` : "우리 집");

export const mySpaces = () => api.get<MySpace[]>("/api/v1/me/spaces");

export const savedSpaceOf = (analysisId: string) =>
  api.get<{ space: MySpace | null }>(`/api/v1/me/spaces/by-analysis/${encodeURIComponent(analysisId)}`).then((r) => r.space);

export const saveMySpace = (body: {
  analysisId: string;
  name?: string;
  space?: SpaceKind | null;
  roomFor?: RoomFor | null;
  /** 같은 공간 종류가 이미 있어 "교체"를 골랐으면 바꿀 내 공간 */
  replaceSpaceId?: string;
}) =>
  api.post<MySpace>("/api/v1/me/spaces", body);

export const editMySpace = (spaceId: string, body: { name: string; space: SpaceKind | null; roomFor: RoomFor | null }) =>
  api.patch<MySpace>(`/api/v1/me/spaces/${encodeURIComponent(spaceId)}`, body);

export const deleteMySpace = (spaceId: string) => api.delete<void>(`/api/v1/me/spaces/${encodeURIComponent(spaceId)}`);

/** 긴 변을 maxSide 로 줄인 JPEG (공간 종류 알아보기는 작은 사진이면 충분하고, 보내는 양·모델 비용이 준다) */
async function shrink(file: File, maxSide = 768): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("사진을 줄이지 못했어요"))), "image/jpeg", 0.85));
}

/** 사진을 보고 무슨 공간인지 알아본다. 모르거나 실패하면 null (사용자가 직접 고르면 된다) */
export async function guessSpace(file: File): Promise<SpaceKind | null> {
  try {
    const form = new FormData();
    form.append("photo", await shrink(file), "space.jpg");
    const res = await api.upload<{ space: string | null }>("/api/v1/room-analyses/space-guess", form);
    return spaceKindOf(res.space);
  } catch {
    return null;
  }
}

/** "침실로", "거실로", "서재·작업실로", "기타로" … 받침이 없거나 ㄹ 받침이면 "로", 그 밖의 받침이면 "으로" */
export function withRo(word: string): string {
  const last = word.charCodeAt(word.length - 1);
  if (last < 0xac00 || last > 0xd7a3) return `${word}로`;
  const jong = (last - 0xac00) % 28;
  return jong === 0 || jong === 8 ? `${word}로` : `${word}으로`;
}

/** 마이페이지에서 공간 사진 올리기: 우리 집 보드에 담고 내 공간에 저장 (shared 면 집 구경에도) */
export function uploadHomePhoto(input: {
  file: File;
  name?: string;
  space: SpaceKind | null;
  roomFor: RoomFor;
  shared: boolean;
  replaceSpaceId?: string;
}): Promise<MySpace> {
  const form = new FormData();
  form.append("photo", input.file);
  if (input.name) form.append("name", input.name);
  if (input.space) form.append("space", input.space);
  form.append("roomFor", input.roomFor);
  form.append("shared", String(input.shared));
  if (input.replaceSpaceId) form.append("replaceSpaceId", input.replaceSpaceId);
  return api.upload<MySpace>("/api/v1/me/spaces/photo", form);
}

/** 내 공간 사진을 집 구경에 올리거나 내린다 */
export const shareMySpace = (spaceId: string, shared: boolean) =>
  api.patch<MySpace>(`/api/v1/me/spaces/${encodeURIComponent(spaceId)}/shared`, { shared });

/**
 * 같은 공간(종류 + 쓰는 사람)이 이미 내 공간에 있으면 그 공간. 어른 침실과 아이 침실은 다른 공간이다.
 * 기타·모름은 겹쳐도 묻지 않는다
 */
export function conflictOf(
  spaces: MySpace[] | null,
  kind: SpaceKind | null,
  roomFor: RoomFor = "adult",
  except?: string,
): MySpace | null {
  if (!spaces || !kind || kind === "other") return null;
  return spaces.find((s) => spaceKindOf(s.space) === kind && (s.roomFor ?? "adult") === roomFor && s.analysisId !== except) ?? null;
}

