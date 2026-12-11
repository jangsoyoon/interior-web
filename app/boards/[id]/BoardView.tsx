"use client";

import {
  conflictOf,
  guessSpace,
  mySpaces,
  saveMySpace,
  savedSpaceOf,
  SPACE_LABEL,
  spaceKindOf,
  withRo,
  type MySpace,
  type SpaceKind,
} from "@/lib/spaces";
import { SpaceConflict } from "@/components/SpaceConflict";
import { ShareSwitch } from "@/components/ShareSwitch";
import { openModal } from "@/lib/modal";
import { TasteCompare } from "./TasteCompare";
import { HomeIcon, StarIcon } from "@/components/KindIcons";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Fragment, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ApiError } from "@/lib/api";
import {
  addBoardPhoto,
  markBoardPhoto,
  type BoardPhotoKind,
  FIND_IN_ROOM_EVENT,
  type FindInRoom,
  boardSaves,
  deleteBoard,
  findInBoardPhoto,
  getBoard,
  removeBoardPhoto,
  renameBoard,
  similarToBoardPiece,
  unpinProduct,
  type Board,
  type BoardPhoto,
  type BoardSaves,
} from "@/lib/boards";
import { categoryName, getAnalysis, productHref, roomForName, type Item, type RoomAnalysis, type RoomFor } from "@/lib/room";
import { josa, PhotoSpots, validBox } from "@/components/PhotoSpots";
import { ShopCard, ShopGrid } from "@/components/ShopCard";
import { showToast } from "@/components/Toast";
import { Loading, Busy } from "@/components/Loading";

const POLL_MS = 2000;

/**
 * 보드 하나 (나만 보는 아카이브: 주인만 본다. 집 구경 공개는 사진마다 정한다).
 * 주인이면 이름을 바꾸고, 상품을 빼고, (추구미 보드면) 사진을 올리고 뺄 수 있다
 */
