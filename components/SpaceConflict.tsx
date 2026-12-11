"use client";

import { josa } from "@/components/PhotoSpots";
import type { MySpace } from "@/lib/spaces";

/**
 * 같은 공간(종류 + 쓰는 사람)이 이미 내 공간에 있을 때: [교체] [취소].
 * 공간 하나에는 사진 한 장으로 추천한다. 사진이 여러 장이면 "어느 사진 기준으로 추천하지?"가 애매해지고,
 * 가구 배치를 바꾼 뒤의 사진과 예전 사진이 섞이면 추천이 맞지 않는다
 */
export function SpaceConflict({
  existing,
  busy,
  otherRoomHint,
  onReplace,
  onCancel,
}: {
  existing: MySpace;
  busy?: boolean;
  /** 다른 방이면 어떻게 하면 되는지 (예: "누가 쓰나요"를 다르게) */
  otherRoomHint?: string;
  onReplace: () => void;
  onCancel: () => void;
}) {
  return (
    <div className="space-conflict" role="alertdialog" aria-label="같은 공간이 이미 있어요">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={existing.photoUrl} alt="" />
      <div className="space-conflict-body">
        <p className="space-conflict-title">
          이미 <b>{existing.name}</b>
          {josa(existing.name, "이", "가")} 있어요. 새 사진으로 바꿀까요?
        </p>
        <p className="space-conflict-note">
          공간마다 사진은 한 장만 둘 수 있어요. 바꾸면 예전 사진은 내 공간에서 빠져요.
          {otherRoomHint && <> {otherRoomHint}</>}
        </p>
      </div>
      <div className="space-conflict-actions">
        <button type="button" className="button small outline" disabled={busy} onClick={onCancel}>
          취소
        </button>
        <button type="button" className="button small" disabled={busy} onClick={onReplace}>
          {busy ? "바꾸는 중…" : "교체"}
        </button>
      </div>
    </div>
  );
}
