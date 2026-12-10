"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ApiError } from "@/lib/api";
import {
  anchorCategories,
  categoryName,
  getAnalysis,
  getRoomSet,
  photoUrl,
  previewOf,
  priceTierName,
  productHref,
  recommendForRoom,
  roomForName,
  searchCategories,
  similarToMoodPiece,
  tagName,
  type Item,
  type RoomAnalysis,
  type RoomFor,
  type RoomFurniture,
  type RoomSet,
} from "@/lib/room";
import { ItemCard, PieceCard } from "@/components/ProductCards";

const POLL_MS = 1500;

/** 한글 조사: 받침이 있으면 a, 없으면 b (예: josa("침대", "과", "와") → "와") */
function josa(word: string, a: string, b: string) {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  return code >= 0 && code <= 11171 && code % 28 !== 0 ? a : b;
}
const SLOW_AFTER_MS = 60_000;

/** 상품 목록: 추구미 사진 속 가구의 + (닮은 순) 또는 품목 검색 (내 방에 어울리는 순). 누르면 상세 화면 */
interface Picker {
  category: string;
  mode: "mood" | "room";
}

/**
 * 분석을 기다렸다가(워커가 처리) 결과와 추천 세트를 보여 준다.
 * 추구미 가구의 + 나 품목 검색으로 상품 목록을 열고, 상품을 누르면 상세 화면에서 그 상품과 어울리는 조합을 본다
 */
