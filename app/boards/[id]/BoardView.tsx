"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ApiError } from "@/lib/api";
import {
  addBoardPhoto,
  deleteBoard,
  getBoard,
  removeBoardPhoto,
  renameBoard,
  setVisibility,
  similarToBoardPiece,
  unpinProduct,
  type Board,
  type BoardPhoto,
} from "@/lib/boards";
import { categoryName, getAnalysis, productHref, type Item, type RoomAnalysis } from "@/lib/room";
import { josa, PhotoSpots, validBox } from "@/components/PhotoSpots";
import { ShopCard, ShopGrid } from "@/components/ShopCard";

const POLL_MS = 2000;

/**
 * 보드 하나. 공개 보드는 누구나, 비공개 보드는 주인만 본다 (아니면 서버가 404).
 * 주인이면 이름·공개 여부를 바꾸고, 상품을 빼고, (추구미 보드면) 사진을 올리고 뺄 수 있다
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
        if (b.photos[0]) setSelected(b.photos[0].analysisId);
      })
      .catch((e: unknown) => {
        if (stopped) return;
        setError(e instanceof ApiError && e.status === 404 ? "보드를 찾을 수 없어요 (비공개 보드일 수 있어요)" : "보드를 불러오지 못했어요");
      });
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
  if (!board) return <p className="muted">불러오는 중…</p>;

  const isPublic = board.visibility === "PUBLIC";

  return (
    <div className="board-page">
      {board.editable && (
        <Link href="/boards" className="back-link">
          <span aria-hidden="true">←</span> 내 보드
        </Link>
      )}

      <section className="board-top">
        <div className="board-top-text">
          <p className="eyebrow">추구미 보드</p>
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
          {board.owner && <p className="muted small-text">{board.owner.nickname}님의 보드</p>}
        </div>

        {board.editable && !editingTitle && (
          <div className="board-tools">
            <button
              type="button"
              className={isPublic ? "chip-option on" : "chip-option"}
              aria-pressed={isPublic}
              disabled={busy}
              onClick={() =>
                void act(async () => {
                  setBoard(await setVisibility(board.boardId, isPublic ? "PRIVATE" : "PUBLIC"));
                })
              }
              title={isPublic ? "누구나 볼 수 있어요. 누르면 나만 보기로 바꿔요" : "나만 볼 수 있어요. 누르면 공개로 바꿔요"}
            >
              {isPublic ? "공개 중" : "나만 보기"}
            </button>
            <button
              type="button"
              className="button small outline"
              onClick={() => {
                setTitle(board.title);
                setEditingTitle(true);
              }}
            >
              이름 바꾸기
            </button>
            <button type="button" className="button small ghost" onClick={() => setConfirmDelete(true)}>
              삭제
            </button>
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
          selected={selected}
          onSelect={setSelected}
          onChanged={async (nextSelected) => {
            const next = await reload();
            setSelected(nextSelected ?? next.photos[0]?.analysisId ?? null);
          }}
        />
      )}

      {board.items.length > 0 && (
      <section className="board-items">
        <h2 className="section-title">
          예전에 담은 상품 <span className="muted">{board.items.length}</span>
        </h2>
        <p className="muted small-text">이제 마음에 든 상품은 북마크·장바구니에 담아요. 보드는 추구미 사진을 모으는 곳이에요.</p>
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
  selected,
  onSelect,
  onChanged,
}: {
  board: Board;
  selected: string | null;
  onSelect: (analysisId: string) => void;
  onChanged: (nextSelected?: string | null) => Promise<void>;
}) {
  const file = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const photo = board.photos.find((p) => p.analysisId === selected) ?? null;

  async function upload(f: File) {
    setUploading(true);
    setError(null);
    try {
      const analysis = await addBoardPhoto(board.boardId, f);
      await onChanged(analysis.analysisId);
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
    } catch (e) {
      setError(e instanceof Error ? e.message : "사진을 빼지 못했어요");
    }
  }

  return (
    <section className="board-photos">
      <div className="board-photos-head">
        <h2 className="section-title">
          추구미 사진 {board.photos.length > 0 && <span className="muted">{board.photos.length}</span>}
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
                if (f) void upload(f);
              }}
            />
            <button type="button" className="button small" disabled={uploading} onClick={() => file.current?.click()}>
              {uploading ? "올리는 중…" : "+ 사진 올리기"}
            </button>
          </>
        )}
      </div>
      {error && <p className="alert">{error}</p>}

      {board.photos.length === 0 ? (
        board.editable ? (
          <button type="button" className="board-upload-empty" disabled={uploading} onClick={() => file.current?.click()}>
            <span className="board-upload-plus" aria-hidden="true">
              +
            </span>
            <strong>{uploading ? "올리는 중…" : "닮고 싶은 방 사진을 올려 보세요"}</strong>
            <span className="muted">사진 속 가구를 읽어서 닮은 상품을 찾아 드려요. 사진의 위치 정보는 지우고 저장해요.</span>
          </button>
        ) : (
          <p className="muted">올린 사진이 없어요.</p>
        )
      ) : (
        <>
          <div className="board-thumbs">
            {board.photos.map((p) => (
              <button
                key={p.analysisId}
                type="button"
                className={p.analysisId === selected ? "board-thumb on" : "board-thumb"}
                aria-pressed={p.analysisId === selected}
                onClick={() => onSelect(p.analysisId)}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.url} alt="" loading="lazy" onError={(e) => (e.currentTarget.style.visibility = "hidden")} />
              </button>
            ))}
          </div>
          {photo && (
            <PhotoDetail
              key={photo.analysisId}
              board={board}
              photo={photo}
              onRemove={board.editable ? () => void remove(photo) : undefined}
            />
          )}
        </>
      )}
    </section>
  );
}

/** 사진 하나: 분석이 끝날 때까지 기다렸다가 가구마다 + 를 찍고, 고른 가구와 닮은 상품을 보여 준다 */
function PhotoDetail({ board, photo, onRemove }: { board: Board; photo: BoardPhoto; onRemove?: () => void }) {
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

  // 처음엔 첫 가구를 골라 둔다
  useEffect(() => {
    if (active === null && spotted[0]) setActive(spotted[0].index);
  }, [active, spotted]);

  useEffect(() => {
    if (active === null) return;
    let stopped = false;
    setItems(null);
    setItemsError(false);
    similarToBoardPiece(board.boardId, photo.analysisId, active)
      .then((r) => !stopped && setItems(r.items))
      .catch(() => !stopped && setItemsError(true));
    return () => {
      stopped = true;
    };
  }, [board.boardId, photo.analysisId, active]);

  const status = analysis?.status;
  const activeName = active !== null && furniture[active] ? categoryName(furniture[active].category) : null;

  return (
    <div className="board-photo-detail">
      <div className="board-photo-main">
        <div className="flow-frame">
          <PhotoSpots
            src={photo.url}
            alt="추구미 사진"
            spots={spotted.map(({ f, index }) => ({
              key: `${f.category}-${index}`,
              box: f.box!,
              label: categoryName(f.category),
              on: active === index,
              onPick: () => setActive(index),
            }))}
          />
        </div>
        <div className="board-photo-caption">
          <span className="muted small-text">
            {status === "FAILED"
              ? "이 사진은 가구를 읽지 못했어요"
              : status !== "DONE"
                ? "사진 속 가구를 읽는 중이에요…"
                : spotted.length > 0
                  ? "+ 를 누르면 그 가구와 닮은 상품을 찾아요"
                  : "사진에서 가구 위치를 찾지 못했어요"}
          </span>
          {photo.credit && (
            <span className="muted small-text photo-credit">
              Photo by{" "}
              <a href={photo.credit.authorUrl} target="_blank" rel="noopener noreferrer">
                {photo.credit.authorName}
              </a>{" "}
              on{" "}
              <a href={photo.credit.pageUrl} target="_blank" rel="noopener noreferrer">
                Unsplash
              </a>
            </span>
          )}
          {onRemove && (
            <button type="button" className="link-plain small-text" onClick={onRemove}>
              이 사진 빼기
            </button>
          )}
        </div>
      </div>

      {activeName && (
        <section className="picker list board-picker">
          <div className="picker-head">
            <p className="picker-title">
              사진 속 {activeName}
              {josa(activeName, "과", "와")} 닮은 상품
              <span className="muted small-text"> · 상품을 누르면 자세히 보고, 어울리는 조합까지 볼 수 있어요</span>
            </p>
          </div>
          {itemsError && <p className="error small-text">상품을 불러오지 못했어요</p>}
          {!items && !itemsError && <p className="muted small-text">찾는 중…</p>}
          {items && items.length === 0 && <p className="muted small-text">닮은 상품이 없어요</p>}
          {items && items.length > 0 && (
            <ShopGrid>
              {items.map((item) => (
                <ShopCard key={item.itemId} product={item} />
              ))}
            </ShopGrid>
          )}
        </section>
      )}
    </div>
  );
}
