"use client";

import { openModal } from "@/lib/modal";
import { useEffect, useRef, useState } from "react";
import { roomForName, type RoomFor } from "@/lib/room";
import { SpaceConflict } from "@/components/SpaceConflict";
import { ShareSwitch } from "@/components/ShareSwitch";
import {
  conflictOf,
  defaultSpaceName,
  deleteMySpace,
  editMySpace,
  guessSpace,
  shareMySpace,
  SPACE_LABEL,
  spaceKindOf,
  uploadHomePhoto,
  withRo,
  type MySpace,
  type SpaceKind,
} from "@/lib/spaces";

const MAX_PHOTO = 10 * 1024 * 1024;

/**
 * 내 공간 추가·고치기를 한 팝업에서 (보드 "사진 올리기" 팝업과 같은 모양).
 * - 위: 제목 · 오른쪽 끝 "집 구경에 올리기"
 * - 가운데: 왼쪽 사진(사진 바꾸기) · 오른쪽 이름·공간 종류·쓰는 사람
 * - 아래: (고칠 때) 내 공간에서 빼기 · 취소 · 저장
 * 사진을 바꾸면 새 사진으로 다시 분석해 이 공간을 교체한다. 같은 공간이 이미 있으면 교체할지 묻는다
 */
export function SpaceFormDialog({
  spaces,
  existing,
  initialFile,
  onSaved,
  onDeleted,
  onClose,
}: {
  spaces: MySpace[];
  /** 고칠 공간 (없으면 새로 추가) */
  existing?: MySpace;
  /** 추가할 때 먼저 고른 사진 */
  initialFile?: File;
  /** 저장한 공간과, 그 때문에 내 공간에서 빠진 공간 id 들 */
  onSaved: (saved: MySpace, removed: string[]) => void;
  onDeleted?: () => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<{ file: File; preview: string } | null>(
    initialFile ? { file: initialFile, preview: URL.createObjectURL(initialFile) } : null,
  );
  const [name, setName] = useState(existing?.name ?? "");
  const [kind, setKind] = useState<SpaceKind | null>(spaceKindOf(existing?.space));
  const [guess, setGuess] = useState<SpaceKind | null>(null);
  const [guessing, setGuessing] = useState(false);
  const [roomFor, setRoomFor] = useState<RoomFor>(existing?.roomFor ?? "adult");
  const [shared, setShared] = useState(!!existing?.shared);
  const [asking, setAsking] = useState<MySpace | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  /** 고칠 때 × 로 지금 사진을 뺐는지 (새 사진을 고를 때까지 저장할 수 없다) */
  const [cleared, setCleared] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const picked = useRef(!!existing);

  useEffect(() => {
    openModal(dialog.current);
  }, []);

  // 새 사진을 고르면 어떤 공간인지 알아본다 (고칠 때는 사람이 이미 고른 종류를 덮어쓰지 않는다)
  useEffect(() => {
    if (!file) return;
    let stopped = false;
    setGuessing(true);
    guessSpace(file.file)
      .then((k) => {
        if (stopped) return;
        setGuess(k);
        if (k && !picked.current) setKind(k);
      })
      .catch(() => undefined)
      .finally(() => !stopped && setGuessing(false));
    return () => {
      stopped = true;
    };
  }, [file]);

  function pick(f: File | undefined) {
    if (input.current) input.current.value = "";
    if (!f) return;
    if (f.size > MAX_PHOTO) return setError("사진은 10MB 이하여야 해요");
    setError(null);
    setAsking(null);
    setCleared(false);
    setFile({ file: f, preview: URL.createObjectURL(f) });
  }

  /** 사진 위 × : 사진을 빼고 다시 고르게 한다 */
  function clearPhoto() {
    setFile(null);
    setGuess(null);
    setAsking(null);
    if (existing) setCleared(true);
  }

  // 이름을 비워 두었거나 자동 이름 그대로면 공간 종류에 맞춰 서버가 다시 붙인다
  const autoName = !name.trim() || (existing && name.trim() === defaultSpaceName(spaceKindOf(existing.space)));
  const finalName = autoName ? defaultSpaceName(kind) : name.trim();

  function trySave() {
    const other = conflictOf(spaces, kind, roomFor, existing?.analysisId);
    if (other && other.spaceId !== existing?.spaceId) setAsking(other);
    else void save();
  }

  async function save(replace?: MySpace) {
    setBusy(true);
    setError(null);
    try {
      const removed: string[] = [];
      let saved: MySpace;
      if (file) {
        // 새 사진: 같은 공간(겹치는 공간)을 교체하고, 고치던 공간이면 그 공간도 새 사진으로 교체
        if (replace && existing && replace.spaceId !== existing.spaceId) {
          await deleteMySpace(replace.spaceId);
          removed.push(replace.spaceId);
        }
        const target = existing ?? replace;
        saved = await uploadHomePhoto({ file: file.file, name: finalName, space: kind, roomFor, shared, replaceSpaceId: target?.spaceId });
        if (target) removed.push(target.spaceId);
      } else if (existing) {
        if (replace) {
          await deleteMySpace(replace.spaceId);
          removed.push(replace.spaceId);
        }
        saved = await editMySpace(existing.spaceId, { name: finalName, space: kind, roomFor });
        if (shared !== !!existing.shared) saved = await shareMySpace(existing.spaceId, shared);
      } else {
        setError("사진을 골라 주세요");
        setBusy(false);
        return;
      }
      onSaved(saved, removed);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "저장하지 못했어요");
      setBusy(false);
    }
  }

  async function remove() {
    if (!existing) return;
    setBusy(true);
    try {
      await deleteMySpace(existing.spaceId);
      onDeleted?.();
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "빼지 못했어요");
      setBusy(false);
    }
  }

  const photo = file?.preview ?? (cleared ? null : existing?.photoUrl) ?? null;
  const hint = guessing
    ? "사진을 보고 알아보는 중…"
    : guess && kind === guess && file
      ? `사진을 보고 ${withRo(SPACE_LABEL[guess])} 골라 뒀어요`
      : null;

  return (
    <dialog
      ref={dialog}
      className="photo-ask space-form"
      aria-label={existing ? "내 공간 고치기" : "새 공간 추가"}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onClose();
      }}
      onClick={(e) => e.target === e.currentTarget && !busy && onClose()}
    >
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => pick(e.target.files?.[0])} />
      <header className="photo-ask-head">
        <h2 tabIndex={-1}>{existing ? "내 공간 고치기" : "새 공간 추가"}</h2>
        <ShareSwitch checked={shared} onChange={setShared} disabled={busy} />
      </header>

      <div className="photo-ask-main">
        <div className="space-form-photo">
          {photo ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className="photo-ask-img" src={photo} alt="공간 사진" />
              <button type="button" className="space-form-remove" aria-label="사진 빼고 다시 고르기" title="사진 빼고 다시 고르기" disabled={busy} onClick={clearPhoto}>
                <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            </>
          ) : (
            <button type="button" className="space-form-pick" onClick={() => input.current?.click()}>
              <span aria-hidden="true">+</span>
              사진 고르기
            </button>
          )}
          {existing && file && <p className="photo-ask-note">저장하면 새 사진으로 다시 추천해요.</p>}
        </div>

        <div className="photo-ask-body">
          <label className="photo-ask-row">
            <span className="photo-ask-label">이름</span>
            <input
              className="space-save-input"
              value={name}
              maxLength={30}
              placeholder={defaultSpaceName(kind)}
              autoComplete="off"
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <div className="photo-ask-row">
            <p className="photo-ask-label">
              공간 종류 {hint && <span className="space-form-hint">{hint}</span>}
            </p>
            <div className="space-guess-chips">
              {(Object.keys(SPACE_LABEL) as SpaceKind[]).map((k) => (
                <button
                  key={k}
                  type="button"
                  className={kind === k ? "space-guess-chip on" : "space-guess-chip"}
                  onClick={() => {
                    picked.current = true;
                    setAsking(null);
                    setKind(k);
                  }}
                >
                  {SPACE_LABEL[k]}
                </button>
              ))}
            </div>
          </div>
          <div className="photo-ask-row">
            <p className="photo-ask-label">누가 쓰나요</p>
            <div className="space-guess-chips">
              {(Object.keys(roomForName) as RoomFor[]).map((k) => (
                <button
                  key={k}
                  type="button"
                  className={roomFor === k ? "space-guess-chip on" : "space-guess-chip"}
                  onClick={() => {
                    setAsking(null);
                    setRoomFor(k);
                  }}
                >
                  {roomForName[k]}
                </button>
              ))}
            </div>
          </div>
          {error && <p className="error small-text">{error}</p>}
        </div>
      </div>

      <footer className="photo-ask-foot">
        {asking ? (
          <SpaceConflict
            existing={asking}
            busy={busy}
            onReplace={() => void save(asking)}
            onCancel={() => setAsking(null)}
          />
        ) : confirmDelete ? (
          <>
            <span className="space-form-confirm">내 공간에서 뺄까요? 보드에 올린 사진은 남아요.</span>
            <button type="button" className="button small outline" disabled={busy} onClick={() => setConfirmDelete(false)}>
              두기
            </button>
            <button type="button" className="button small" disabled={busy} onClick={() => void remove()}>
              빼기
            </button>
          </>
        ) : (
          <>
            {existing && (
              <button type="button" className="link-button space-form-delete" disabled={busy} onClick={() => setConfirmDelete(true)}>
                내 공간에서 빼기
              </button>
            )}
            <button type="button" className="button small outline" disabled={busy} onClick={onClose}>
              취소
            </button>
            <button type="button" className="button small" disabled={busy || !photo} onClick={trySave}>
              {busy ? "저장하는 중…" : "저장"}
            </button>
          </>
        )}
      </footer>
    </dialog>
  );
}
