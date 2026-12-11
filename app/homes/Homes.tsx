"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { pinFeed, type Pin } from "@/lib/pins";
import { PinCard, PinMasonry } from "@/components/PinCards";
import { useSession } from "@/lib/session";
import { Loading } from "@/components/Loading";

/** 집 구경: 오늘의 인기 사진 + 핀터레스트처럼 흘러가는 스타일 피드 */
export function Homes() {
  const [popular, setPopular] = useState<Pin[] | null>(null);
  const [recent, setRecent] = useState<Pin[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { member } = useSession();

  useEffect(() => {
    const fail = (e: unknown) => setError(e instanceof Error ? e.message : "사진을 불러오지 못했어요");
    pinFeed("popular", 10).then(setPopular).catch(fail);
    pinFeed("recent", 80).then(setRecent).catch(fail);
  }, []);

  return (
    <div className="page-lg">
      <div className="page-head homes-head">
        <div>
          <p className="eyebrow-lg">HOME TOUR</p>
          <h1 className="display-sm">집 구경</h1>
          <p className="lead-lg">마음에 드는 사진은 내 보드에 저장하고, 취향이 맞는 사람은 팔로우해 보세요.</p>
        </div>
        {/* 저장한 사진을 바로 보러 가기 (로그인 전이면 로그인 뒤 내 보드로) */}
        <Link href={member ? "/boards" : "/login?next=/boards"} className="homes-myboard">
          <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true">
            <path d="M4 2h8a1 1 0 0 1 1 1v11l-5-3-5 3V3a1 1 0 0 1 1-1z" fill="currentColor" />
          </svg>
          내 보드로 가기
          <span aria-hidden="true">›</span>
        </Link>
      </div>

      {error && <p className="error">{error}</p>}

      {popular && popular.length > 0 && (
        <section className="pin-popular">
          <div className="pin-section-head">
            <h2 className="section-title-lg">오늘의 인기</h2>
            <span className="muted small-text">많이 저장된 사진</span>
          </div>
          <div className="pin-popular-row">
            {popular.slice(0, 5).map((p, i) => (
              <PinCard key={`${p.boardId}/${p.analysisId}`} pin={p} rank={i + 1} />
            ))}
          </div>
        </section>
      )}

      <section className="pin-feed">
        <div className="pin-section-head">
          <h2 className="section-title-lg">스타일 피드</h2>
          <span className="muted small-text">새로 올라온 사진</span>
        </div>
        {!recent && !error && <Loading label="불러오는 중" />}
        {recent && recent.length === 0 && (
          <section className="empty-panel">
            <p className="title-sm">아직 올라온 사진이 없어요</p>
            <p className="muted">보드 사진에서 “집 구경에 올리기”를 켜면 여기에 보여요.</p>
            <Link href="/boards" className="button">
              내 보드로
            </Link>
          </section>
        )}
        {recent && recent.length > 0 && <PinMasonry pins={recent} />}
      </section>

    </div>
  );
}
