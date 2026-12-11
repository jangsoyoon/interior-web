"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { CATEGORY_GROUPS } from "@/lib/categories";
import { rememberRoom } from "@/lib/assistant";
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
  rememberPreview,
  requestAnalysis,
  roomForName,
  searchCategories,
  similarToMoodPiece,
  tagName,
  type Item,
  type RoomAnalysis,
  type RoomFor,
} from "@/lib/room";

const POLL_MS = 1500;
const TABLEWARE = new Set(CATEGORY_GROUPS.filter((g) => g.key === "tableware").flatMap((g) => g.categories));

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
  // 쇼핑 도우미가 "내 방과 어울리는지" 볼 수 있게 마지막으로 본 내 방을 기억한다
  useEffect(() => rememberRoom(analysisId), [analysisId]);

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
      >
        {/* 추구미 사진이 없으면 내 방 사진 옆 한 칸에 품목 검색을 둔다 (바로 아래 추천 목록) */}
        <CategorySearch
          analysis={analysis}
          active={picker?.mode === "room" ? picker.category : null}
          autoPick={!picker && !closed}
          onPick={(category) => choose({ category, mode: "room" })}
        />
      </RoomFlow>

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

/**
 * 추구미 사진을 건너뛰었을 때 결과 화면에서 나중에 올리기.
 * 같은 내 방 사진 + 새 추구미 사진으로 분석을 새로 만들고 그 결과로 옮긴다 (내 방 사진은 다시 고르지 않아도 된다)
 */
