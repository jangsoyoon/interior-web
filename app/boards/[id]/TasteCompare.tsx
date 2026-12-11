"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { askInAssistant } from "@/lib/assistant";
import { compareTaste, findInRoom, type TasteComparison, type TasteTag } from "@/lib/boards";
import { openModal } from "@/lib/modal";
import { categoryName, tagName } from "@/lib/room";
import { mySpaces, type MySpace } from "@/lib/spaces";
import { Busy } from "@/components/Loading";

const ASPECT: Record<TasteTag["aspect"], string> = { style: "스타일", color: "색", material: "소재" };

/**
 * [내 공간과 비교] 팝업: 마음에 드는 사진 한 장(내 보드 사진 · 집 구경 사진)과 내 공간 사진을 견줘
 * 얼마나 맞는지 · 잘 맞는 점 · 사진엔 있는데 내 공간엔 없는 것 · 채우면 좋을 품목을 보여 준다.
 * 품목의 [찾아보기]는 팝업을 닫고 이 사진 창에서 "내 공간에 맞춘 ○○" 목록을 연다.
 * 아래 [버섯집사에게 물어보기]는 버섯집사가 이어서 상품을 골라 준다 (사진 번호를 함께 보낸다)
 */
export function TasteCompare({
  boardId,
  analysisId,
  photoUrl,
  onClose,
}: {
  boardId: string;
  analysisId: string;
  photoUrl: string;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [spaces, setSpaces] = useState<MySpace[] | null>(null);
  const [spaceId, setSpaceId] = useState<string | null>(null);
  const [result, setResult] = useState<TasteComparison | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    openModal(dialog.current);
    mySpaces()
      .then((list) => {
        setSpaces(list);
        if (list.length > 0) setSpaceId(list[0].spaceId);
      })
      .catch(() => setSpaces([]));
  }, []);

  useEffect(() => {
    if (!spaceId) return;
    let stopped = false;
    setLoading(true);
    setError(null);
    compareTaste(boardId, analysisId, spaceId)
      .then((r) => !stopped && setResult(r))
      .catch((e: unknown) => !stopped && setError(e instanceof Error ? e.message : "견주지 못했어요"))
      .finally(() => !stopped && setLoading(false));
    return () => {
      stopped = true;
    };
  }, [boardId, analysisId, spaceId]);

  const space = spaces?.find((s) => s.spaceId === spaceId) ?? null;

  // 도우미가 같은 사진으로 견줄 수 있게 사진 번호를 붙여 보낸다
  const photoRef = `(사진 ${boardId}/${analysisId})`;
  function ask(text: string) {
    onClose();
    askInAssistant(`${text} ${photoRef}`);
  }

  return (
    <dialog
      ref={dialog}
      className="photo-ask taste-compare"
      aria-label="내 공간과 비교"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <header className="photo-ask-head">
        <h2 tabIndex={-1}>내 공간과 비교</h2>
        <button type="button" className="taste-close" aria-label="닫기" onClick={onClose}>
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </header>

      <div className="taste-body">
        {spaces === null ? (
          <Busy label="내 공간을 불러오는 중" />
        ) : spaces.length === 0 ? (
          <div className="taste-empty">
            <p>견줄 내 공간이 없어요.</p>
            <p className="muted small-text">마이페이지에 공간 사진을 올리면 이 보드 취향과 견줘 드려요.</p>
            <Link href="/me?tab=spaces" className="button small">
              공간 사진 올리러 가기
            </Link>
          </div>
        ) : (
          <>
            <div className="taste-pick">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className="taste-photo" src={photoUrl} alt="견줄 사진" />
              <span className="taste-pick-label">이 사진과 견줄 내 공간</span>
              <div className="space-guess-chips">
                {spaces.map((s) => (
                  <button
                    key={s.spaceId}
                    type="button"
                    className={s.spaceId === spaceId ? "space-guess-chip on" : "space-guess-chip"}
                    onClick={() => setSpaceId(s.spaceId)}
                  >
                    {s.name}
                  </button>
                ))}
              </div>
            </div>

            {error && <p className="error small-text">{error}</p>}
            {loading && !result && <Busy label="견주는 중" />}
            {result && !result.ready && <p className="taste-not-ready">{result.message}</p>}
            {result && result.ready && (
              <div className={loading ? "taste-result loading" : "taste-result"}>
                <div className="taste-meter">
                  <p>
                    이 사진과 <b>{result.matchPercent}%</b> 비슷해요

                  </p>
                  <div className="taste-bar" aria-hidden="true">
                    <span style={{ width: `${result.matchPercent}%` }} />
                  </div>
                </div>

                <TagRow title="잘 맞는 점" tags={result.shared} tone="good" empty="아직 겹치는 스타일·색·소재가 없어요" />
                <TagRow title="사진엔 있는데 내 공간엔 없는 것" tags={result.missing} tone="miss" empty="사진 속 스타일·색·소재는 내 공간에 다 있어요" />
                {result.roomOnly.length > 0 && <TagRow title="내 공간에만 있는 것" tags={result.roomOnly} tone="room" />}

                <section className="taste-section">
                  <h3>채우면 좋을 품목</h3>
                  {result.suggestions.length === 0 ? (
                    <p className="muted small-text">사진 속 가구는 이미 내 공간에 있어요. 모자란 색·소재를 소품으로 채워 보세요.</p>
                  ) : (
                    <ul className="taste-pieces">
                      {result.suggestions.map((p) => {
                        const look = [...p.materials, ...p.colors].map(tagName).join(" · ");
                        return (
                          <li key={p.category}>
                            <span>
                              <strong>{categoryName(p.category)}</strong>
                              {look && <small>사진 속 {look}</small>}
                            </span>
                            <button
                              type="button"
                              className="button small outline"
                              disabled={!space}
                              onClick={() => {
                                // 팝업을 닫고 이 사진 창에서 "내 공간에 맞춘 ○○" 목록을 연다
                                if (!space) return;
                                onClose();
                                findInRoom({
                                  analysisId,
                                  category: p.category,
                                  roomAnalysisId: space.analysisId,
                                  spaceName: space.name,
                                  roomFor: space.roomFor,
                                });
                              }}
                            >
                              찾아보기
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </section>
              </div>
            )}
          </>
        )}
      </div>

      {result?.ready && space && (
        <footer className="photo-ask-foot">
          <span className="muted small-text taste-foot-note">버섯집사가 모자란 점을 채울 상품을 골라 드려요</span>
          <button
            type="button"
            className="button small"
            onClick={() => ask(`이 사진처럼 '${space.name}'을(를) 꾸미려면 뭐가 필요해?`)}
          >
            버섯집사에게 물어보기
          </button>
        </footer>
      )}
    </dialog>
  );
}

function TagRow({ title, tags, tone, empty }: { title: string; tags: TasteTag[]; tone: "good" | "miss" | "room"; empty?: string }) {
  return (
    <section className="taste-section">
      <h3>{title}</h3>
      {tags.length === 0 ? (
        empty && <p className="muted small-text">{empty}</p>
      ) : (
        <div className="taste-tags">
          {tags.map((t) => (
            <span key={`${t.aspect}-${t.value}`} className={`taste-tag ${tone}`} >
              <small>{ASPECT[t.aspect]}</small>
              {tagName(t.value)}
            </span>
          ))}
        </div>
      )}
    </section>
  );
}
