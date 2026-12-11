"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { createBoard, myBoards, removeBoardPhoto, type BoardSummary } from "@/lib/boards";
import { showToast } from "./Toast";
import { markSaved, markUnsaved, pinHref, savePin, unsavePin, useSavedPin, type Pin } from "@/lib/pins";
import { useSession } from "@/lib/session";
import { Loading } from "./Loading";

/** 핀터레스트처럼 높이가 제각각인 사진을 세로로 흘려 쌓는 피드 */
const SHAPES = ["tall", "wide", "square", "tall", "square", "wide", "portrait"] as const;

/** 모양별 세로/가로 비율 (CSS .pin-card.shape-* 의 aspect-ratio 와 같게) */
const SHAPE_HEIGHT: Record<(typeof SHAPES)[number], number> = { tall: 4 / 3, portrait: 3 / 2, square: 1, wide: 3 / 4 };
/** 한 줄 칸의 최소 폭. 넓은 화면은 5칸, 좁으면 줄어든다 */
const MIN_COLUMN_PX = 220;

/**
 * CSS columns 는 사진이 적으면 칸을 다 채우지 않고 오른쪽이 비어 버려서,
 * 칸 수를 폭으로 정하고 사진을 "지금 가장 짧은 칸"에 하나씩 넣는다 (모양 비율로 높이를 미리 안다)
 */
export function PinMasonry({ pins, maxColumns = 5 }: { pins: Pin[]; maxColumns?: number }) {
  const box = useRef<HTMLDivElement>(null);
  const [columns, setColumns] = useState(maxColumns);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const fit = () => setColumns(Math.max(2, Math.min(maxColumns, Math.floor((el.clientWidth + 14) / (MIN_COLUMN_PX + 14)))));
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(el);
    return () => observer.disconnect();
  }, [maxColumns]);

  const lanes: { pin: Pin; shape: (typeof SHAPES)[number] }[][] = Array.from({ length: columns }, () => []);
  const heights = new Array<number>(columns).fill(0);
  pins.forEach((pin, i) => {
    const shape = SHAPES[i % SHAPES.length];
    const shortest = heights.indexOf(Math.min(...heights));
    lanes[shortest].push({ pin, shape });
    heights[shortest] += SHAPE_HEIGHT[shape] + 0.06; // 0.06: 칸 사이 여백만큼
  });

  return (
    <div className="pin-masonry v2" ref={box} style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
      {lanes.map((lane, c) => (
        <div key={c} className="pin-lane">
          {lane.map(({ pin, shape }) => (
            <PinCard key={`${pin.boardId}/${pin.analysisId}`} pin={pin} shape={shape} />
          ))}
        </div>
      ))}
    </div>
  );
}

/** 핀 카드: 사진 (마우스를 올리면 저장 버튼) */
export function PinCard({ pin, rank, shape }: { pin: Pin; rank?: number; shape?: (typeof SHAPES)[number] }) {
  const { member } = useSession();
  const { saved, saveCount } = useSavedPin(pin, member?.interactionKey);
  return (
    <div className={shape ? `pin-card shape-${shape}` : "pin-card"}>
      <Link href={pinHref(pin)} className="pin-image">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={pin.imageUrl} alt={pin.boardTitle} loading="lazy" />
        {pin.photoKind === "MY_HOME" && <HomeBadge />}
        {rank !== undefined && <span className={rank === 1 ? "pin-rank top" : "pin-rank"}>{rank}</span>}
        {saveCount > 0 && (
          <span className="pin-count" aria-label={`${saveCount}번 저장됨`}>
            <BookmarkIcon />
            {saveCount}
          </span>
        )}
      </Link>
      {/* 내가 올린 사진에는 저장 대신 "내 사진" 표시 */}
      {isMine(pin, member?.memberId) ? (
        <span className="pin-mine" title="내가 올린 사진" aria-label="내가 올린 사진">
          <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
            <circle cx="12" cy="8.5" r="3.6" />
            <path d="M5 20c.8-3.6 3.6-5.6 7-5.6s6.2 2 7 5.6" />
          </svg>
        </span>
      ) : (
        <div className={saved ? "pin-save-float is-saved" : "pin-save-float"}>
          <SavePinButton pin={pin} compact />
        </div>
      )}
    </div>
  );
}

/**
 * 저장 버튼: 누르면 내 추구미 보드 목록이 뜨고, 고른 보드에 사진이 쌓인다. 새 보드를 바로 만들 수도 있다.
 * 로그인하지 않았으면 로그인으로 보낸다
 */