function AddMoodLater({ analysis, roomSrc }: { analysis: RoomAnalysis; roomSrc: string | null }) {
  const router = useRouter();
  const roomFor = useSearchParams().get("for") ?? "adult";
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function upload(mood: File | undefined) {
    if (!mood || !roomSrc) return;
    if (!mood.type.startsWith("image/")) return setError("사진 파일만 올릴 수 있어요");
    if (mood.size > 10 * 1024 * 1024) return setError("사진은 10MB 이하로 올려 주세요");
    setBusy(true);
    setError(null);
    try {
      // 이미 올린 내 방 사진을 다시 받아 같은 사진으로 새 분석을 만든다
      const blob = await fetch(roomSrc, { credentials: "same-origin" }).then((r) => {
        if (!r.ok) throw new Error("내 방 사진을 불러오지 못했어요");
        return r.blob();
      });
      const room = new File([blob], "room.jpg", { type: blob.type || "image/jpeg" });
      const next = await requestAnalysis(room, mood);
      rememberPreview(next.analysisId, URL.createObjectURL(room), URL.createObjectURL(mood));
      router.push(`/rooms/${next.analysisId}?for=${roomFor}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "사진을 올리지 못했어요");
      setBusy(false);
    }
  }

  return (
    <div className="add-mood">
      <div>
        <p className="add-mood-title">추구미 사진도 있나요?</p>
        <p className="muted small-text">이렇게 꾸미고 싶은 방 사진을 올리면 그 분위기와 가구를 닮은 상품을 골라 드려요.</p>
        {error && <p className="error small-text">{error}</p>}
      </div>
      <button type="button" className="button outline" disabled={busy || !roomSrc} onClick={() => input.current?.click()}>
        {busy ? "올리는 중…" : "추구미 사진 올리기"}
      </button>
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          void upload(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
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
  children,
}: {
  analysis: RoomAnalysis;
  hasMood: boolean;
  active: string | null;
  onPick: (category: string) => void;
  /** 추구미 사진이 없을 때 사진 옆에 둘 품목 검색 */
  children?: ReactNode;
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

  // 추구미 사진을 올리지 않았으면 한 칸에: 왼쪽 내 방 사진(작게) · 오른쪽 분위기 태그 + 품목 검색 + 추구미 나중에 올리기
  if (!hasMood) {
    return (
      <section className="room-top">
        <div className="room-top-photo">
          <div className="flow-frame">
            <RoomPhoto src={roomSrc} />
          </div>
        </div>
        <div className="room-top-side">
          <div className="room-top-head">
            <p className="room-top-title">내 방 분위기</p>
            <p className="muted small-text">사진에서 읽은 스타일·색·소재예요. 이 분위기에 어울리는 상품을 골라 드려요.</p>
          </div>
          {mood.length > 0 && (
            <div className="tags room-top-tags">
              {mood.slice(0, 6).map((t) => (
                <span key={t} className="tag">
                  {t}
                </span>
              ))}
            </div>
          )}
          {children}
          <AddMoodLater analysis={analysis} roomSrc={roomSrc} />
        </div>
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
  const [searching, setSearching] = useState(false);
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
  // 처음 열어 둘 목록은 가구만 (사진에서 그릇 같은 소품을 잘못 읽어도 식기가 먼저 뜨지 않게)
  const first = inRoom.find((c) => !TABLEWARE.has(c));
  useEffect(() => {
    if (autoPick && first) onPick(first);
  }, [autoPick, first, onPick]);
  const pick = (c: string) => {
    onPick(c);
    setQuery("");
    setOpen(false);
    setSearching(false);
    // 고른 목록이 아래에 열리니 그쪽으로 내려 준다
    setTimeout(() => document.querySelector(".center-picker, .picker")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  };

  // 사진 속 가구가 있으면 칩이 먼저 (누르면 바로 아래에 추천), 다른 가구는 "다른 가구 찾기"를 눌러 검색
  const showInput = searching || inRoom.length === 0;
  return (
    <section className="category-search">
      <p className="category-search-title">어떤 가구를 찾고 있나요?</p>
      {inRoom.length > 0 && (
        <p className="muted small-text category-search-hint">사진에서 찾은 가구예요. 고르면 바로 아래에 내 방과 어울리는 상품이 나와요.</p>
      )}
      <div className="pick-row">
        {inRoom.map((c) => (
          <button
            key={c}
            type="button"
            aria-pressed={active === c}
            className={active === c ? "pick-chip on" : "pick-chip"}
            onClick={() => onPick(c)}
          >
            {categoryName(c)}
          </button>
        ))}
        {/* 사진에 없던 품목을 골랐으면 그것도 칩으로 보여 준다 */}
        {active && !inRoom.includes(active) && (
          <button type="button" aria-pressed className="pick-chip on">
            {categoryName(active)}
          </button>
        )}
        {!showInput && (
          <button type="button" className="pick-chip search" onClick={() => setSearching(true)}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="11" cy="11" r="6.5" />
              <path d="M16 16l4 4" />
            </svg>
            다른 가구 찾기
          </button>
        )}
      </div>
      {showInput && (
        <div className={inRoom.length > 0 ? "search-box with-cancel" : "search-box"}>
          <input
            id="category-search"
            type="search"
            placeholder="예: 책장, 러그, 식탁 의자"
            value={query}
            autoComplete="off"
            autoFocus={searching}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            onBlur={() => setTimeout(() => setOpen(false), 150)}
            onKeyDown={(e) => {
              if (e.key === "Escape" && inRoom.length > 0) {
                setSearching(false);
                return;
              }
              if (e.key !== "Enter") return;
              // 한글은 입력 중(조합 중)에 Enter 를 누르면 마지막 글자가 아직 query 에 없다 → 입력 칸의 값으로 찾는다
              const hit = searchCategories(e.currentTarget.value, categories)[0];
              if (!hit) return;
              e.preventDefault();
              e.currentTarget.blur(); // 조합 중이던 글자가 뒤늦게 들어와 목록이 다시 열리지 않게
              pick(hit);
            }}
          />
          {/* 사진 속 가구 칩으로 돌아가기 (칩이 없으면 검색이 유일한 방법이라 두지 않는다) */}
          {inRoom.length > 0 && (
            <button
              type="button"
              className="search-cancel"
              onClick={() => {
                setSearching(false);
                setQuery("");
              }}
            >
              취소
            </button>
          )}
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
