"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { boardKindName, createBoard, myBoards, pinProduct, type BoardKind, type BoardSummary } from "@/lib/boards";
import { useSession } from "@/lib/session";
import { Loading, Busy } from "./Loading";

/**
 * "보드에 담기" 버튼 + 내 보드 고르기 팝오버.
 * 보드를 누르면 바로 담고, 없으면 그 자리에서 새 보드를 만들어 담는다. 로그인하지 않았으면 로그인으로 보낸다
 */
export function SaveToBoard({
  itemId,
  analysisId,
  size = "small",
  label = "담기",
}: {
  itemId: string;
  /** 어떤 방 분석을 보고 담았는지 */
  analysisId?: string;
  size?: "small" | "large";
  label?: string;
}) {
  const router = useRouter();
  const { member } = useSession();
  const [open, setOpen] = useState(false);
  const [boards, setBoards] = useState<BoardSummary[] | null>(null);
  const [savedTo, setSavedTo] = useState<Record<string, "new" | "already">>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [making, setMaking] = useState(false);
  const [title, setTitle] = useState("");
  const [kind, setKind] = useState<BoardKind>("HOME");
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setSavedTo({});
  }, [itemId]);

  // 바깥을 누르거나 Esc 면 닫는다
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    const escape = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  async function toggle() {
    if (!member) {
      router.push(`/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`);
      return;
    }
    if (open) {
      setOpen(false);
      return;
    }
    setOpen(true);
    setError(null);
    try {
      const list = await myBoards();
      setBoards(list);
      setMaking(list.length === 0);
      if (list.length === 0) setTitle("우리 집");
    } catch (e) {
      setError(e instanceof Error ? e.message : "보드를 불러오지 못했어요");
    }
  }

  async function saveTo(board: BoardSummary) {
    setBusy(board.boardId);
    setError(null);
    try {
      const added = await pinProduct(board.boardId, itemId, analysisId);
      setSavedTo((s) => ({ ...s, [board.boardId]: added ? "new" : "already" }));
      if (added) setBoards((list) => list?.map((b) => (b.boardId === board.boardId ? { ...b, pinCount: b.pinCount + 1 } : b)) ?? null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "담지 못했어요");
    } finally {
      setBusy(null);
    }
  }

  async function makeAndSave() {
    const value = title.trim();
    if (!value) {
      setError("보드 이름을 적어 주세요");
      return;
    }
    setBusy("new");
    setError(null);
    try {
      const board = await createBoard(kind, value);
      await pinProduct(board.boardId, itemId, analysisId);
      const summary: BoardSummary = {
        boardId: board.boardId,
        kind: board.kind,
        title: board.title,
        visibility: board.visibility,
        pinCount: 1,
        photoCount: 0,
        coverImageUrl: null,
        createdAt: board.createdAt,
      };
      setBoards((list) => [summary, ...(list ?? [])]);
      setSavedTo((s) => ({ ...s, [board.boardId]: "new" }));
      setMaking(false);
      setTitle("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "보드를 만들지 못했어요");
    } finally {
      setBusy(null);
    }
  }

  const savedCount = Object.keys(savedTo).length;
  return (
    <div className="save-board" ref={box}>
      <button
        type="button"
        className={size === "large" ? "button" : "button small"}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => void toggle()}
      >
        {savedCount > 0 ? "✓ 담았어요" : label}
      </button>
      {open && (
        <div className="save-board-pop" role="dialog" aria-label="담을 보드 고르기">
          <p className="save-board-head">어느 보드에 담을까요?</p>
          {!boards && !error && <Loading label="불러오는 중" className="small-text" />}
          {boards && boards.length > 0 && (
            <ul className="save-board-list">
              {boards.map((b) => {
                const state = savedTo[b.boardId];
                return (
                  <li key={b.boardId}>
                    <button type="button" disabled={busy !== null} onClick={() => void saveTo(b)}>
                      <span className="save-board-cover">
                        {b.coverImageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={b.coverImageUrl} alt="" onError={(e) => (e.currentTarget.style.visibility = "hidden")} />
                        ) : null}
                      </span>
                      <span className="save-board-name">
                        {b.title}
                        <span className="muted small-text">
                          {boardKindName[b.kind]} · {b.pinCount}개
                        </span>
                      </span>
                      <span className="save-board-state">
                        {busy === b.boardId ? "…" : state === "new" ? "담음 ✓" : state === "already" ? "이미 있어요" : "담기"}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          {boards && !making && (
            <button type="button" className="link-plain small-text" onClick={() => setMaking(true)}>
              + 새 보드 만들기
            </button>
          )}
          {boards && making && (
            <div className="save-board-new">
              <div className="chips">
                {(Object.keys(boardKindName) as BoardKind[]).map((k) => (
                  <button
                    key={k}
                    type="button"
                    className={kind === k ? "chip-option small on" : "chip-option small"}
                    onClick={() => setKind(k)}
                  >
                    {boardKindName[k]}
                  </button>
                ))}
              </div>
              <input
                value={title}
                maxLength={40}
                placeholder="보드 이름 (예: 우리 집, 거실)"
                onChange={(e) => setTitle(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && void makeAndSave()}
              />
              <button type="button" className="button small" disabled={busy !== null} onClick={() => void makeAndSave()}>
                {busy === "new" ? <Busy label="만드는 중" /> : "만들고 담기"}
              </button>
            </div>
          )}
          {error && <p className="error small-text">{error}</p>}
          {savedCount > 0 && (
            <Link href="/boards" className="save-board-go small-text">
              내 보드 보러 가기 ›
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