export function SavePinButton({ pin, compact = false }: { pin: Pin; compact?: boolean }) {
  const { member } = useSession();
  const { saved } = useSavedPin(pin, member?.interactionKey);
  const [open, setOpen] = useState(false);
  const [boards, setBoards] = useState<BoardSummary[] | null>(null);
  const [savedTo, setSavedTo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [error, setError] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  async function toggle() {
    if (!member) {
      window.location.href = `/login?next=${encodeURIComponent(window.location.pathname)}`;
      return;
    }
    // 이미 저장한 핀이면 다시 눌러 저장 해제 (내 보드들에서 뺀다)
    if (savedTo || saved) {
      setBusy(true);
      setError(null);
      try {
        markUnsaved(pin, await unsavePin(pin));
        setSavedTo(null);
        setOpen(false);
        showToast({ message: "보드에서 삭제했어요", imageUrl: pin.imageUrl });
      } catch (e) {
        setError(e instanceof Error ? e.message : "저장을 해제하지 못했어요");
      } finally {
        setBusy(false);
      }
      return;
    }
    setOpen(!open);
    if (!boards) {
      myBoards()
        .then((list) => setBoards(list.filter((b) => b.kind === "INSPIRATION")))
        .catch(() => setBoards([]));
    }
  }

  async function saveTo(boardId: string, title: string) {
    setBusy(true);
    setError(null);
    try {
      const newlySaved = await savePin(boardId, pin);
      markSaved(pin, newlySaved);
      setSavedTo(title);
      setOpen(false);
      showToast({
        title,
        message: newlySaved ? "보드에 저장했어요" : "보드에 이미 있어요",
        imageUrl: pin.imageUrl,
        link: { label: "보드 보기", href: `/boards/${encodeURIComponent(boardId)}` },
        // 방금 저장한 보드에서만 다시 뺀다 (다른 보드에 저장해 둔 건 그대로)
        action: newlySaved
          ? {
              label: "실행 취소",
              run: async () => {
                await removeBoardPhoto(boardId, pin.analysisId);
                markUnsaved(pin, 1);
                setSavedTo(null);
              },
            }
          : undefined,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "저장하지 못했어요");
    } finally {
      setBusy(false);
    }
  }

  async function createAndSave() {
    const title = newTitle.trim();
    if (!title) return;
    setBusy(true);
    try {
      const board = await createBoard("INSPIRATION", title);
      const summary: BoardSummary = {
        boardId: board.boardId,
        kind: board.kind,
        title: board.title,
        visibility: board.visibility,
        pinCount: 0,
        photoCount: 0,
        coverImageUrl: null,
        createdAt: board.createdAt,
      };
      setBoards((list) => [...(list ?? []), summary]);
      setNewTitle("");
      await saveTo(board.boardId, board.title);
    } catch (e) {
      setError(e instanceof Error ? e.message : "보드를 만들지 못했어요");
      setBusy(false);
    }
  }

  return (
    <div className="pin-save" ref={box}>
      <button
        type="button"
        className={savedTo || saved ? "pin-save-button saved" : "pin-save-button"}
        onClick={(e) => {
          e.preventDefault();
          void toggle();
        }}
        disabled={busy}
        title={savedTo || saved ? "누르면 저장을 해제해요" : "내 보드에 저장"}
      >
        {savedTo || saved ? "저장됨" : compact ? "저장" : "내 보드에 저장"}
      </button>
      {!open && error && <p className="pin-save-error">{error}</p>}
      {open && (
        <div className="pin-save-menu" role="menu">
          <p className="pin-save-head">어느 보드에 저장할까요?</p>
          {!boards && <Loading label="불러오는 중" className="small-text" />}
          {boards?.length === 0 && <p className="muted small-text">아직 스타일 보드가 없어요. 아래에서 만들어 보세요.</p>}
          {boards?.map((b) => (
            <button key={b.boardId} type="button" className="pin-save-board" disabled={busy} onClick={() => void saveTo(b.boardId, b.title)}>
              <span className="pin-save-thumb">
                {b.coverImageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={b.coverImageUrl} alt="" />
                ) : null}
              </span>
              <span className="pin-save-title">{b.title}</span>
              <span className="muted small-text">{b.photoCount}장</span>
            </button>
          ))}
          <form
            className="pin-save-new"
            onSubmit={(e) => {
              e.preventDefault();
              void createAndSave();
            }}
          >
            <input value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="새 보드 이름" maxLength={40} />
            <button type="submit" disabled={busy || !newTitle.trim()}>
              만들고 저장
            </button>
          </form>
          {error && <p className="error small-text">{error}</p>}
        </div>
      )}
    </div>
  );
}

function BookmarkIcon() {
  return (
    <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
      <path d="M4 2h8a1 1 0 0 1 1 1v11l-5-3-5 3V3a1 1 0 0 1 1-1z" fill="currentColor" />
    </svg>
  );
}

/** 내가 올린 사진인지 (내 사진은 내 보드에 다시 저장할 필요가 없다) */
export const isMine = (pin: Pin, memberId?: string | null) => !!memberId && pin.owner.memberId === memberId;

/** 집 구경 사진의 "실제 집" 표시: 올린 사람이 직접 사는 공간을 찍은 사진 (스타일 사진은 표시 없음) */
export function HomeBadge({ large }: { large?: boolean }) {
  return (
    <span className={large ? "home-badge large" : "home-badge"} title="올린 분이 실제로 사는 집이에요">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M3.5 11.2 12 4l8.5 7.2V20a1 1 0 0 1-1 1H15v-5.5H9V21H4.5a1 1 0 0 1-1-1z" />
      </svg>
      실제 집
    </span>
  );
}