export function BoardView({ boardId }: { boardId: string }) {
  const router = useRouter();
  const [board, setBoard] = useState<Board | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState(false);
  const [title, setTitle] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [saves, setSaves] = useState<BoardSaves | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  // ⋯ 메뉴: 바깥을 누르거나 Esc 면 닫는다
  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenuOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  async function reload() {
    const next = await getBoard(boardId);
    setBoard(next);
    return next;
  }

  useEffect(() => {
    let stopped = false;
    getBoard(boardId)
      .then((b) => {
        if (stopped) return;
        setBoard(b);
        // 집 구경 사진에서 넘어오면(?photo=) 그 사진 창을 바로 연다. 아니면 목록만 보여 준다
        const wanted = new URLSearchParams(window.location.search).get("photo");
        const first = b.photos.find((p) => p.analysisId === wanted);
        if (first) setSelected(first.analysisId);
      })
      .catch((e: unknown) => {
        if (stopped) return;
        setError(e instanceof ApiError && e.status === 404 ? "보드를 찾을 수 없어요" : "보드를 불러오지 못했어요");
      });
    // 다른 보드에 저장된 수 (서버가 예전 버전이라 없으면 그냥 감춘다)
    boardSaves(boardId)
      .then((v) => !stopped && setSaves(v))
      .catch(() => !stopped && setSaves(null));
    return () => {
      stopped = true;
    };
  }, [boardId]);

  async function act(work: () => Promise<void>) {
    setBusy(true);
    setMessage(null);
    try {
      await work();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "처리하지 못했어요");
    } finally {
      setBusy(false);
    }
  }

  if (error) {
    return (
      <section className="panel narrow center">
        <p className="error">{error}</p>
        <Link href="/boards" className="button">
          내 보드로
        </Link>
      </section>
    );
  }
  if (!board) return <Loading label="불러오는 중" />;


  return (
    <div className="board-page">
      {board.editable && (
        <Link href="/boards" className="back-link">
          <span aria-hidden="true">←</span> 내 보드
        </Link>
      )}

      <section className="board-top v2">
        <div className="board-top-text">
          <p className="eyebrow">내 취향 보드</p>
          {editingTitle ? (
            <div className="input-row">
              <input
                value={title}
                maxLength={40}
                autoFocus
                onChange={(e) => setTitle(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && void saveTitle()}
              />
              <button type="button" className="button small" disabled={busy} onClick={() => void saveTitle()}>
                저장
              </button>
              <button type="button" className="button small ghost" onClick={() => setEditingTitle(false)}>
                취소
              </button>
            </div>
          ) : (
            <h1 className="display-sm board-title">{board.title}</h1>
          )}
          {/* 제목 아래 한 줄: 사진 수 · 저장 수 */}
          <div className="board-meta">
            {board.owner && !board.editable && <span>{board.owner.nickname}님의 보드</span>}
            <span>사진 {board.photos.length}장</span>
            {saves && (
              <span className="board-saves" title="이 보드에 올린 사진이 다른 사람 보드에 저장된 수">
                <BookmarkIcon />
                저장 {saves.total}
              </span>
            )}
          </div>
        </div>
        {/* 오른쪽: ⋯ 메뉴 (보드는 나만 보는 아카이브라 공개 여부는 없다. 집 구경 공개는 사진마다) */}
        {board.editable && !editingTitle && (
          <div className="board-actions">
            {/* 이름 바꾸기·삭제는 자주 쓰지 않으니 ⋯ 메뉴 안에 */}
            <div className="board-more" ref={menuRef}>
              <button
                type="button"
                className="board-more-button"
                aria-label="보드 설정"
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen((o) => !o)}
              >
                <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                  <circle cx="5" cy="12" r="1.8" />
                  <circle cx="12" cy="12" r="1.8" />
                  <circle cx="19" cy="12" r="1.8" />
                </svg>
              </button>
              {menuOpen && (
                <div className="board-more-menu" role="menu">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      setTitle(board.title);
                      setEditingTitle(true);
                    }}
                  >
                    이름 바꾸기
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    className="danger"
                    onClick={() => {
                      setMenuOpen(false);
                      setConfirmDelete(true);
                    }}
                  >
                    보드 삭제
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      {confirmDelete && (
        <div className="confirm-box">
          <p>
            <strong>{board.title}</strong> 보드를 지울까요?
          </p>
          <p className="muted small-text">
            올린 사진 {board.photos.length}장(사진 파일과 분석까지){board.items.length > 0 ? `과 예전에 담은 상품 ${board.items.length}개` : ""}이 함께 지워지고 되돌릴 수
            없어요.
          </p>
          <div className="confirm-actions">
            <button type="button" className="button small ghost" onClick={() => setConfirmDelete(false)}>
              취소
            </button>
            <button
              type="button"
              className="button small"
              disabled={busy}
              onClick={() =>
                void act(async () => {
                  await deleteBoard(board.boardId);
                  router.replace("/boards");
                })
              }
            >
              지우기
            </button>
          </div>
        </div>
      )}
      {message && <p className="alert">{message}</p>}

      {(
        <PhotoSection
          board={board}
          saves={saves}
          selected={selected}
          onSelect={setSelected}
          onChanged={async (nextSelected) => {
            const next = await reload();
            // 사진을 올리거나 뺀 뒤에는 창을 닫아 둔다 (올린 사진의 제품 찾기는 알림 버튼이나 사진을 눌러서)
            setSelected(nextSelected && next.photos.some((p) => p.analysisId === nextSelected) ? nextSelected : null);
          }}
        />
      )}

      {board.items.length > 0 && (
      <section className="board-items">
        <h2 className="section-title">
          예전에 담은 상품 <span className="muted">{board.items.length}</span>
        </h2>
        <p className="muted small-text">이제 마음에 든 상품은 북마크·장바구니에 담아요. 보드는 좋아하는 인테리어 사진을 모으는 곳이에요.</p>
        {board.items.length > 0 && (
          <div className="cards">
            {board.items.map((item) => (
              <article key={item.itemId} className="card">
                <Link href={productHref(item.itemId)} className="card-image">
                  {item.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={item.imageUrl} alt={item.name} loading="lazy" />
                  ) : (
                    <span className="muted small-text">사진 없음</span>
                  )}
                </Link>
                <div className="card-body">
                  <p className="eyebrow">{categoryName(item.category)}</p>
                  <h3 className="card-name" title={item.name}>
                    <Link href={productHref(item.itemId)}>{item.name}</Link>
                  </h3>
                  {board.editable && (
                    <div className="card-actions">
                      <button
                        type="button"
                        className="link-plain small-text"
                        disabled={busy}
                        onClick={() =>
                          void act(async () => {
                            await unpinProduct(board.boardId, item.itemId);
                            setBoard({ ...board, items: board.items.filter((i) => i.itemId !== item.itemId) });
                          })
                        }
                      >
                        보드에서 빼기
                      </button>
                    </div>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
      )}
    </div>
  );

  async function saveTitle() {
    const value = title.trim();
    if (!value) {
      setMessage("보드 이름을 적어 주세요");
      return;
    }
    await act(async () => {
      setBoard(await renameBoard(board!.boardId, value));
      setEditingTitle(false);
    });
  }
}

/**
 * 추구미 사진들. 사진을 고르면 크게 보여 주고, 사진 속 가구마다 + 를 찍는다.
 * + 를 누르면 그 가구와 닮은 상품 목록 (누르면 상품 상세 → 어울리는 조합)
 */
function PhotoSection({
  board,
  saves,
  selected,
  onSelect,
  onChanged,
}: {
  board: Board;
  saves: BoardSaves | null;
  selected: string | null;
  onSelect: (analysisId: string | null) => void;
  onChanged: (nextSelected?: string | null) => Promise<void>;
}) {
  const file = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const photo = board.photos.find((p) => p.analysisId === selected) ?? null;
  const [side, setSide] = useState<HTMLElement | null>(null);
  const [results, setResults] = useState<HTMLElement | null>(null);

  // 고른 사진은 바로 올리지 않고 "우리 집 사진인가요, 스타일 사진인가요?"를 먼저 묻는다
  const [pending, setPending] = useState<{ file: File; preview: string } | null>(null);
  // "다른 사진으로 올리기": 새 사진을 올리고 나면 이 사진을 보드에서 뺀다
  const replacing = useRef<string | null>(null);

  function replaceWithAnother(analysisId: string) {
    replacing.current = analysisId;
    onSelect(null);
    file.current?.click();
  }

  async function upload(f: File, pick: PhotoPick) {
    setPending(null);
    setUploading(true);
    setError(null);
    try {
      const analysis = await addBoardPhoto(board.boardId, f, pick.kind, pick.shared);
      // 우리 집 사진이면 내 공간에도 (같은 공간 종류가 있으면 고른 대로 교체하거나 따로 추가)
      if (pick.kind === "MY_HOME" && pick.space !== undefined) {
        await saveMySpace({ analysisId: analysis.analysisId, space: pick.space, replaceSpaceId: pick.replaceSpaceId });
      }
      if (replacing.current) {
        await removeBoardPhoto(board.boardId, replacing.current).catch(() => undefined);
        replacing.current = null;
      }
      // 올리면 먼저 "저장했어요"로 알리고 목록에 쌓아 둔다. 제품 찾기는 원할 때 (알림 버튼이나 사진을 눌러서)
      await onChanged(null);
      showToast({
        message: "사진을 보드에 저장했어요",
        imageUrl: URL.createObjectURL(f),
        action: { label: "사진 속 제품 찾기", run: () => onSelect(analysis.analysisId) },
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "사진을 올리지 못했어요");
    } finally {
      setUploading(false);
      if (file.current) file.current.value = "";
    }
  }

  async function remove(p: BoardPhoto) {
    setError(null);
    try {
      await removeBoardPhoto(board.boardId, p.analysisId);
      await onChanged(null);
      showToast({ message: "보드에서 삭제했어요", imageUrl: p.url });
    } catch (e) {
      setError(e instanceof Error ? e.message : "사진을 빼지 못했어요");
    }
  }

  return (
    <section className="board-photos">
      <div className="board-photos-head">
        <h2 className="section-title">
          모은 사진 {board.photos.length > 0 && <span className="muted">{board.photos.length}</span>}
        </h2>
        {board.editable && (
          <>
            <input
              ref={file}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) setPending({ file: f, preview: URL.createObjectURL(f) });
              }}
            />
            {/* 사진이 있으면 올리기 버튼은 왼쪽 사진 줄 맨 위 칸으로 (제목 줄 오른쪽 끝에 동떨어져 있지 않게) */}
          </>
        )}
      </div>
      {error && <p className="alert">{error}</p>}
      {pending && (
        <PhotoKindAsk
          file={pending.file}
          preview={pending.preview}
          onPick={(pick) => void upload(pending.file, pick)}
          onCancel={() => {
            setPending(null);
            replacing.current = null;
            if (file.current) file.current.value = "";
          }}
        />
      )}

      {board.photos.length === 0 ? (
        board.editable ? (
          <button type="button" className="board-upload-empty" disabled={uploading} onClick={() => file.current?.click()}>
            <span className="board-upload-plus" aria-hidden="true">
              +
            </span>
            <strong>{uploading ? <Busy label="올리는 중" /> : "좋아하는 인테리어 사진을 올려 보세요"}</strong>
            <span className="muted">내 취향에 맞는 사진을 모아 두면, 사진 속 가구와 닮은 상품을 찾아 드려요. 사진의 위치 정보는 지우고 저장해요.</span>
          </button>
        ) : (
          <p className="muted">올린 사진이 없어요.</p>
        )
      ) : (
        // 핀터레스트 보드처럼 사진을 높이 제각각 흘려 쌓고, 누르면 큰 창에서 + 로 닮은 상품을 찾는다
        <>
          <BoardMasonry
            leading={
              board.editable ? (
                <button type="button" className="board-tile-add" disabled={uploading} onClick={() => file.current?.click()}>
                  <span aria-hidden="true">+</span>
                  {uploading ? <Busy label="올리는 중" /> : "사진 올리기"}
                </button>
              ) : null
            }
          >
            {board.photos.map((p) => (
              <button key={p.analysisId} type="button" className="board-tile" onClick={() => onSelect(p.analysisId)} aria-label="사진 속 제품 찾기">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.url} alt="" loading="lazy" onError={(e) => (e.currentTarget.style.visibility = "hidden")} />
                {p.photoKind === "MY_HOME" && (
                  <span className="board-tile-kind" title="우리 집 사진" aria-label="우리 집 사진">
                    <HomeIcon size={14} />
                  </span>
                )}
                {/* 오른쪽 위 "삭제" 알약 (마우스를 올리면). 내가 올린 사진이든 저장해 온 사진이든 같은 모양·같은 동작 */}
                {board.editable && (
                  <span
                    role="button"
                    tabIndex={0}
                    className="board-tile-pill"
                    title="보드에서 삭제"
                    onClick={(e) => {
                      e.stopPropagation();
                      void remove(p);
                    }}
                    onKeyDown={(e) => {
                      if (e.key !== "Enter" && e.key !== " ") return;
                      e.preventDefault();
                      e.stopPropagation();
                      void remove(p);
                    }}
                  >
                    삭제
                  </span>
                )}
                {/* 오른쪽 아래 돋보기: 평소엔 작은 동그라미, 마우스를 올리면 "사진 속 제품 찾기"로 펼쳐진다 (핀터레스트 렌즈처럼) */}
                <span className="board-tile-lens" aria-hidden="true">
                  <svg viewBox="0 0 24 24">
                    <circle cx="11" cy="11" r="6.5" />
                    <path d="M16 16l4.5 4.5" />
                  </svg>
                  <span>사진 속 제품 찾기</span>
                </span>
                {(saves?.byPhoto[p.analysisId] ?? 0) > 0 && (
                  <span className="board-thumb-saves" aria-label={`${saves?.byPhoto[p.analysisId]}번 저장됨`}>
                    <BookmarkIcon />
                    {saves?.byPhoto[p.analysisId]}
                  </span>
                )}
              </button>
            ))}
          </BoardMasonry>
          {photo && (
            <PhotoDialog
              onClose={() => onSelect(null)}
            >
              <div className="board-dialog-body">
                <PhotoDetail
                  key={photo.analysisId}
                  board={board}
                  photo={photo}
                  onReplace={board.editable && !photo.saved && !photo.credit ? () => replaceWithAnother(photo.analysisId) : undefined}
                  pickerContainer={side}
                  resultsContainer={results}
                />
                {/* 오른쪽: 맨 위에 이 사진 설정(종류·내 공간·집 구경·빼기), 그 아래 사진 속 + 를 누르면 닮은 상품 */}
                <aside className="board-side" aria-label="닮은 상품">
                  {board.editable && (
                    <PhotoKindBar
                      board={board}
                      photo={photo}
                      own={!photo.saved && !photo.credit}
                      onChanged={() => onChanged(photo.analysisId)}
                    />
                  )}
                  <div ref={setSide} className="board-side-picks" />
                </aside>
              </div>
              {/* 닮은 상품은 창 아래 전체 폭에 (좁은 오른쪽 칸에 넣으면 상품이 작게 보인다) */}
              <div ref={setResults} className="board-dialog-results" />
            </PhotoDialog>
          )}
        </>
      )}
    </section>
  );
}

/** 사진 하나: 분석이 끝날 때까지 기다렸다가 가구마다 + 를 찍고, 고른 가구와 닮은 상품을 보여 준다 */
export function PhotoDetail({
  board,
  photo,
  onReplace,
  captionContainer,
  resultsContainer,
  pickerContainer,
}: {
  board: Pick<Board, "boardId">;
  photo: BoardPhoto;
  /** 내 보드: 사진 속 제품을 못 찾았을 때 "다른 사진으로 올리기" */
  onReplace?: () => void;
  /** 안내 문구("+ 를 누르면…")를 사진 아래가 아닌 다른 자리에 그리고 싶을 때 */
  captionContainer?: HTMLElement | null;
  /** 닮은 상품 목록만 따로 넓은 자리(창 아래 전체 폭)에 그리고 싶을 때 */
  resultsContainer?: HTMLElement | null;
  /** 닮은 상품 목록을 사진 밑이 아닌 다른 자리(넓은 곳)에 그리고 싶을 때 */
  pickerContainer?: HTMLElement | null;
}) {
  const [analysis, setAnalysis] = useState<RoomAnalysis | null>(null);
  const [active, setActive] = useState<number | null>(null);
  const [items, setItems] = useState<Item[] | null>(null);
  const [itemsError, setItemsError] = useState(false);

  // 방금 올린 사진은 분석 중이라 끝날 때까지 묻는다
  useEffect(() => {
    let stopped = false;
    async function poll() {
      try {
        const current = await getAnalysis(photo.analysisId);
        if (stopped) return;
        setAnalysis(current);
        if (current.status !== "DONE" && current.status !== "FAILED") setTimeout(poll, POLL_MS);
      } catch {
        if (!stopped) setAnalysis(null);
      }
    }
    void poll();
    return () => {
      stopped = true;
    };
  }, [photo.analysisId]);

  const furniture = analysis?.profile?.furniture ?? [];
  const spotted = furniture.map((f, index) => ({ f, index })).filter(({ f }) => validBox(f.box));

  // 처음엔 아무 가구도 고르지 않는다 (+ 를 눌러야 닮은 상품이 뜬다)

  // 비교 팝업의 [찾아보기]로 왔으면 "내 공간에 맞춘" 모드: 닮은 상품 중 내 공간 가구와 어울리는 것을 앞세운다
  const [room, setRoom] = useState<{ roomAnalysisId: string; spaceName: string; roomFor: string | null } | null>(null);

  useEffect(() => {
    if (active === null) return;
    let stopped = false;
    setItems(null);
    setItemsError(false);
    similarToBoardPiece(board.boardId, photo.analysisId, active, 12, room ? { inRoom: room.roomAnalysisId, roomFor: room.roomFor } : undefined)
      .then((r) => !stopped && setItems(r.items))
      .catch(() => !stopped && setItemsError(true));
    return () => {
      stopped = true;
    };
  }, [board.boardId, photo.analysisId, active, room]);

  const status = analysis?.status;
  // 사진 속 가구를 못 찾았으면 (내 보드에서) 다른 사진으로 올리기를 권한다
  const notFound = status === "FAILED" || (status === "DONE" && spotted.length === 0);
  const caption = (
    <div className="board-photo-caption">
      <span className="muted small-text">
        {status === "FAILED" || (status === "DONE" && spotted.length === 0)
          ? "사진 속 제품을 못 찾겠어요"
          : status !== "DONE"
            ? <Busy label="사진 속 가구를 읽는 중이에요" />
            : "+ 를 누르면 그 가구와 닮은 상품을 찾아요"}
      </span>
      {notFound && onReplace && (
        <button type="button" className="link-plain small-text" onClick={onReplace}>
          다른 사진으로 올리기
        </button>
      )}
    </div>
  );
  const activeName = active !== null && furniture[active] ? categoryName(furniture[active].category) : null;

  // ── 사진에서 또 찾기 (+ 로 안 찍힌 품목) ──
  const [finding, setFinding] = useState<{ category: string; missed: boolean } | null>(null);
  async function findMore(category: string) {
    setFinding({ category, missed: false });
    try {
      const { index } = await findInBoardPhoto(board.boardId, photo.analysisId, category);
      if (index !== null) {
        setFinding(null);
        setActive(index);
        return;
      }
      // 워커가 찾는 동안 분석을 다시 읽는다. 그 품목이 생기면 바로 그 + 를 고른다 (30초가 지나면 못 찾은 것으로)
      const until = Date.now() + 30_000;
      while (Date.now() < until) {
        await new Promise((r) => setTimeout(r, POLL_MS));
        const current = await getAnalysis(photo.analysisId);
        const found = (current.profile?.furniture ?? []).findIndex((f) => f.category === category && validBox(f.box));
        if (found >= 0) {
          setAnalysis(current);
          setFinding(null);
          setActive(found);
          return;
        }
        // 워커가 못 찾았다고 알려 왔으면 기다리지 않고 바로
        if (current.missedFinds?.includes(category)) break;
      }
      setFinding({ category, missed: true });
    } catch {
      setFinding({ category, missed: true });
    }
  }
  // 비교 팝업의 [찾아보기]: 그 품목을 고르고 내 공간에 맞춘 목록을 연다 (사진에 그 품목이 아직 없으면 찾아 달라고 한 뒤)
  const furnitureRef = useRef(furniture);
  furnitureRef.current = furniture;
  const findMoreRef = useRef(findMore);
  findMoreRef.current = findMore;
  const pickerRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const on = (e: Event) => {
      const d = (e as CustomEvent<FindInRoom>).detail;
      if (!d || d.analysisId !== photo.analysisId) return;
      setRoom({ roomAnalysisId: d.roomAnalysisId, spaceName: d.spaceName, roomFor: d.roomFor });
      const index = furnitureRef.current.findIndex((f) => f.category === d.category);
      if (index >= 0) setActive(index);
      else void findMoreRef.current(d.category);
      setTimeout(() => pickerRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 300);
    };
    window.addEventListener(FIND_IN_ROOM_EVENT, on);
    return () => window.removeEventListener(FIND_IN_ROOM_EVENT, on);
  }, [photo.analysisId]);

  const finder =
    status === "DONE" ? (
      <FindMorePanel
        spotted={spotted.map(({ f, index }) => ({ index, label: categoryName(f.category), category: f.category }))}
        active={active}
        onPick={(i) => {
          setFinding(null);
          // 고른 칩을 다시 누르면 해제 (닮은 상품 목록도 닫힌다)
          setActive((cur) => (cur === i ? null : i));
        }}
        finding={finding}
        onFind={(c) => void findMore(c)}
      />
    ) : null;

  const picker = activeName ? (
        <section className="picker list board-picker" ref={pickerRef}>
          <div className="picker-head">
            {room ? (
              <>
                <p className="picker-title">
                  {room.spaceName}에 맞춘 {activeName}
                </p>
                <p className="picker-sub muted small-text">
                  사진 속 {activeName}
                  {josa(activeName, "과", "와")} 닮으면서 내 공간 가구와 어울리는 순서예요
                  <button type="button" className="link-plain" onClick={() => setRoom(null)}>
                    닮은 상품만 보기
                  </button>
                </p>
              </>
            ) : (
              <>
                <p className="picker-title">
                  사진 속 {activeName}
                  {josa(activeName, "과", "와")} 닮은 상품
                </p>
                <p className="picker-sub muted small-text">상품을 누르면 자세히 보고, 어울리는 조합까지 볼 수 있어요</p>
              </>
            )}
          </div>
          {itemsError && <p className="error small-text">상품을 불러오지 못했어요</p>}
          {!items && !itemsError && <Loading label="찾는 중" className="small-text" />}
          {items && items.length === 0 && <p className="muted small-text">닮은 상품이 없어요</p>}
          {items && items.length > 0 && (
            <ShopGrid>
              {items.map((item) => (
                <ShopCard key={item.itemId} product={item} />
              ))}
            </ShopGrid>
          )}
        </section>
  ) : null;

  return (
    <div className="board-photo-detail">
      <div className="board-photo-main">
        <div className="flow-frame">
          <PhotoSpots
            src={photo.url}
            alt="원하는 스타일 사진"
            spots={spotted.map(({ f, index }) => ({
              key: `${f.category}-${index}`,
              box: f.box!,
              label: categoryName(f.category),
              on: active === index,
              onPick: () => setActive((cur) => (cur === index ? null : index)),
            }))}
          />
          {/* 외부 사진(Unsplash)만: 이용 규칙상 작가·출처 표기는 남기되, 사진 구석에 아주 작게 */}
          {photo.credit && (
            <span className="photo-credit-badge">
              <a href={photo.credit.authorUrl} target="_blank" rel="noopener noreferrer">
                {photo.credit.authorName}
              </a>
              {" · "}
              <a href={photo.credit.pageUrl} target="_blank" rel="noopener noreferrer">
                Unsplash
              </a>
            </span>
          )}
        </div>
        {captionContainer ? createPortal(caption, captionContainer) : caption}
      </div>

      {resultsContainer ? (
        <>
          {finder && pickerContainer && createPortal(finder, pickerContainer)}
          {picker && createPortal(picker, resultsContainer)}
        </>
      ) : (
        (finder || picker) &&
        (pickerContainer ? (
          createPortal(
            <>
              {finder}
              {picker}
            </>,
            pickerContainer,
          )
        ) : (
          picker
        ))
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

/** 보드 사진을 높이 제각각으로 쌓는다: 칸 수는 폭으로 정하고, 앞에서부터 칸을 돌아가며 채운다 */
function BoardMasonry({ leading, children }: { leading: React.ReactNode; children: React.ReactNode[] }) {
  const box = useRef<HTMLDivElement>(null);
  const [columns, setColumns] = useState(5);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const fit = () => setColumns(Math.max(2, Math.min(5, Math.floor((el.clientWidth + 16) / 236))));
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  // 맨 앞 칸(사진 올리기)에도 key 를 붙인다 (없으면 React 가 목록 key 경고를 낸다)
  const items = [...(leading ? [<Fragment key="leading">{leading}</Fragment>] : []), ...children];
  const lanes: React.ReactNode[][] = Array.from({ length: columns }, () => []);
  items.forEach((item, i) => lanes[i % columns].push(item));
  return (
    <div className="board-masonry" ref={box} style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
      {lanes.map((lane, c) => (
        <div key={c} className="board-lane">
          {lane}
        </div>
      ))}
    </div>
  );
}

/** 사진 크게 보기 창: 바깥·Esc·× 로 닫는다 */
function PhotoDialog({ onClose, actions, children }: { onClose: () => void; actions?: React.ReactNode; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (el && !el.open) el.showModal();
  }, []);
  return (
    <dialog ref={ref} className="board-photo-dialog" onClose={onClose} onClick={(e) => e.target === e.currentTarget && ref.current?.close()}>
      {/* 오른쪽 위: [휴지통] [×] 같은 모양 동그라미 두 개 */}
      {actions && <div className="board-dialog-actions">{actions}</div>}
      <button type="button" className="board-dialog-close" aria-label="닫기" onClick={() => ref.current?.close()}>
        {/* 글자 × 는 글꼴에 따라 아래로 치우쳐서 그림으로 가운데에 */}
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
      {children}
    </dialog>
  );
}

/** 사진에서 더 찾을 만한 품목 (카탈로그 이름) 과 화면 이름 */
const FIND_CANDIDATES: { category: string; label: string }[] = [
  { category: "Comforter Sets", label: "침구" },
  { category: "Throw Pillow Covers", label: "쿠션" },
  { category: "Throws", label: "블랭킷" },
  { category: "Area Rugs", label: "러그" },
  { category: "Curtains", label: "커튼·블라인드" },
  { category: "Wall Art", label: "벽 그림·포스터" },
  { category: "Wall Mirrors", label: "거울" },
  { category: "Picture Frames", label: "액자" },
  { category: "Wall Clocks", label: "벽시계" },
  { category: "Vases", label: "화병" },
  { category: "Nightstands", label: "협탁" },
  { category: "Dressers", label: "서랍장" },
  { category: "Bookcases", label: "책장" },
];
/** 아직 카탈로그에 상품이 없는 품목: 찾아도 보여 줄 상품이 없어서 바로 알린다 */
const NOT_IN_CATALOG: [RegExp, string][] = [
  [/조명|전등|펜던트|램프|스탠드|무드등/, "조명"],
  [/소파|쇼파/, "소파"],
  [/거실\s*테이블|커피\s*테이블|좌식/, "거실 테이블"],
  [/TV|티비|거실장/i, "TV장"],
];
/** 입력한 말 → 품목 (짧은 별칭도 받는다) */
const FIND_ALIASES: [RegExp, string][] = [
  [/침구|이불|이불커버|베딩|duvet/i, "Comforter Sets"],
  [/쿠션|베개커버/, "Throw Pillow Covers"],
  [/블랭킷|담요|스로우/, "Throws"],
  [/러그|카펫|매트/, "Area Rugs"],
  [/커튼|블라인드|버티컬/, "Curtains"],
  [/액자|사진\s*틀/, "Picture Frames"],
  [/그림|포스터|아트/, "Wall Art"],
  [/시계/, "Wall Clocks"],
  [/화병|꽃병/, "Vases"],
  [/협탁|사이드\s*테이블/, "Nightstands"],
  [/책장|선반|수납장/, "Bookcases"],
  [/침대|프레임/, "Beds"],
  [/의자|체어/, "Chairs"],
  [/책상|데스크/, "Desks"],
  [/서랍/, "Dressers"],
  [/거울/, "Wall Mirrors"],
  [/식탁|테이블/, "Tables"],
];

/**
 * 사진 창 오른쪽: "사진 속 제품 찾기".
 *  ① 사진에서 찾은 것 (+ 와 같은 것, 누르면 그 가구의 닮은 상품)
 *  ② 다른 것도 찾아볼까요? (직접 입력 또는 추천 칩 → 워커가 사진에서 찾아 + 를 새로 찍는다)
 */
function FindMorePanel({
  spotted,
  active,
  onPick,
  finding,
  onFind,
}: {
  spotted: { index: number; label: string; category: string }[];
  active: number | null;
  onPick: (index: number) => void;
  finding: { category: string; missed: boolean } | null;
  onFind: (category: string) => void;
}) {
  const [text, setText] = useState("");
  const [unknown, setUnknown] = useState(false);
  const [notSold, setNotSold] = useState<string | null>(null);
  const have = new Set(spotted.map((s) => s.category));
  const chips = FIND_CANDIDATES.filter((c) => !have.has(c.category)).slice(0, 9);
  const label = (category: string) => FIND_CANDIDATES.find((c) => c.category === category)?.label ?? categoryName(category);
  const busy = !!finding && !finding.missed;

  function submit() {
    const q = text.trim();
    if (!q) return;
    const missing = NOT_IN_CATALOG.find(([re]) => re.test(q));
    if (missing) {
      setUnknown(false);
      setNotSold(missing[1]);
      return;
    }
    setNotSold(null);
    const hit = FIND_ALIASES.find(([re]) => re.test(q));
    if (!hit) {
      setUnknown(true);
      return;
    }
    find(hit[1]);
  }

  // 새로 찾기 시작하면 앞의 안내(못 찾음·팔지 않음·모르는 말)와 입력을 지운다 (안내는 마지막 것 하나만)
  function find(category: string) {
    setUnknown(false);
    setNotSold(null);
    setText("");
    onFind(category);
  }

  return (
    <section className="photo-side">
      <header className="photo-side-head">
        <p className="photo-side-eyebrow">사진 속 제품 찾기</p>
        <h3>어떤 걸 찾아 드릴까요?</h3>
      </header>

      {spotted.length > 0 && (
        <div className="photo-side-block">
          <p className="photo-side-label">사진에서 찾은 것</p>
          <div className="photo-side-chips">
            {spotted.map((s) => (
              <button key={s.index} type="button" className={active === s.index ? "side-spot on" : "side-spot"} onClick={() => {
                setNotSold(null);
                setUnknown(false);
                onPick(s.index);
              }}>
                <span className="side-spot-dot" aria-hidden="true">+</span>
                {s.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="photo-side-block">
        <p className="photo-side-label">다른 것도 찾아볼까요?</p>
        <form
          className="photo-side-search"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="11" cy="11" r="6.5" />
            <path d="M16 16l4.5 4.5" />
          </svg>
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder="노란 침구, 쿠션, 블라인드…" disabled={busy} aria-label="사진에서 찾을 것" />
          <button type="submit" disabled={busy || !text.trim()}>
            찾기
          </button>
        </form>
        {chips.length > 0 && (
          <div className="photo-side-chips">
            {chips.map((c) => (
              <button key={c.category} type="button" disabled={busy} className={finding?.category === c.category && busy ? "suggest on" : "suggest"} onClick={() => find(c.category)}>
                {c.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {busy && <Loading className="small-text photo-side-status" label={`사진에서 ${label(finding!.category)}${josa(label(finding!.category), "을", "를")} 찾는 중이에요`} />}
      {finding?.missed && !notSold && !unknown && (
        <p className="photo-side-status miss">
          사진에서 {label(finding.category)}{josa(label(finding.category), "을", "를")} 찾지 못했어요. 다른 걸 골라 보세요.
        </p>
      )}
      {unknown && <p className="photo-side-status miss">어떤 제품인지 모르겠어요. 아래 칩에서 골라 주세요.</p>}
      {notSold && (
        <p className="photo-side-status miss">
          {notSold}{josa(notSold, "은", "는")} 아직 룸메이트에서 팔지 않는 품목이라 닮은 상품을 보여 드릴 수 없어요.
        </p>
      )}
    </section>
  );
}

interface PhotoPick {
  kind: BoardPhotoKind;
  shared: boolean;
  /** 우리 집 사진을 내 공간에도 저장할 때 공간 종류 (undefined 면 저장하지 않음) */
  space?: SpaceKind | null;
  replaceSpaceId?: string;
}

/**
 * 사진을 고르면 올리기 전에 한 카드에서 묻는다.
 * ① 어떤 사진인지 (우리 집 / 스타일) ② 우리 집이면 어떤 공간인지 (사진을 보고 미리 골라 둔다)
 * ③ 집 구경 공개 (사진 한 장 단위, 기본은 나만 보기). 같은 공간이 이미 있으면 교체할지 묻는다
 */
function PhotoKindAsk({
  file,
  preview,
  onPick,
  onCancel,
}: {
  file: File;
  preview: string;
  onPick: (pick: PhotoPick) => void;
  onCancel: () => void;
}) {
  const [kindOf, setKindOf] = useState<BoardPhotoKind | null>(null);
  const [shared, setShared] = useState(false);
  const [space, setSpace] = useState<SpaceKind | null>(null);
  const [guess, setGuess] = useState<SpaceKind | null>(null);
  const [guessing, setGuessing] = useState(false);
  const [spaces, setSpaces] = useState<MySpace[] | null>(null);
  const [asking, setAsking] = useState<MySpace | null>(null);
  const picked = useRef(false);
  const home = kindOf === "MY_HOME";

  // 우리 집을 고르면 공간 종류 알아보기와 내 공간 목록을 함께 가져온다 (한 번만)
  const started = useRef(false);
  useEffect(() => {
    if (!home || started.current) return;
    started.current = true;
    setGuessing(true);
    guessSpace(file)
      .then((k) => {
        setGuess(k);
        if (k && !picked.current) setSpace(k);
      })
      .catch(() => undefined)
      .finally(() => setGuessing(false));
    mySpaces()
      .then(setSpaces)
      .catch(() => setSpaces([]));
  }, [home, file]);

  function submit() {
    if (!kindOf) return;
    if (!home) return onPick({ kind: "STYLE", shared });
    const existing = conflictOf(spaces, space);
    if (existing) setAsking(existing);
    else onPick({ kind: "MY_HOME", shared, space });
  }

  // 미리 골라 둔 공간을 그대로 두었을 때만 "사진을 보고 골라 뒀어요"
  const note = !home
    ? null
    : guessing
      ? "사진을 보고 어떤 공간인지 알아보는 중이에요…"
      : guess && space === guess
        ? `사진을 보고 ${withRo(SPACE_LABEL[guess])} 골라 뒀어요. 맞는지 확인해 주세요.`
        : space
          ? `내 공간에 ${withRo(SPACE_LABEL[space])} 저장해 둘게요.`
          : "공간을 고르면 그 공간에 맞게 추천받을 수 있어요.";

  // 화면 가운데 팝업으로 연다 (Esc·바깥 누르기 = 취소)
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => openModal(dialog.current), []);

  return (
    <dialog
      ref={dialog}
      className="photo-ask"
      aria-label="사진 올리기"
      onCancel={(e) => {
        e.preventDefault();
        onCancel();
      }}
      onClick={(e) => e.target === e.currentTarget && onCancel()}
    >
      <header className="photo-ask-head">
        <h2 tabIndex={-1}>사진 올리기</h2>
        <ShareSwitch checked={shared} onChange={setShared} />
      </header>

      <div className="photo-ask-main">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="photo-ask-img" src={preview} alt="올릴 사진" />
        <div className="photo-ask-body">
          <div className="photo-ask-row">
            <p className="photo-ask-label">어떤 사진인가요?</p>
            <div className="photo-ask-options" role="radiogroup" aria-label="사진 종류">
              {(["MY_HOME", "STYLE"] as BoardPhotoKind[]).map((k) => (
                <button
                  key={k}
                  type="button"
                  role="radio"
                  aria-checked={kindOf === k}
                  className={kindOf === k ? "photo-ask-option on" : "photo-ask-option"}
                  onClick={() => {
                    setKindOf(k);
                    setAsking(null);
                  }}
                >
                  <span className="photo-ask-option-icon">{k === "MY_HOME" ? <HomeIcon size={18} /> : <StarIcon size={18} />}</span>
                  <span>
                    <strong>{k === "MY_HOME" ? "우리 집 사진" : "따라 하고 싶은 스타일"}</strong>
                    <small>{k === "MY_HOME" ? "내 공간에도 저장해 그 공간에 맞게 추천받아요" : "이런 분위기로 꾸미고 싶은 사진이에요"}</small>
                  </span>
                </button>
              ))}
            </div>
          </div>

          {home && (
            <div className="photo-ask-row">
              <p className="photo-ask-label">어떤 공간인가요?</p>
              <div className="space-guess-chips">
                {(Object.keys(SPACE_LABEL) as SpaceKind[]).map((k) => (
                  <button
                    key={k}
                    type="button"
                    className={space === k ? "space-guess-chip on" : "space-guess-chip"}
                    onClick={() => {
                      picked.current = true;
                      setAsking(null);
                      setSpace(k);
                    }}
                  >
                    {SPACE_LABEL[k]}
                  </button>
                ))}
              </div>
              {note && <p className="photo-ask-note">{note}</p>}
            </div>
          )}
        </div>
      </div>

      <footer className="photo-ask-foot">
        {asking ? (
          <SpaceConflict
            existing={asking}
            onReplace={() => onPick({ kind: "MY_HOME", shared, space, replaceSpaceId: asking.spaceId })}
            onCancel={() => setAsking(null)}
          />
        ) : (
          <>
            <button type="button" className="button small outline" onClick={onCancel}>
              취소
            </button>
            <button type="button" className="button small" disabled={!kindOf || (home && spaces === null)} onClick={submit}>
              올리기
            </button>
          </>
        )}
      </footer>
    </dialog>
  );
}

/**
 * 보드 사진 창 오른쪽 맨 위: 이 사진 설정 한 줄. [집|별] 사진 종류 · 내 공간 상태 ……… 집 구경 스위치.
 * 별 → 집으로 바꾸면 사진을 보고 어떤 공간인지 알아본 뒤
 *  - 내 공간에 그 공간이 없으면 바로 저장하고 알림
 *  - 이미 있거나(교체/취소) 공간을 모르겠으면 팝업으로 묻는다
 * own = 내가 올린 사진 (저장해 온 남의 사진은 설정이 없다. 삭제는 창 오른쪽 위 휴지통)
 */
function PhotoKindBar({
  board,
  photo,
  own,
  onChanged,
}: {
  board: Board;
  photo: BoardPhoto;
  own: boolean;
  onChanged: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState<MySpace | null>(null);
  const [asking, setAsking] = useState<{ kind: SpaceKind | null; conflict: MySpace | null } | null>(null);
  /** 우리 집으로 바꾼 뒤 사진으로 공간을 알아보는 동안만 (별로 바꿀 때는 안 뜬다) */
  const [guessing, setGuessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const home = photo.photoKind === "MY_HOME";

  useEffect(() => {
    if (!home || !own) return;
    let stopped = false;
    savedSpaceOf(photo.analysisId)
      .then((s) => !stopped && setSaved(s))
      .catch(() => undefined);
    return () => {
      stopped = true;
    };
  }, [home, own, photo.analysisId]);

  async function run(job: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await job();
    } catch (e) {
      setError(e instanceof Error ? e.message : "처리하지 못했어요");
    } finally {
      setBusy(false);
    }
  }

  /** 우리 집으로 바꾼 뒤: 비어 있는 공간이면 바로 저장, 아니면 묻는다 */
  async function saveToMySpace() {
    if (saved) return;
    setGuessing(true);
    const [kind, spaces] = await Promise.all([guessSpaceFromUrl(photo.url), mySpaces().catch(() => [] as MySpace[])]).finally(() =>
      setGuessing(false),
    );
    const conflict = conflictOf(spaces, kind, "adult", photo.analysisId);
    if (!kind || conflict) {
      setAsking({ kind, conflict });
      return;
    }
    const space = await saveMySpace({ analysisId: photo.analysisId, space: kind, roomFor: "adult" });
    setSaved(space);
    showToast({ message: `내 공간에 ${withRo(SPACE_LABEL[kind])} 저장했어요`, imageUrl: photo.url });
  }

  const kindNow = photo.photoKind ?? "STYLE";
  // 스타일 사진(과 저장해 온 사진)은 내 공간과 견줄 수 있다. 우리 집 사진은 그 자체가 내 공간이라 견주지 않는다
  const [comparing, setComparing] = useState(false);
  const compareButton = (
    <>
      <button type="button" className="button small outline taste-open" onClick={() => setComparing(true)}>
        내 공간과 비교
      </button>
      {comparing && <TasteCompare boardId={board.boardId} analysisId={photo.analysisId} photoUrl={photo.url} onClose={() => setComparing(false)} />}
    </>
  );
  if (!own) {
    return (
      <div className="photo-settings">
        <p className="photo-settings-text">
          <strong>저장해 온 사진</strong>
        </p>
        {compareButton}
      </div>
    );
  }
  return (
    <div className="photo-settings">
      <div className="photo-kind-icons" role="radiogroup" aria-label="사진 종류">
        {(["MY_HOME", "STYLE"] as BoardPhotoKind[]).map((k) => (
          <button
            key={k}
            type="button"
            role="radio"
            aria-checked={kindNow === k}
            aria-label={k === "MY_HOME" ? "우리 집 사진" : "스타일 사진"}
            title={k === "MY_HOME" ? "우리 집 사진" : "따라 하고 싶은 스타일 사진"}
            className={kindNow === k ? "on" : undefined}
            disabled={busy}
            onClick={() =>
              kindNow !== k &&
              run(async () => {
                await markBoardPhoto(board.boardId, photo.analysisId, { kind: k });
                await onChanged();
                if (k === "MY_HOME") await saveToMySpace();
              })
            }
          >
            {k === "MY_HOME" ? <HomeIcon /> : <StarIcon />}
          </button>
        ))}
      </div>
      <p className="photo-settings-text">
        <strong>{home ? "우리 집 사진" : "스타일 사진"}</strong>
        {home && saved && (
          <Link href="/me?tab=spaces" className="photo-kind-saved">
            ✓ 내 공간 · {saved.spaceLabel ?? "저장됨"}
          </Link>
        )}
        {guessing && <span className="muted small-text">공간을 알아보는 중…</span>}
      </p>
      {!home && compareButton}
      {/* 집 구경 공개는 사진 한 장 단위 */}
      <ShareSwitch
        checked={!!photo.shared}
        disabled={busy}
        onChange={(next) =>
          run(async () => {
            await markBoardPhoto(board.boardId, photo.analysisId, { shared: next });
            await onChanged();
          })
        }
      />
      {error && <p className="error small-text">{error}</p>}
      {asking && (
        <SaveSpaceAsk
          analysisId={photo.analysisId}
          preview={photo.url}
          initialKind={asking.kind}
          initialConflict={asking.conflict}
          onSaved={(space) => {
            setSaved(space);
            setAsking(null);
            showToast({ message: "내 공간에 저장했어요", imageUrl: photo.url });
          }}
          onClose={() => setAsking(null)}
        />
      )}
    </div>
  );
}

/** 보드 사진 주소에서 사진을 받아 어떤 공간인지 알아본다 (시작 화면과 같은 판별) */
async function guessSpaceFromUrl(url: string): Promise<SpaceKind | null> {
  try {
    const blob = await fetch(url, { credentials: "include" }).then((r) => (r.ok ? r.blob() : Promise.reject()));
    return await guessSpace(new File([blob], "photo", { type: blob.type || "image/jpeg" }));
  } catch {
    return null;
  }
}

/**
 * "내 공간에도 저장할까요?" 팝업: 어떤 공간인지(분석이 읽은 공간을 미리 골라 둔다) · 누가 쓰는지 → 같은 공간이 있으면 교체할지 묻는다
 */
function SaveSpaceAsk({
  analysisId,
  preview,
  initialKind,
  initialConflict,
  onSaved,
  onClose,
}: {
  analysisId: string;
  preview: string;
  /** 사진을 보고 알아본 공간 (모르면 null → 고르게 한다) */
  initialKind: SpaceKind | null;
  /** 이미 같은 공간이 있으면 처음부터 교체/취소를 보여 준다 */
  initialConflict: MySpace | null;
  onSaved: (space: MySpace) => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [kind, setKind] = useState<SpaceKind | null>(initialKind);
  const guess = initialKind;
  const [roomFor, setRoomFor] = useState<RoomFor>("adult");
  const [spaces, setSpaces] = useState<MySpace[] | null>(null);
  const [asking, setAsking] = useState<MySpace | null>(initialConflict);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const picked = useRef(false);

  useEffect(() => {
    openModal(dialog.current);
    mySpaces()
      .then(setSpaces)
      .catch(() => setSpaces([]));
  }, []);

  function trySave() {
    const other = conflictOf(spaces, kind, roomFor, analysisId);
    if (other) setAsking(other);
    else void save();
  }

  async function save(replace?: MySpace) {
    setBusy(true);
    setError(null);
    try {
      onSaved(await saveMySpace({ analysisId, space: kind, roomFor, replaceSpaceId: replace?.spaceId }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "저장하지 못했어요");
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={dialog}
      className="photo-ask space-ask"
      aria-label="내 공간에도 저장할까요?"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <header className="photo-ask-head">
        <h2 tabIndex={-1}>{initialConflict ? "같은 공간이 이미 있어요" : "어떤 공간인지 골라 주세요"}</h2>
      </header>
      <div className="photo-ask-main">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="photo-ask-img" src={preview} alt="" />
        <div className="photo-ask-body">
          <p className="muted small-text space-ask-lead">우리 집 사진은 내 공간에도 저장해서, 그 공간에 맞춰 추천받고 버섯집사도 이 공간을 알고 답해요.</p>
          <div className="photo-ask-row">
            <p className="photo-ask-label">어떤 공간인가요?</p>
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
            {guess && kind === guess ? (
              <p className="photo-ask-note">사진을 보고 {withRo(SPACE_LABEL[guess])} 골라 뒀어요.</p>
            ) : !guess ? (
              <p className="photo-ask-note">사진만으로는 어떤 공간인지 모르겠어요. 골라 주세요.</p>
            ) : null}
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
        ) : (
          <>
            <button type="button" className="button small outline" disabled={busy} onClick={onClose}>
              취소
            </button>
            <button type="button" className="button small" disabled={busy || !kind || spaces === null} onClick={trySave}>
              {busy ? "저장하는 중…" : "내 공간에 저장"}
            </button>
          </>
        )}
      </footer>
    </dialog>
  );
}
