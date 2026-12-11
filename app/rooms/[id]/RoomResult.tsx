"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ApiError } from "@/lib/api";
import { PhotoSpots, validBox } from "@/components/PhotoSpots";
import { ShopCard, ShopGrid } from "@/components/ShopCard";
import { usePreloadBookmarks } from "@/lib/shopping";
import { useSession } from "@/lib/session";
import {
  anchorCategories,
  categoryName,
  getAnalysis,
  photoUrl,
  previewOf,
  recommendForRoom,
  roomForName,
  searchCategories,
  similarToMoodPiece,
  tagName,
  type Item,
  type RoomAnalysis,
  type RoomFor,
} from "@/lib/room";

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
 * 분석을 기다렸다가(워커가 처리) 결과를 보여 준다.
 * 흐름: 추구미 가구의 + 나 품목 검색으로 품목을 고른다 → 그 품목의 상품 목록 → 상품을 누르면 상세 화면,
 * 상세 화면 아래에서 그 상품과 어울리는 조합을 본다 (세트는 결과 화면이 아니라 상세 화면에서만)
 */
export function RoomResult({ analysisId }: { analysisId: string }) {
  const router = useRouter();
  const params = useSearchParams();
  const roomFor = (["adult", "kids", "baby"].includes(params.get("for") ?? "") ? params.get("for") : "adult") as RoomFor;

  const [analysis, setAnalysis] = useState<RoomAnalysis | null>(null);
  const [slow, setSlow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [picker, setPicker] = useState<Picker | null>(null);
  /** 사용자가 목록을 닫았으면 다시 자동으로 열지 않는다 */
  const [closed, setClosed] = useState(false);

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

  const moodCategories = Array.from(
    new Set((analysis?.profile?.furniture ?? []).filter((f) => f.source === "mood").map((f) => f.category)),
  );
  // 추구미 사진 속 가구가 있으면 첫 가구의 목록을 바로 열어 둔다 (빈 화면 대신)
  useEffect(() => {
    if (analysis?.status === "DONE" && !picker && !closed && moodCategories[0]) {
      setPicker({ category: moodCategories[0], mode: "mood" });
    }
  }, [analysis?.status, picker, closed, moodCategories]);

  const choose = (next: Picker) => {
    setClosed(false);
    setPicker((p) => (p?.mode === next.mode && p.category === next.category ? p : next));
  };
  const changeRoomFor = (key: RoomFor) => router.replace(`/rooms/${analysisId}?for=${key}`, { scroll: false });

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
        onPick={(category) => choose({ category, mode: "mood" })}
      />

      {!hasMood && (
        <CategorySearch
          analysis={analysis}
          active={picker?.mode === "room" ? picker.category : null}
          autoPick={!picker && !closed}
          onPick={(category) => choose({ category, mode: "room" })}
        />
      )}

      {picker && (
        <CenterPicker
          key={`${picker.mode}-${picker.category}-${roomFor}`}
          analysisId={analysisId}
          roomFor={roomFor}
          onRoomFor={changeRoomFor}
          picker={picker}
          onClose={() => {
            setPicker(null);
            setClosed(true);
          }}
        />
      )}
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
          <PhotoSpots
            src={moodSrc}
            alt="추구미 사진"
            spots={spotted.map((f, i) => ({
              key: `${f.category}-${i}`,
              box: f.box!,
              label: categoryName(f.category),
              on: active === f.category,
              onPick: () => onPick(f.category),
            }))}
          />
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
  autoPick,
  onPick,
}: {
  analysis: RoomAnalysis;
  active: string | null;
  /** 아직 아무것도 고르지 않았으면 내 방 사진 속 첫 가구를 골라 둔다 */
  autoPick: boolean;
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
  const first = inRoom[0];
  useEffect(() => {
    if (autoPick && first) onPick(first);
  }, [autoPick, first, onPick]);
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
  onRoomFor,
  picker,
  onClose,
}: {
  analysisId: string;
  roomFor: RoomFor;
  onRoomFor: (key: RoomFor) => void;
  picker: Picker;
  onClose: () => void;
}) {
  const [items, setItems] = useState<Item[] | null>(null);
  const [failed, setFailed] = useState(false);
  const { member } = useSession();
  usePreloadBookmarks((items ?? []).map((i) => i.itemId), !!member);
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
    <section className="picker list">
      <div className="picker-head">
        <p className="picker-title">
          {picker.mode === "mood" ? `추구미 속 ${name}${josa(name, "과", "와")} 닮은 ${name}` : `내 방에 어울리는 ${name}`}
          <span className="muted small-text"> · 상품을 누르면 자세히 보고, 어울리는 조합까지 볼 수 있어요</span>
        </p>
        <div className="picker-tools">
          <div className="chips" role="radiogroup" aria-label="누구의 방">
            {(Object.keys(roomForName) as RoomFor[]).map((key) => (
              <button
                key={key}
                type="button"
                role="radio"
                aria-checked={roomFor === key}
                className={roomFor === key ? "chip-option small on" : "chip-option small"}
                onClick={() => onRoomFor(key)}
              >
                {roomForName[key]}
              </button>
            ))}
          </div>
          <button type="button" className="picker-close" aria-label="닫기" onClick={onClose}>
            ×
          </button>
        </div>
      </div>
      {failed && <p className="error small-text">상품을 불러오지 못했어요</p>}
      {!items && !failed && <p className="muted small-text">불러오는 중…</p>}
      {items && items.length === 0 && <p className="muted small-text">이 품목에 고를 수 있는 상품이 없어요</p>}
      {items && items.length > 0 && (
        <ShopGrid>
          {items.map((item) => (
            <ShopCard key={item.itemId} product={item} room={analysisId} roomFor={roomFor} />
          ))}
        </ShopGrid>
      )}
    </section>
  );
}

/** 내 방 사진. 서버 사진을 못 받으면(지워졌거나 서버 꺼짐) 빈 칸에 안내를 띄운다 */
function RoomPhoto({ src }: { src: string | null }) {
  const [broken, setBroken] = useState(false);
  if (!src || broken) return <div className="flow-empty">사진을 불러오지 못했어요</div>;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="내 방 사진" onError={() => setBroken(true)} />;
}
