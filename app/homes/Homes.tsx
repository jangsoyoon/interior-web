"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { publicBoards, type PublicBoard } from "@/lib/boards";

/** 집구경: 다른 사람들이 공개한 추구미 보드 */
export function Homes() {
  const [boards, setBoards] = useState<PublicBoard[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    publicBoards()
      .then(setBoards)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : "보드를 불러오지 못했어요"));
  }, []);

  return (
    <div className="page-lg">
      <div className="page-head">
        <p className="eyebrow-lg">HOME TOUR</p>
        <h1 className="display-sm">집구경</h1>
        <p className="lead-lg">다른 사람들이 모은 추구미 방을 구경하고, 사진 속 가구와 닮은 상품을 찾아보세요.</p>
      </div>
      {error && <p className="error">{error}</p>}
      {!boards && !error && <p className="muted">불러오는 중…</p>}
      {boards && boards.length === 0 && (
        <section className="empty-panel">
          <p className="title-sm">아직 공개된 보드가 없어요</p>
          <p className="muted">내 추구미 보드를 공개하면 여기에 보여요.</p>
          <Link href="/boards" className="button">
            내 추구미 보드로
          </Link>
        </section>
      )}
      {boards && boards.length > 0 && (
        <div className="tour-grid">
          {boards.map(({ board, ownerNickname }) => (
            <Link key={board.boardId} href={`/boards/${board.boardId}`} className="tour-card">
              <span className="tour-cover">
                {board.coverImageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={board.coverImageUrl}
                    alt=""
                    loading="lazy"
                    onError={(e) => (e.currentTarget.style.visibility = "hidden")}
                  />
                ) : null}
              </span>
              <span className="tour-body">
                <span className="tour-title">{board.title}</span>
                <span className="muted">
                  {ownerNickname} · 사진 {board.photoCount}장
                </span>
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
