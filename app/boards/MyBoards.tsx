"use client";

import { LockIcon } from "@/components/KindIcons";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createBoard, myBoards, renameBoard, type BoardSummary } from "@/lib/boards";
import { showToast } from "@/components/Toast";
import { useSession } from "@/lib/session";
import { Loading, Busy } from "@/components/Loading";

/** 내 보드 목록 + 새 보드 만들기. 로그인해야 볼 수 있다 */
export function MyBoards() {
  const router = useRouter();
  const { member } = useSession();
  const [boards, setBoards] = useState<BoardSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [making, setMaking] = useState(false);
  const [title, setTitle] = useState("");
  const [dialogError, setDialogError] = useState<string | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);

  // "새 보드"를 누르면 창을 연다 (열 때마다 빈 칸으로)
  useEffect(() => {
    if (making && !dialog.current?.open) {
      setTitle("");
      setDialogError(null);
      dialog.current?.showModal();
    }
  }, [making]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (member === null) router.replace("/login?next=/boards");
  }, [member, router]);

  useEffect(() => {
    if (!member) return;
    let stopped = false;
    myBoards()
      .then((list) => !stopped && setBoards(list))
      .catch((e: unknown) => !stopped && setError(e instanceof Error ? e.message : "보드를 불러오지 못했어요"));
    return () => {
      stopped = true;
    };
  }, [member]);

  async function make() {
    const value = title.trim();
    if (!value) {
      setDialogError("보드 이름을 적어 주세요");
      return;
    }
    setBusy(true);
    setDialogError(null);
    try {
      const board = await createBoard("INSPIRATION", value);
      router.push(`/boards/${board.boardId}`);
    } catch (e) {
      setDialogError(e instanceof Error ? e.message : "보드를 만들지 못했어요");
      setBusy(false);
    }
  }

  // 로그인 확인 중에도 같은 자리에 같은 머리를 그려 둔다 (가운데 좁은 상자 → 넓은 화면으로 바뀌며 화면이 좌우로 흔들리지 않게)
  if (!member)
    return (
      <div className="boards-page">
        <div className="boards-head">
          <div>
            <p className="eyebrow-lg">MY BOARD</p>
            <h1 className="display-sm boards-title">
              내 보드
              <span className="boards-lock">
                <LockIcon size={22} />
                <span className="sr-only">나만 보기</span>
              </span>
            </h1>
          </div>
        </div>
        <Loading label="불러오는 중" />
      </div>
    );

  return (
    <div className="boards-page">
      <div className="boards-head">
        <div>
          <p className="eyebrow-lg">MY BOARD</p>
          <h1 className="display-sm boards-title">
            내 보드
            {/* 보드는 나만 보는 아카이브: 제목 옆 자물쇠로 한눈에 (설명은 아래 작은 글씨) */}
            <span className="boards-lock">
              <LockIcon size={22} />
              <span className="sr-only">나만 보기</span>
            </span>
          </h1>
          <p className="boards-lead">
            좋아하는 인테리어 사진으로 <em>내 취향</em>을 모아 보세요.
          </p>
          <p className="boards-note">내 보드는 나만 볼 수 있어요. 사진마다 집 구경에 올릴 수 있어요.</p>
        </div>
        {/* 보드가 없을 때는 아래 빈 칸의 "새 보드 만들기"만 둔다 (버튼이 두 개 보이지 않게) */}
        {boards && boards.length > 0 && (
          <button type="button" className="button" onClick={() => setMaking(true)}>
            + 새 보드
          </button>
        )}
      </div>

      {/* 새 보드 만들기: 화면 가운데 작은 창 (바깥을 누르거나 Esc 로 닫힌다) */}
      <dialog
        ref={dialog}
        className="board-new-dialog"
        onClose={() => setMaking(false)}
        onClick={(e) => e.target === e.currentTarget && dialog.current?.close()}
      >
        <form
          className="board-new-form"
          onSubmit={(e) => {
            e.preventDefault();
            void make();
          }}
        >
          <div className="board-new-head">
            <h2>새 보드 만들기</h2>
            <button type="button" className="board-new-close" aria-label="닫기" onClick={() => dialog.current?.close()}>
              ×
            </button>
          </div>
          {/* 보드 쓰는 법: 새 보드를 만들 때 한 번 안내 */}
          <ol className="boards-steps v3">
            <li>
              <StepNo n={1} />
              <span>
                <strong>좋아하는 인테리어 사진 모으기</strong>
                <small>마음에 드는 방 사진을 올리거나 집 구경에서 저장해요</small>
              </span>
            </li>
            <li>
              <StepNo n={2} />
              <span>
                <strong>사진 속 가구와 닮은 상품 찾기</strong>
                <small>사진 속 가구를 누르면 비슷한 상품을 찾아 드려요</small>
              </span>
            </li>
            <li>
              <StepNo n={3} />
              <span>
                <strong>마음에 드는 사진만 집 구경에</strong>
                <small>보드는 나만 보는 아카이브예요. 사진마다 "집 구경에 올리기"를 켜면 그 사진만 보여요</small>
              </span>
            </li>
          </ol>
          <label className="board-new-label">
            보드 이름
            <input value={title} maxLength={40} placeholder="예: 따뜻한 원목 침실" onChange={(e) => setTitle(e.target.value)} />
          </label>
          <span className="board-new-count">{title.length}/40</span>
          {dialogError && <p className="error small-text">{dialogError}</p>}
          <div className="board-new-actions">
            <button type="button" className="button outline" onClick={() => dialog.current?.close()}>
              취소
            </button>
            <button type="submit" className="button" disabled={busy || !title.trim()}>
              {busy ? <Busy label="만드는 중" /> : "만들기"}
            </button>
          </div>
        </form>
      </dialog>

      {error && <p className="error">{error}</p>}
      {!boards && !error && <Loading label="불러오는 중" />}
      {boards && boards.length === 0 && (
        <section className="boards-empty">
          <p className="title-sm">아직 보드가 없어요</p>
          <p className="muted">새 보드를 만들고 내 취향에 맞는 인테리어 사진을 모아 보세요.</p>
          <div className="boards-empty-actions">
            <button type="button" className="button" onClick={() => setMaking(true)}>
              + 새 보드 만들기
            </button>
            <Link href="/start" className="button outline">
              내 공간 사진으로 추천받기
            </Link>
          </div>
        </section>
      )}
      {boards && boards.length > 0 && (
        <div className="board-grid">
          {boards.map((b) => (
            <BoardCard
              key={b.boardId}
              board={b}
              onRenamed={(title) => setBoards((list) => list?.map((x) => (x.boardId === b.boardId ? { ...x, title } : x)) ?? list)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * 보드 카드: 사진을 누르면 보드로 들어가고, 제목 옆 연필을 누르면 그 자리에서 이름만 바꾼다
 * (저장 버튼·Enter 로 저장, 취소 버튼·Esc 로 취소)
 */
function BoardCard({ board, onRenamed }: { board: BoardSummary; onRenamed: (title: string) => void }) {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(board.title);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const href = `/boards/${board.boardId}`;

  async function save() {
    const next = title.trim();
    if (!next || next === board.title) {
      setTitle(board.title);
      setEditing(false);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const saved = await renameBoard(board.boardId, next);
      onRenamed(saved.title);
      setEditing(false);
      showToast({ title: saved.title, message: "(으)로 이름을 바꿨어요" });
    } catch (e) {
      setError(e instanceof Error ? e.message : "이름을 바꾸지 못했어요");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="board-card">
      <Link href={href} className="board-cover">
        {board.coverImageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={board.coverImageUrl} alt="" loading="lazy" onError={(e) => (e.currentTarget.style.visibility = "hidden")} />
        ) : (
          <span className="muted small-text">비어 있어요</span>
        )}
      </Link>
      <span className="board-card-body">
        {editing ? (
          <span className="board-card-rename">
            <input
              value={title}
              maxLength={40}
              autoFocus
              disabled={busy}
              aria-label="보드 이름"
              onChange={(e) => setTitle(e.target.value)}
              onFocus={(e) => e.currentTarget.select()}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.nativeEvent.isComposing) void save();
                if (e.key === "Escape") {
                  setTitle(board.title);
                  setEditing(false);
                }
              }}
            />
            <span className="board-card-rename-actions">
              <button
                type="button"
                className="board-rename-cancel"
                disabled={busy}
                onClick={() => {
                  setTitle(board.title);
                  setEditing(false);
                }}
              >
                취소
              </button>
              <button type="button" className="board-rename-save" disabled={busy || !title.trim()} onClick={() => void save()}>
                {busy ? <Busy label="저장 중" /> : "저장"}
              </button>
            </span>
          </span>
        ) : (
          <span className="board-card-titlerow">
            <Link href={href} className="board-card-title">
              {board.title}
            </Link>
            <button
              type="button"
              className="board-card-edit"
              aria-label={`${board.title} 이름 바꾸기`}
              title="이름 바꾸기"
              onClick={() => {
                setTitle(board.title);
                setEditing(true);
              }}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M4 20h4l10.5-10.5a2.1 2.1 0 0 0-4-4L4 16v4z" />
                <path d="M13.5 6.5l4 4" />
              </svg>
            </button>
          </span>
        )}
        {error && <span className="error small-text">{error}</span>}
        <span className="board-card-meta">
          <span className="muted small-text">사진 {board.photoCount}장</span>
        </span>
      </span>
    </div>
  );
}

/** 단계 번호: 글꼴 위아래 여백과 상관없이 원 한가운데에 오도록 SVG 로 그린다 */
function StepNo({ n }: { n: number }) {
  return (
    <svg className="boards-step-no" viewBox="0 0 22 22" aria-hidden="true">
      <circle cx="11" cy="11" r="11" />
      {/* 숫자 아래선(baseline)을 기준으로: 글자 높이(약 0.72em)의 절반만큼 아래에 두면 원 한가운데 */}
      <text x="11" y="15.3" textAnchor="middle">
        {n}
      </text>
    </svg>
  );
}
