"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { curateLook, getLooks, THEMES, type CuratedLook } from "@/lib/looks";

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

/** 집 구경 위: 큐레이터가 꾸민 방 + 새 방 꾸며 달라기 (주제 칩 또는 직접 입력) */
/**
 * 내 방 사진 없이 분위기만으로 꾸며 보기: 원하는 분위기를 고르거나 적으면 룸메이트 상품으로 그 분위기의 방 하나를 꾸며 준다
 */
export function MoodRoomSection({ compact = false }: { compact?: boolean } = {}) {
  const router = useRouter();
  const [looks, setLooks] = useState<CuratedLook[] | null>(null);
  const [theme, setTheme] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (compact) return;
    getLooks().then(setLooks).catch(() => setLooks([]));
  }, [compact]);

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
    <section className={compact ? "curator compact" : "curator"}>
      {!compact && (
      <div className="curator-head">
        <div>
          <p className="eyebrow-lg">NO PHOTO, JUST MOOD</p>
          <h2 className="section-title-lg">방 사진 없이, 분위기만으로 꾸며 보기</h2>
          <p className="muted">원하는 분위기를 고르거나 적어 주세요. 그 분위기에 어울리는 방 하나를 룸메이트 상품으로 꾸며 드려요.</p>
        </div>
      </div>
      )}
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
          placeholder="어떤 분위기의 방을 원하세요? 예: 원목 내추럴 침실"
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

