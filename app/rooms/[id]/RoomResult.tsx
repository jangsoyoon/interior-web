"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ApiError } from "@/lib/api";
import {
  categoryName,
  getAnalysis,
  getRoomSet,
  previewOf,
  priceTierName,
  roomForName,
  saveToHomeBoard,
  tagName,
  type Item,
  type RoomAnalysis,
  type RoomFor,
  type RoomFurniture,
  type RoomSet,
  type SetPiece,
} from "@/lib/room";
import { useSession } from "@/lib/session";

const POLL_MS = 1500;
const SLOW_AFTER_MS = 60_000;

/** 분석을 기다렸다가(워커가 처리) 결과와 어울리는 세트를 보여 준다 */
export function RoomResult({ analysisId }: { analysisId: string }) {
  const router = useRouter();
  const params = useSearchParams();
  const roomFor = (["adult", "kids", "baby"].includes(params.get("for") ?? "") ? params.get("for") : "adult") as RoomFor;

  const [analysis, setAnalysis] = useState<RoomAnalysis | null>(null);
  const [slow, setSlow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [set, setSet] = useState<RoomSet | null>(null);
  const [setError_, setSetError] = useState<string | null>(null);
  // 추구미 사진 속 가구 중 그쪽을 따를 품목 (영문 품목명). 기본은 없음 = 모두 내 방 가구에 맞춘다
  const [fromMood, setFromMood] = useState<string[]>([]);
  const fromMoodKey = fromMood.join(",");

  // 분석이 끝날 때까지 1.5초마다 묻는다
  useEffect(() => {
    let stopped = false;
    const started = Date.now();
    async function poll() {
      try {
        const current = await getAnalysis(analysisId);
        if (stopped) return;
        setAnalysis(current);
        if (current.status === "DONE" || current.status === "FAILED") return;
        if (Date.now() - started > SLOW_AFTER_MS) setSlow(true);
        setTimeout(poll, POLL_MS);
      } catch (e) {
        if (!stopped) setError(e instanceof ApiError && e.status === 404 ? "분석을 찾을 수 없어요" : "분석 상태를 불러오지 못했어요");
      }
    }
    void poll();
    return () => {
      stopped = true;
    };
  }, [analysisId]);

  // 분석이 끝나면(또는 방 종류를 바꾸면) 세트를 받는다
  useEffect(() => {
    if (analysis?.status !== "DONE") return;
    let stopped = false;
    setSet(null);
    setSetError(null);
    getRoomSet(analysisId, roomFor, fromMoodKey ? fromMoodKey.split(",") : [])
      .then((result) => !stopped && setSet(result))
      .catch((e: unknown) => !stopped && setSetError(e instanceof Error ? e.message : "추천을 불러오지 못했어요"));
    return () => {
      stopped = true;
    };
  }, [analysis?.status, analysisId, roomFor, fromMoodKey]);

  if (error) return <Notice text={error} />;
  // 끝난 상태(DONE·FAILED)가 아니면 모두 기다리는 중 (PENDING·PROCESSING, 혹시 모를 새 상태도)
  if (!analysis || (analysis.status !== "DONE" && analysis.status !== "FAILED")) {
    return (
      <section className="panel narrow center">
        <div className="spinner" aria-hidden="true" />
        <p className="title-sm">사진을 살펴보고 있어요</p>
        <p className="muted small-text">방의 분위기와 가구를 읽는 중이에요. 보통 10~30초 걸려요.</p>
        {slow && <p className="error small-text">평소보다 오래 걸려요. 분석 서버(워커)가 켜져 있는지 확인해 주세요.</p>}
      </section>
    );
  }
  if (analysis.status === "FAILED") {
    // 실패 이유(failureReason)에는 서버 경로 같은 내부 정보가 들어 있을 수 있어 화면에 보이지 않는다 (서버·워커 로그에 남음)
    return <Notice text="사진을 분석하지 못했어요. 방 전체가 보이는 다른 사진으로 다시 해 주세요." />;
  }

  return (
    <div className="room">
      <RoomFlow
        analysis={analysis}
        fromMood={fromMood}
        onToggle={(category) =>
          setFromMood((current) =>
            current.includes(category) ? current.filter((c) => c !== category) : [...current, category],
          )
        }
      />

      <div className="room-controls">
        <h2 className="title">어울리는 가구</h2>
        <div className="chips" role="radiogroup" aria-label="누구의 방">
          {(Object.keys(roomForName) as RoomFor[]).map((key) => (
            <button
              key={key}
              type="button"
              role="radio"
              aria-checked={roomFor === key}
              className={roomFor === key ? "chip-option on" : "chip-option"}
              onClick={() => router.replace(`/rooms/${analysisId}?for=${key}`, { scroll: false })}
            >
              {roomForName[key]}
            </button>
          ))}
        </div>
      </div>

      {setError_ && <p className="error">{setError_}</p>}
      {!set && !setError_ && <p className="muted">세트를 고르는 중…</p>}
      {set && <SetView set={set} analysisId={analysisId} roomFor={roomFor} fromMood={fromMood} />}
    </div>
  );
}

function Notice({ text }: { text: string }) {
  return (
    <section className="panel narrow center">
      <p className="error">{text}</p>
      <Link href="/start" className="button">
        다른 사진으로 다시 하기
      </Link>
    </section>
  );
}

/**
 * 스토리보드: 내 방 사진 ›››  추구미 사진.
 * 추구미 사진 속 가구마다 + 를 찍어 두고, 누르면 그 가구는 추구미 사진 속 가구와 비슷한 걸로 찾는다.
 * 위치(box)는 대략적인 추정이라 테두리는 그리지 않고 가운데에 점(+)만 찍는다 (조금 어긋나도 거슬리지 않게)
 */
function RoomFlow({
  analysis,
  fromMood,
  onToggle,
}: {
  analysis: RoomAnalysis;
  fromMood: string[];
  onToggle: (category: string) => void;
}) {
  const preview = previewOf(analysis.analysisId);
  const profile = analysis.profile;
  const moodPieces = profile ? profile.furniture.filter((f) => f.source === "mood") : [];
  // 사진 위에 + 를 찍을 수 없는 가구(사진이 없거나 위치를 못 읽음)는 사진 아래 버튼으로
  const spotted = preview?.mood ? moodPieces.filter((f) => validBox(f.box)) : [];
  const unspotted = Array.from(
    new Set(moodPieces.filter((f) => !spotted.includes(f)).map((f) => f.category)),
  ).filter((c) => !spotted.some((f) => f.category === c));
  const mood = profile
    ? Array.from(new Set([...profile.styles, ...profile.colors, ...profile.accentColors, ...profile.materials])).map(tagName)
    : [];

  return (
    <section className="flow">
      <p className="flow-label flow-room-label">내 방 사진</p>
      <p className="flow-label flow-mood-label">추구미</p>

      <div className="flow-frame flow-room">
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview.room} alt="내 방 사진" />
        ) : (
          <div className="flow-empty">새로고침하면 사진은 다시 보이지 않아요</div>
        )}
      </div>

      <div className="flow-arrow" aria-hidden="true">
        <span>›</span>
        <span>›</span>
        <span>›</span>
      </div>

      <div className="flow-frame flow-mood">
        {preview?.mood ? (
          <MoodPhoto src={preview.mood} pieces={spotted} fromMood={fromMood} onToggle={onToggle} />
        ) : (
          <div className="flow-empty">
            {mood.length > 0 ? (
              <div className="tags">
                {mood.slice(0, 6).map((t) => (
                  <span key={t} className="tag">
                    {t}
                  </span>
                ))}
              </div>
            ) : (
              "추구미 사진 없이 내 방 분위기로 골랐어요"
            )}
          </div>
        )}
      </div>

      {moodPieces.length > 0 && (
        <p className="flow-hint">
          {fromMood.length > 0
            ? `고른 가구 ${fromMood.length}개로 서로 어울리는 세트를 만들어요 · 여러 개 고를 수 있어요`
            : "추구미 속 가구로 세트를 만들었어요 · + 를 눌러 원하는 가구만 고를 수 있어요 (여러 개 가능)"}
        </p>
      )}

      {unspotted.length > 0 && (
        <div className="flow-picks" role="group" aria-label="추구미에서 찾을 가구">
          {unspotted.map((category) => {
            const on = fromMood.includes(category);
            return (
              <button
                key={category}
                type="button"
                aria-pressed={on}
                aria-label={on ? `${categoryName(category)} 빼기` : `${categoryName(category)}를 추구미처럼 찾기`}
                className={on ? "pick on" : "pick"}
                onClick={() => onToggle(category)}
              >
                <span className="pick-mark" aria-hidden="true">
                  {on ? "✓" : "+"}
                </span>
                {categoryName(category)}
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}

function validBox(box: number[] | null | undefined): box is number[] {
  return !!box && box.length === 4 && box[0] < box[2] && box[1] < box[3];
}

/** 사진 틀(4:3)과 같은 비율. CSS .flow-frame 의 aspect-ratio 와 맞춘다 */
const FRAME_RATIO = 4 / 3;

/**
 * 추구미 사진 + 가구마다 + 점.
 * 사진은 틀 안에 비율을 지켜(contain) 들어가서 위·아래나 양옆에 여백이 생긴다.
 * 사진 비율로 실제 사진이 차지하는 영역을 구해 그 안에서 위치를 잡는다 (틀 크기가 바뀌어도 % 라 그대로 맞는다)
 */
function MoodPhoto({
  src,
  pieces,
  fromMood,
  onToggle,
}: {
  src: string;
  pieces: RoomFurniture[];
  fromMood: string[];
  onToggle: (category: string) => void;
}) {
  const [ratio, setRatio] = useState<number | null>(null);

  // 사진이 실제로 차지하는 영역 (틀 기준 %)
  const area = !ratio
    ? null
    : ratio > FRAME_RATIO
      ? { left: 0, width: 100, height: (FRAME_RATIO / ratio) * 100, top: (100 - (FRAME_RATIO / ratio) * 100) / 2 }
      : { top: 0, height: 100, width: (ratio / FRAME_RATIO) * 100, left: (100 - (ratio / FRAME_RATIO) * 100) / 2 };

  return (
    <div className="mood-photo">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt="추구미 사진"
        onLoad={(e) => setRatio(e.currentTarget.naturalWidth / e.currentTarget.naturalHeight)}
      />
      {area &&
        pieces.map((piece, i) => {
          const [x0, y0, x1, y1] = piece.box!;
          const on = fromMood.includes(piece.category);
          const name = categoryName(piece.category);
          return (
            <button
              key={`${piece.category}-${i}`}
              type="button"
              aria-pressed={on}
              aria-label={on ? `${name} 빼기` : `${name}를 추구미처럼 찾기`}
              className={on ? "spot on" : "spot"}
              style={{
                left: `${area.left + ((x0 + x1) / 2) * area.width}%`,
                top: `${area.top + ((y0 + y1) / 2) * area.height}%`,
              }}
              onClick={() => onToggle(piece.category)}
            >
              <span className="spot-dot" aria-hidden="true">
                {on ? "✓" : "+"}
              </span>
              <span className="spot-name">{name}</span>
            </button>
          );
        })}
    </div>
  );
}

/** 세트: 가격 상관없이 / 같은 가격대 */
function SetView({
  set,
  analysisId,
  roomFor,
  fromMood,
}: {
  set: RoomSet;
  analysisId: string;
  roomFor: RoomFor;
  fromMood: string[];
}) {
  // 추구미에서 고른 품목은 카드 이름표에 "추구미"를 붙인다 (서버가 세트 맨 앞에 넣어 준다)
  const labelOf = (category: string, prefix?: string) =>
    [prefix, categoryName(category), fromMood.includes(category) ? "추구미" : null].filter(Boolean).join(" · ");
  const [tab, setTab] = useState<"any" | "same">("any");
  const [showMore, setShowMore] = useState(false);
  const hasSame = !!set.samePriceCenter && set.samePrice.length > 0;

  const center = tab === "any" ? set.center : set.samePriceCenter!;
  const pieces = tab === "any" ? set.anyPrice : set.samePrice;
  const more = tab === "any" ? set.more : set.samePriceMore;

  // 보이는 순서: 추구미에서 고른 가구(고른 순서, 중심 가구 포함) → 중심 가구 → 나머지
  const shown = [...pieces, ...(showMore ? more : [])];
  const centerPicked = fromMood.includes(center.category);
  const picked: (SetPiece | "center")[] = fromMood.flatMap<SetPiece | "center">((category) => {
    if (category === center.category) return ["center"];
    const piece = shown.find((p) => p.category === category);
    return piece ? [piece] : [];
  });
  const rest = shown.filter((p) => !fromMood.includes(p.category));

  return (
    <>
      <div className="tabs" role="tablist">
        <button role="tab" aria-selected={tab === "any"} className={tab === "any" ? "tab on" : "tab"} onClick={() => setTab("any")}>
          어울리는 세트
        </button>
        <button
          role="tab"
          aria-selected={tab === "same"}
          className={tab === "same" ? "tab on" : "tab"}
          disabled={!hasSame}
          onClick={() => setTab("same")}
          title={hasSame ? undefined : "가격 정보가 있는 가구가 없어 같은 가격대로 맞출 수 없어요"}
        >
          같은 가격대로
        </button>
      </div>
      {tab === "same" && set.samePriceUsesOtherCenter && (
        <p className="muted small-text">처음 고른 가구는 가격 정보가 없어서, 가격이 있는 비슷한 가구를 기준으로 맞췄어요.</p>
      )}

      <div className="cards">
        {/* 추구미에서 고른 가구를 맨 앞에 (고른 순서). 중심 가구는 고르지 않았으면 그 다음 */}
        {[...picked, ...(centerPicked ? [] : ["center" as const]), ...rest].map((piece) =>
          piece === "center" ? (
            <ItemCard
              key={`${tab}-center`}
              item={center}
              label={labelOf(center.category, "중심")}
              highlight
              analysisId={analysisId}
              roomFor={roomFor}
            />
          ) : (
            <PieceCard
              key={`${tab}-${piece.category}`}
              piece={piece}
              label={labelOf(piece.category)}
              analysisId={analysisId}
              roomFor={roomFor}
            />
          ),
        )}
      </div>
      {more.length > 0 && !showMore && (
        <div className="center">
          <button className="button outline" onClick={() => setShowMore(true)}>
            다른 품목 {more.length}개 더 보기
          </button>
        </div>
      )}
    </>
  );
}

/** 품목 하나: 추천 1개 + 다른 후보로 바꿔 보기 */
function PieceCard({
  piece,
  label,
  analysisId,
  roomFor,
}: {
  piece: SetPiece;
  label: string;
  analysisId: string;
  roomFor: RoomFor;
}) {
  const options = [piece.pick, ...piece.alternatives];
  const [index, setIndex] = useState(0);
  const item = options[index];
  return (
    <ItemCard
      item={item}
      label={label}
      analysisId={analysisId}
      roomFor={roomFor}
      footer={
        options.length > 1 && (
          <button className="link-plain small-text" onClick={() => setIndex((i) => (i + 1) % options.length)}>
            다른 후보 보기 ({index + 1}/{options.length})
          </button>
        )
      }
    />
  );
}

function ItemCard({
  item,
  label,
  highlight,
  analysisId,
  roomFor,
  footer,
}: {
  item: Item;
  label: string;
  highlight?: boolean;
  analysisId: string;
  roomFor: RoomFor;
  footer?: React.ReactNode;
}) {
  const router = useRouter();
  const { member } = useSession();
  const [saved, setSaved] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => setSaved(null), [item.itemId]);

  async function save() {
    if (!member) {
      router.push(`/login?next=${encodeURIComponent(`/rooms/${analysisId}?for=${roomFor}`)}`);
      return;
    }
    setBusy(true);
    try {
      setSaved(`${await saveToHomeBoard(item.itemId, analysisId)} 보드에 담았어요`);
    } catch (e) {
      setSaved(e instanceof Error ? e.message : "담지 못했어요");
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className={highlight ? "card highlight" : "card"}>
      <div className="card-image">
        {item.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={item.imageUrl} alt={item.name} loading="lazy" />
        ) : (
          <span className="muted small-text">사진 없음</span>
        )}
      </div>
      <div className="card-body">
        <p className="eyebrow">{label}</p>
        <h3 className="card-name" title={item.name}>
          {item.name}
        </h3>
        <div className="card-meta">
          {item.priceTier && <span className="tag">{priceTierName[item.priceTier]}</span>}
          {item.hiddenGem && <span className="tag mint">숨은 명품</span>}
          {item.ratingCount > 0 && <span className="muted small-text">평가 {item.ratingCount.toLocaleString()}개</span>}
        </div>
        {item.reasons.length > 0 && <p className="card-reason">{item.reasons.slice(0, 2).join(" · ")}</p>}
        <div className="card-actions">
          <button className="button small" disabled={busy} onClick={() => void save()}>
            {busy ? "담는 중…" : "담기"}
          </button>
          {footer}
        </div>
        {saved && <p className="notice small-text">{saved}</p>}
      </div>
    </article>
  );
}
