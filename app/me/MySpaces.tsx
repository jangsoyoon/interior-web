"use client";

import { openModal } from "@/lib/modal";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { roomForName } from "@/lib/room";
import { ShareSwitch } from "@/components/ShareSwitch";
import { SpaceFormDialog } from "./SpaceFormDialog";
import { SpaceConflict } from "@/components/SpaceConflict";
import {
  defaultSpaceName,
  editMySpace,
  deleteMySpace,
  conflictOf,
  shareMySpace,
  SPACE_LABEL,
  spaceKindOf,
  type MySpace,
  type SpaceKind,
} from "@/lib/spaces";

const ORDER: (SpaceKind | "unknown")[] = ["living", "bedroom", "dining", "workspace", "other", "unknown"];

/**
 * 마이페이지 "내 공간": 저장한 공간을 공간 종류 순서로 한 줄에 보여 준다.
 * 사진을 누르면 크게 보기, [이 공간으로 추천받기]로 결과 화면, 연필로 고치기 팝업(사진·이름·종류·쓰는 사람·집 구경·빼기)
 */
export function MySpaces({ spaces, error, onChange }: { spaces: MySpace[] | null; error: string | null; onChange: (next: MySpace[]) => void }) {
  const [editing, setEditing] = useState<string | null>(null);
  const [moveError, setMoveError] = useState<string | null>(null);
  const [moveAsk, setMoveAsk] = useState<{ spaceId: string; kind: SpaceKind; other: MySpace } | null>(null);

  if (error) return <p className="alert">{error}</p>;
  if (!spaces) return null;
  // 교체로 올렸으면 서버가 예전 공간을 뺐으니 목록에서도 뺀다
  const added = (space: MySpace, removed: string[]) =>
    onChange([space, ...spaces.filter((s) => s.spaceId !== space.spaceId && !removed.includes(s.spaceId))]);
  if (spaces.length === 0) {
    return (
      <div className="empty-state">
        <p className="title-sm">아직 저장한 공간이 없어요</p>
        <p className="muted">우리 집 공간 사진을 올려 두면, 공간마다 어울리는 상품을 바로 추천받을 수 있어요.</p>
        <AddSpace spaces={spaces} onAdded={added} primary />
      </div>
    );
  }

  // 공간마다 사진은 한두 장이라 묶음으로 나누지 않고 한 줄에 흘린다 (공간 종류 순서대로, 카드 위 이름표로 구분)
  const sorted = [...spaces].sort(
    (x, y) => ORDER.indexOf(spaceKindOf(x.space) ?? "unknown") - ORDER.indexOf(spaceKindOf(y.space) ?? "unknown"),
  );

  const replace = (next: MySpace) => onChange(spaces.map((s) => (s.spaceId === next.spaceId ? next : s)));
  const editingSpace = editing ? spaces.find((x) => x.spaceId === editing) ?? null : null;

  async function moveTo(spaceId: string, kind: SpaceKind | "unknown", replace?: MySpace) {
    const space = spaces!.find((s) => s.spaceId === spaceId);
    const target = kind === "unknown" ? null : kind;
    if (!space || spaceKindOf(space.space) === target) return;
    // 옮길 곳에 같은 공간(종류 + 쓰는 사람)이 이미 있으면 먼저 묻는다
    const other = replace ? null : conflictOf(spaces, target, space.roomFor ?? "adult", space.analysisId);
    if (other) {
      setMoveAsk({ spaceId, kind: target!, other });
      return;
    }
    setMoveError(null);
    try {
      if (replace) await deleteMySpace(replace.spaceId);
      // 자동으로 붙은 이름("우리 집 침실")이면 옮긴 공간 이름으로 같이 바꾼다. 직접 지은 이름은 그대로
      const auto = space.name === defaultSpaceName(spaceKindOf(space.space));
      const name = auto ? defaultSpaceName(target) : space.name;
      const next = await editMySpace(space.spaceId, { name, space: target, roomFor: space.roomFor });
      onChange(spaces!.filter((s) => s.spaceId !== replace?.spaceId).map((s) => (s.spaceId === next.spaceId ? next : s)));
    } catch (e) {
      setMoveError(e instanceof Error ? e.message : "옮기지 못했어요");
    }
  }

  // 예전에 같은 공간이 두 번 저장된 경우 알려 준다 (하나만 남겨야 추천 기준이 분명하다)
  const dupes = spaces.filter(
    (x) => spaceKindOf(x.space) && spaceKindOf(x.space) !== "other" && conflictOf(spaces, spaceKindOf(x.space), x.roomFor ?? "adult", x.analysisId),
  );


  return (
    <div className="my-spaces">
      <div className="my-spaces-head">
        {/* 꼭 알아야 할 것만 짧게: 공간마다 사진 한 장 · 종류 바꾸는 법 */}
        <ul className="my-spaces-rules">
          <li>공간마다 사진은 한 장만 올릴 수 있어요</li>
          <li>종류가 틀렸으면 사진 위 이름표를 눌러 바꿔요</li>
        </ul>
        <AddSpace spaces={spaces} onAdded={added} />
      </div>
      {moveError && <p className="error small-text">{moveError}</p>}
      {dupes.length > 0 && (
        <p className="space-dupe-note">
          <b>{Array.from(new Set(dupes.map((d) => d.spaceLabel ?? d.name))).join(" · ")}</b>이 두 번 저장돼 있어요. 하나만 남겨 주세요.
        </p>
      )}
      {moveAsk && (
        <MoveConflictDialog
          ask={moveAsk}
          onReplace={() => {
            const a = moveAsk;
            setMoveAsk(null);
            void moveTo(a.spaceId, a.kind, a.other);
          }}
          onCancel={() => setMoveAsk(null)}
        />
      )}
      <div className="my-space-grid">
        {sorted.map((s) => (
          <SpaceCard
            key={s.spaceId}
            space={s}
            onEdit={() => setEditing(s.spaceId)}
            onChanged={replace}
            onMove={(k) => void moveTo(s.spaceId, k)}
          />
        ))}
      </div>
      {editingSpace && (
        <SpaceFormDialog
          spaces={spaces}
          existing={editingSpace}
          onSaved={added}
          onDeleted={() => onChange(spaces.filter((x) => x.spaceId !== editingSpace.spaceId))}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}

function SpaceCard({
  space,
  onEdit,
  onChanged,
  onMove,
}: {
  space: MySpace;
  onEdit: () => void;
  onChanged: (next: MySpace) => void;
  onMove: (kind: SpaceKind) => void;
}) {
  const saved = new Date(space.savedAt);
  const href = `/rooms/${space.analysisId}${space.roomFor && space.roomFor !== "adult" ? `?for=${space.roomFor}` : ""}`;
  const [busy, setBusy] = useState(false);
  const [menu, setMenu] = useState(false);
  const [viewing, setViewing] = useState(false);
  const kind = spaceKindOf(space.space);
  const menuRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!menu) return;
    const onDown = (e: MouseEvent) => !menuRef.current?.contains(e.target as Node) && setMenu(false);
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [menu]);

  async function toggleShare() {
    setBusy(true);
    try {
      onChanged(await shareMySpace(space.spaceId, !space.shared));
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="my-space-card">
      <div className="my-space-photo-wrap">
        <button type="button" className="my-space-photo" onClick={() => setViewing(true)} aria-label={`${space.name} 사진 크게 보기`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={space.photoUrl} alt={space.name} loading="lazy" />
          {space.shared && <span className="my-space-shared">집 구경에 올림</span>}
        </button>
        {viewing && <PhotoLightbox space={space} onClose={() => setViewing(false)} />}
        {/* 공간 종류 이름표: 누르면 다른 종류로 옮긴다 */}
        <div className="my-space-kind" ref={menuRef}>
          <button type="button" aria-haspopup="menu" aria-expanded={menu} onClick={() => setMenu((m) => !m)}>
            {kind ? SPACE_LABEL[kind] : "공간 종류 고르기"}
            <svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true">
              <path d="M6 9l6 6 6-6" />
            </svg>
          </button>
          {menu && (
            <ul role="menu">
              {(Object.keys(SPACE_LABEL) as SpaceKind[]).map((k) => (
                <li key={k}>
                  <button
                    type="button"
                    role="menuitem"
                    className={k === kind ? "on" : undefined}
                    onClick={() => {
                      setMenu(false);
                      if (k !== kind) onMove(k);
                    }}
                  >
                    {SPACE_LABEL[k]}
                    {k === kind && <span aria-hidden="true">✓</span>}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
      <div className="my-space-body">
        <div className="my-space-title-row">
          <span className="my-space-name">{space.name}</span>
          <button type="button" className="my-space-edit" aria-label={`${space.name} 고치기`} onClick={onEdit}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 20h4L19 9l-4-4L4 16z" />
              <path d="M13.5 6.5l4 4" />
            </svg>
          </button>
        </div>
        <p className="muted small-text">
          {/* 공간 종류는 사진 위 이름표에 있으니 여기엔 쓰는 사람·저장한 날만 */}
          {[space.roomFor ? roomForName[space.roomFor] : null, `${saved.getMonth() + 1}.${saved.getDate()} 저장`].filter(Boolean).join(" · ")}
        </p>
        <div className="my-space-foot">
          <Link href={href} className="my-space-go">
            이 공간으로 추천받기
          </Link>
          {/* 집 구경 공개는 사진 한 장 단위: 이 공간 사진만 올리고 내린다 */}
          <ShareSwitch compact checked={!!space.shared} disabled={busy} onChange={() => void toggleShare()} />
        </div>
      </div>
    </article>
  );
}

/** 옮길 곳에 같은 공간이 이미 있을 때 (교체 / 취소) */
function MoveConflictDialog({
  ask,
  onReplace,
  onCancel,
}: {
  ask: { kind: SpaceKind; other: MySpace };
  onReplace: () => void;
  onCancel: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    openModal(ref.current);
  }, []);
  return (
    <dialog
      ref={ref}
      className="photo-ask move-ask"
      aria-label={`${SPACE_LABEL[ask.kind]}로 옮기기`}
      onCancel={(e) => {
        e.preventDefault();
        onCancel();
      }}
      onClick={(e) => e.target === e.currentTarget && onCancel()}
    >
      <header className="photo-ask-head">
        <h2 tabIndex={-1}>{SPACE_LABEL[ask.kind]}에 이미 공간이 있어요</h2>
      </header>
      <footer className="photo-ask-foot">
        <SpaceConflict
          existing={ask.other}
          onReplace={onReplace}
          onCancel={onCancel}
        />
      </footer>
    </dialog>
  );
}

/** [+ 공간 사진 올리기]: 사진을 고르면 "새 공간 추가" 팝업이 열린다 */
function AddSpace({
  spaces,
  onAdded,
  primary,
}: {
  spaces: MySpace[];
  onAdded: (space: MySpace, removed: string[]) => void;
  primary?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  return (
    <>
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (!f) return;
          if (f.size > 10 * 1024 * 1024) return setError("사진은 10MB 이하여야 해요");
          setError(null);
          setFile(f);
        }}
      />
      <button type="button" className={primary ? "button" : "button outline small"} onClick={() => input.current?.click()}>
        + 공간 사진 올리기
      </button>
      {error && <p className="error small-text">{error}</p>}
      {file && <SpaceFormDialog spaces={spaces} initialFile={file} onSaved={onAdded} onClose={() => setFile(null)} />}
    </>
  );
}

/** 카드 사진을 누르면 사진 전체를 크게 (닫기: × · Esc · 바깥) */
function PhotoLightbox({ space, onClose }: { space: MySpace; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (el && !el.open) el.showModal();
  }, []);
  return (
    <dialog ref={ref} className="space-lightbox" aria-label={space.name} onClose={onClose} onClick={(e) => e.target === e.currentTarget && ref.current?.close()}>
      <button type="button" className="space-lightbox-close" aria-label="닫기" onClick={() => ref.current?.close()}>
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={space.photoUrl} alt={space.name} />
      {/* 사진 전체를 보여 주고, 왼쪽 아래 그림자 위에 이름만 (추천받기는 카드에) */}
      <p className="space-lightbox-title">
        <strong>{space.name}</strong>
        <span>{[space.spaceLabel, space.roomFor ? roomForName[space.roomFor] : null].filter(Boolean).join(" · ")}</span>
      </p>
    </dialog>
  );
}