export function RoomResult({ analysisId }: { analysisId: string }) {
  const router = useRouter();
  const params = useSearchParams();
  const roomFor = (["adult", "kids", "baby"].includes(params.get("for") ?? "") ? params.get("for") : "adult") as RoomFor;

  const [analysis, setAnalysis] = useState<RoomAnalysis | null>(null);
  const [slow, setSlow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [set, setSet] = useState<RoomSet | null>(null);
  const [setError_, setSetError] = useState<string | null>(null);
  const [picker, setPicker] = useState<Picker | null>(null);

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
    getRoomSet(analysisId, roomFor)
      .then((result) => !stopped && setSet(result))
      .catch((e: unknown) => !stopped && setSetError(e instanceof Error ? e.message : "추천을 불러오지 못했어요"));
    return () => {
      stopped = true;
    };
  }, [analysis?.status, analysisId, roomFor]);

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

  const hasMood =
    !!analysis.hasMoodPhoto ||
    !!previewOf(analysisId)?.mood ||
    (analysis.profile?.furniture ?? []).some((f) => f.source === "mood");

  return (
    <div className="room">
      <RoomFlow
        analysis={analysis}
        hasMood={hasMood}
        active={picker?.mode === "mood" ? picker.category : null}
        onPick={(category) =>
          setPicker((p) => (p?.mode === "mood" && p.category === category ? null : { category, mode: "mood" }))
        }
      />

      {!hasMood && (
        <CategorySearch
          analysis={analysis}
          active={picker?.mode === "room" ? picker.category : null}
          onPick={(category) =>
            setPicker((p) => (p?.mode === "room" && p.category === category ? null : { category, mode: "room" }))
          }
        />
      )}

      {picker && (
        <CenterPicker
          key={`${picker.mode}-${picker.category}-${roomFor}`}
          analysisId={analysisId}
          roomFor={roomFor}
          picker={picker}
          onClose={() => setPicker(null)}
        />
      )}

      <div className="room-controls">
        <h2 className="title">어울리는 세트</h2>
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
      {set && <SetView set={set} analysisId={analysisId} roomFor={roomFor} />}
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
 * 추구미 사진 속 가구마다 + 를 찍어 두고, 누르면 그 가구와 닮은 상품 목록이 열린다 (한 번에 하나).
 * 위치(box)는 대략적인 추정이라 테두리는 그리지 않고 가운데에 점(+)만 찍는다 (조금 어긋나도 거슬리지 않게)
 */
function RoomFlow({
  analysis,
  hasMood,
  active,
  onPick,
}: {
  analysis: RoomAnalysis;
  hasMood: boolean;
  active: string | null;
  onPick: (category: string) => void;
}) {
  const roomSrc = photoUrl(analysis, "room");
  const moodSrc = photoUrl(analysis, "mood");
  const profile = analysis.profile;
  const moodPieces = profile ? profile.furniture.filter((f) => f.source === "mood") : [];
  // 사진 위에 + 를 찍을 수 없는 가구(사진이 없거나 위치를 못 읽음)는 사진 아래 버튼으로
  const spotted = moodSrc ? moodPieces.filter((f) => validBox(f.box)) : [];
  const unspotted = Array.from(
    new Set(moodPieces.filter((f) => !spotted.includes(f)).map((f) => f.category)),
  ).filter((c) => !spotted.some((f) => f.category === c));
  const mood = profile
    ? Array.from(new Set([...profile.styles, ...profile.colors, ...profile.accentColors, ...profile.materials])).map(tagName)
    : [];

  // 추구미 사진을 올리지 않았으면 추구미 칸 없이 내 방 사진만 가운데에
  if (!hasMood) {
    return (
      <section className="flow-single">
        <p className="flow-label">내 방 사진</p>
        <div className="flow-frame">
          <RoomPhoto src={roomSrc} />
        </div>
        {mood.length > 0 && (
          <div className="tags flow-single-tags">
            {mood.slice(0, 6).map((t) => (
              <span key={t} className="tag">
                {t}
              </span>
            ))}
          </div>
        )}
      </section>
    );
  }

  return (
    <section className="flow">
      <p className="flow-label flow-room-label">내 방 사진</p>
      <p className="flow-label flow-mood-label">추구미</p>

      <div className="flow-frame flow-room">
        <RoomPhoto src={roomSrc} />
      </div>

      <div className="flow-arrow" aria-hidden="true">
        <span>›</span>
        <span>›</span>
        <span>›</span>
      </div>

      <div className="flow-frame flow-mood">
        {moodSrc ? (
          <MoodPhoto src={moodSrc} pieces={spotted} active={active} onPick={onPick} />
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
        <p className="flow-hint">+ 를 누르면 그 가구와 닮은 상품을 볼 수 있어요</p>
      )}

      {unspotted.length > 0 && (
        <div className="flow-picks" role="group" aria-label="추구미 속 가구">
          {unspotted.map((category) => {
            const on = active === category;
            return (
              <button
                key={category}
                type="button"
                aria-pressed={on}
                className={on ? "pick on" : "pick"}
                onClick={() => onPick(category)}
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

/**
 * 추구미 사진이 없을 때: "어떤 가구를 찾고 있나요?" 검색.
 * 품목이 많아서 칩을 다 늘어놓는 대신 검색하고, 내 방 사진 속 가구 품목만 바로 누를 수 있게 둔다
 */
function CategorySearch({
  analysis,
  active,
  onPick,
}: {
  analysis: RoomAnalysis;
  active: string | null;
  onPick: (category: string) => void;
}) {
  const [categories, setCategories] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  useEffect(() => {
    let stopped = false;
    anchorCategories()
      .then((all) => !stopped && setCategories(all))
      .catch(() => !stopped && setCategories([]));
    return () => {
      stopped = true;
    };
  }, []);
  const inRoom = Array.from(new Set((analysis.profile?.furniture ?? []).map((f) => f.category))).filter((c) =>
    categories.includes(c),
  );
  const found = searchCategories(query, categories).slice(0, 8);
  const pick = (c: string) => {
    onPick(c);
    setQuery("");
    setOpen(false);
  };

  return (
    <section className="category-search">
      <label className="category-search-title" htmlFor="category-search">
        어떤 가구를 찾고 있나요?
      </label>
      <div className="search-box">
        <input
          id="category-search"
          type="search"
          placeholder="예: 책장, 러그, 식탁 의자"
          value={query}
          autoComplete="off"
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && found[0]) pick(found[0]);
          }}
        />
        {open && query.trim() && (
          <ul className="search-suggest" role="listbox">
            {found.length === 0 && <li className="muted small-text search-empty">맞는 가구가 없어요</li>}
            {found.map((c) => (
              <li key={c}>
                <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => pick(c)}>
                  {categoryName(c)}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      {inRoom.length > 0 && (
        <div className="quick-picks">
          <span className="muted small-text">내 방 사진 속 가구</span>
          {inRoom.map((c) => (
            <button
              key={c}
              type="button"
              aria-pressed={active === c}
              className={active === c ? "chip-option small on" : "chip-option small"}
              onClick={() => onPick(c)}
            >
              {categoryName(c)}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

/** 고른 품목의 상품 목록. 상품을 누르면 상세 화면에서 그 상품과 어울리는 조합을 본다 */
function CenterPicker({
  analysisId,
  roomFor,
  picker,
  onClose,
}: {
  analysisId: string;
  roomFor: RoomFor;
  picker: Picker;
  onClose: () => void;
}) {
  const [items, setItems] = useState<Item[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let stopped = false;
    const load =
      picker.mode === "mood"
        ? similarToMoodPiece(analysisId, picker.category, roomFor)
        : recommendForRoom(analysisId, picker.category, roomFor);
    load.then((r) => !stopped && setItems(r.items)).catch(() => !stopped && setFailed(true));
    return () => {
      stopped = true;
    };
  }, [analysisId, picker, roomFor]);

  const name = categoryName(picker.category);
  return (
    <section className="picker">
      <div className="picker-head">
        <p className="picker-title">
          {picker.mode === "mood" ? `추구미 속 ${name}${josa(name, "과", "와")} 닮은 ${name}` : `내 방에 어울리는 ${name}`}
          <span className="muted small-text"> · 누르면 이 상품과 어울리는 조합을 볼 수 있어요</span>
        </p>
        <button type="button" className="picker-close" aria-label="닫기" onClick={onClose}>
          ×
        </button>
      </div>
      {failed && <p className="error small-text">상품을 불러오지 못했어요</p>}
      {!items && !failed && <p className="muted small-text">불러오는 중…</p>}
      {items && items.length === 0 && <p className="muted small-text">이 품목에 고를 수 있는 상품이 없어요</p>}
      {items && items.length > 0 && (
        <div className="picker-row">
          {items.map((item) => (
            <Link key={item.itemId} href={productHref(item.itemId, analysisId, roomFor)} className="picker-card">
              <span className="picker-image">
                {item.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={item.imageUrl} alt="" loading="lazy" />
                ) : (
                  <span className="muted small-text">사진 없음</span>
                )}
              </span>
              <span className="picker-name" title={item.name}>
                {item.name}
              </span>
              <span className="picker-meta">
                {item.priceTier && <span className="tag">{priceTierName[item.priceTier]}</span>}
                {item.hiddenGem && <span className="tag mint">숨은 명품</span>}
              </span>
              <span className="picker-cta">어울리는 조합 보기</span>
            </Link>
          ))}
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
/** 내 방 사진. 서버 사진을 못 받으면(지워졌거나 서버 꺼짐) 빈 칸에 안내를 띄운다 */
function RoomPhoto({ src }: { src: string | null }) {
  const [broken, setBroken] = useState(false);
  if (!src || broken) return <div className="flow-empty">사진을 불러오지 못했어요</div>;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="내 방 사진" onError={() => setBroken(true)} />;
}

function MoodPhoto({
  src,
  pieces,
  active,
  onPick,
}: {
  src: string;
  pieces: RoomFurniture[];
  active: string | null;
  onPick: (category: string) => void;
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
          const on = active === piece.category;
          const name = categoryName(piece.category);
          return (
            <button
              key={`${piece.category}-${i}`}
              type="button"
              aria-pressed={on}
              aria-label={`${name}${josa(name, "과", "와")} 닮은 상품 보기`}
              className={on ? "spot on" : "spot"}
              style={{
                left: `${area.left + ((x0 + x1) / 2) * area.width}%`,
                top: `${area.top + ((y0 + y1) / 2) * area.height}%`,
              }}
              onClick={() => onPick(piece.category)}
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
function SetView({ set, analysisId, roomFor }: { set: RoomSet; analysisId: string; roomFor: RoomFor }) {
  const [tab, setTab] = useState<"any" | "same">("any");
  const [showMore, setShowMore] = useState(false);
  const hasSame = !!set.samePriceCenter && set.samePrice.length > 0;

  const center = tab === "any" ? set.center : set.samePriceCenter!;
  const pieces = tab === "any" ? set.anyPrice : set.samePrice;
  const more = tab === "any" ? set.more : set.samePriceMore;
  const centerLabel = `중심 · ${categoryName(center.category)}`;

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
        <ItemCard item={center} label={centerLabel} highlight room={analysisId} roomFor={roomFor} />
        {[...pieces, ...(showMore ? more : [])].map((piece) => (
          <PieceCard
            key={`${tab}-${piece.category}`}
            piece={piece}
            label={categoryName(piece.category)}
            room={analysisId}
            roomFor={roomFor}
          />
        ))}
      </div>
      {pieces.length === 0 && (
        <p className="muted small-text">함께 둘 다른 가구가 없어요. 추구미 사진에 다른 가구가 있으면 함께 골라 드려요.</p>
      )}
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

