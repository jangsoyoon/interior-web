"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { publicBoards, type PublicBoard } from "@/lib/boards";
import { curateLook, getLooks, THEMES, type CuratedLook } from "@/lib/looks";
import { useRouter } from "next/navigation";

/** 큐레이터가 꾸민 방 카드: 상품 사진 4장 콜라주 + 제목 + 주제 */
function LookCard({ look }: { look: CuratedLook }) {
  const photos = look.items.map((i) => i.product?.imageUrl).filter((u): u is string => !!u).slice(0, 4);
  return (
    <Link href={`/homes/looks/${look.lookId}`} className="look-card">
      <span className={`look-cover n${photos.length}`}>
        {photos.map((u, i) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={i} src={u} alt="" loading="lazy" />
        ))}
      </span>
      <span className="look-theme">#{look.theme}</span>
      <span className="look-title">{look.title}</span>
      <span className="look-story">{look.story}</span>
    </Link>
  );
}

/** 집구경 위: 큐레이터가 꾸민 방 + 새 방 꾸며 달라기 (주제 칩 또는 직접 입력) */
function CuratorSection() {
  const router = useRouter();
  const [looks, setLooks] = useState<CuratedLook[] | null>(null);
  const [theme, setTheme] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getLooks().then(setLooks).catch(() => setLooks([]));
  }, []);

  async function curate(t: string) {
    const q = t.trim();
    if (!q || busy) return;
    setBusy(q);
    setError(null);
    try {
      const look = await curateLook(q);
      router.push(`/homes/looks/${look.lookId}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "방을 꾸미지 못했어요");
      setBusy(null);
    }
  }

  return (
    <section className="curator">
      <div className="curator-head">
        <div>
          <p className="eyebrow-lg">CURATOR</p>
          <h2 className="section-title-lg">큐레이터가 꾸민 방</h2>
          <p className="muted">주제를 고르면 큐레이터(AI)가 룸메이트 상품으로 어울리는 방 하나를 꾸며 드려요.</p>
        </div>
      </div>
      <form
        className="curator-form"
        onSubmit={(e) => {
          e.preventDefault();
          const field = e.currentTarget.elements.namedItem("theme") as HTMLInputElement | null;
          void curate(field?.value ?? theme);
        }}
      >
        <input
          name="theme"
          value={theme}
          maxLength={60}
          placeholder="어떤 방을 꾸며 볼까요? 예: 원목 내추럴 침실"
          disabled={!!busy}
          onChange={(e) => setTheme(e.target.value)}
        />
        <button type="submit" className="button" disabled={!!busy || !theme.trim()}>
          꾸며 줘
        </button>
      </form>
      <div className="curator-themes">
        {THEMES.map((t) => (
          <button key={t} type="button" disabled={!!busy} onClick={() => void curate(t)}>
            {t}
          </button>
        ))}
      </div>
      {busy && (
        <p className="curator-busy">
          <span className="spinner small" aria-hidden="true" />“{busy}” 방을 꾸미는 중이에요. 중심 가구를 고르고 어울리는 조합을 살펴보고 있어요 (20~40초)
        </p>
      )}
      {error && <p className="error">{error}</p>}
      {looks && looks.length > 0 && (
        <div className="look-grid">
          {looks.map((l) => (
            <LookCard key={l.lookId} look={l} />
          ))}
        </div>
      )}
    </section>
  );
}

/** 집구경: 큐레이터가 꾸민 방 + 다른 사람들이 공개한 추구미 보드 */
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
        <p className="lead-lg">큐레이터가 꾸민 방과 다른 사람들이 모은 추구미 방을 구경해 보세요.</p>
      </div>
      <CuratorSection />
      <h2 className="section-title-lg homes-boards-title">공개된 추구미 보드</h2>
      {error && <p className="error">{error}</p>}
      {!boards && !error && <p className="muted">불러오는 중…</p>}
      {boards && boards.length === 0 && (
        <section className="empty-panel">
          <p className="title-sm">아직 공개된 보드가 없어요</p>
          <p className="muted">내 보드를 공개하면 여기에 보여요.</p>
          <Link href="/boards" className="button">
            내 보드로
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
