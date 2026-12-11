"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getBoard, myBoards, type BoardKind, type BoardPhoto, type BoardSummary } from "@/lib/boards";
import { Loading } from "@/components/Loading";

/**
 * 내 보드에 모아 둔 사진에서 한 장 가져오기 (사진으로 시작하기의 "보드에서 가져오기").
 * 고른 사진을 내려받아 파일로 넘긴다 → 직접 올린 사진과 똑같이 분석된다
 *
 * @param prefer 먼저 보여 줄 보드 종류 (내 공간 사진 = 우리 집, 원하는 스타일 = 추구미)
 */
export function BoardPhotoPicker({
  prefer,
  onPick,
  onClose,
}: {
  prefer: BoardKind;
  onPick: (file: File) => void;
  onClose: () => void;
}) {
  const [boards, setBoards] = useState<BoardSummary[] | null>(null);
  const [boardId, setBoardId] = useState<string | null>(null);
  const [photos, setPhotos] = useState<BoardPhoto[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    myBoards()
      .then((list) => {
        // 사진이 있는 보드만, 원하는 종류를 앞에
        const withPhotos = list.filter((b) => b.photoCount > 0).sort((a, b) => Number(b.kind === prefer) - Number(a.kind === prefer));
        setBoards(withPhotos);
        setBoardId(withPhotos[0]?.boardId ?? null);
      })
      .catch(() => setError("보드를 불러오지 못했어요"));
  }, [prefer]);

  useEffect(() => {
    if (!boardId) return;
    let stopped = false;
    setPhotos(null);
    getBoard(boardId)
      .then((b) => !stopped && setPhotos(b.photos))
      .catch(() => !stopped && setError("사진을 불러오지 못했어요"));
    return () => {
      stopped = true;
    };
  }, [boardId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function pick(photo: BoardPhoto) {
    setBusy(photo.analysisId);
    setError(null);
    try {
      // 우리 서버 사진은 로그인 쿠키와 함께, 외부 사진(Unsplash)은 그대로 내려받는다
      const external = /^https?:\/\//.test(photo.url) && !photo.url.includes("/api/v1/");
      const res = await fetch(photo.url, external ? {} : { credentials: "include" });
      if (!res.ok) throw new Error();
      const blob = await res.blob();
      const type = blob.type.startsWith("image/") ? blob.type : "image/jpeg";
      onPick(new File([blob], `board-${photo.analysisId}.${type.split("/")[1] ?? "jpg"}`, { type }));
      onClose();
    } catch {
      setError("이 사진은 가져오지 못했어요. 다른 사진을 골라 주세요.");
      setBusy(null);
    }
  }

  return (
    <div className="picker-overlay" role="presentation" onClick={onClose}>
      <section className="picker-dialog" role="dialog" aria-label="보드에서 사진 가져오기" onClick={(e) => e.stopPropagation()}>
        <header className="picker-head">
          <strong>보드에서 가져오기</strong>
          <button type="button" className="picker-close" aria-label="닫기" onClick={onClose}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </header>

        {!boards && !error && <Loading label="보드를 불러오는 중" />}
        {boards && boards.length === 0 && (
          <div className="picker-empty">
            <p>아직 사진이 담긴 보드가 없어요.</p>
            <Link href="/boards" className="button small outline">
              내 보드 만들러 가기
            </Link>
          </div>
        )}

        {boards && boards.length > 0 && (
          <>
            {/* 보드 고르기 */}
            <div className="picker-boards" role="tablist">
              {boards.map((b) => (
                <button
                  key={b.boardId}
                  type="button"
                  role="tab"
                  aria-selected={b.boardId === boardId}
                  className={b.boardId === boardId ? "on" : undefined}
                  onClick={() => setBoardId(b.boardId)}
                >
                  {b.title}
                  <span>{b.photoCount}</span>
                </button>
              ))}
            </div>

            {/* 사진 고르기 */}
            {!photos ? (
              <Loading label="사진을 불러오는 중" />
            ) : (
              <div className="picker-photos">
                {photos.map((p) => (
                  <button key={p.analysisId} type="button" className="picker-photo" disabled={busy !== null} onClick={() => void pick(p)}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={p.url} alt="" loading="lazy" />
                    {busy === p.analysisId && <span className="picker-photo-busy">가져오는 중…</span>}
                  </button>
                ))}
              </div>
            )}
          </>
        )}
        {error && <p className="error small-text">{error}</p>}
      </section>
    </div>
  );
}
