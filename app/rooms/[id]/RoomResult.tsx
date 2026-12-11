"use client";

import { AnalyzingSignal } from "@/components/AnalyzingSignal";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { rememberRoom } from "@/lib/assistant";
import { SPACES } from "@/lib/categories";
import { ApiError } from "@/lib/api";
import { PhotoSpots, validBox } from "@/components/PhotoSpots";
import { ShopCard, ShopGrid } from "@/components/ShopCard";
import { usePreloadBookmarks } from "@/lib/shopping";
import { useSession } from "@/lib/session";
import { savedSpaceOf } from "@/lib/spaces";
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
import { Loading, Busy } from "@/components/Loading";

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
/** 제목에 쓸 공간 이름: "거실" · "침실" … 모르거나 기타면 "공간" ("내 거실 분위기", "내 공간에 어울리는 침대") */
function spaceWord(analysis: RoomAnalysis): string {
  return analysis.spaceLabel && analysis.space !== "OTHER" ? analysis.spaceLabel : "공간";
}

/** 공간 종류(analysis.space: "BEDROOM" …)별로 먼저 보여 줄 품목. 모르면 빈 목록 (사진 속 순서 그대로) */
function spaceCategories(space: string | null | undefined): string[] {
  const key = { LIVING: "living", BEDROOM: "bedroom", DINING: "dining", WORKSPACE: "study" }[space ?? ""] ?? null;
  return SPACES.find((s) => s.key === key)?.categories ?? [];
}

/** 서버(WeightedCompatibilityScoring.CURRENT_ROOM_REASON)가 지금 공간 가구와 맞는 상품에 붙이는 이유의 앞말 */
const CURRENT_ROOM_REASON = "내 공간 가구와 같은";

export function RoomResult({ analysisId }: { analysisId: string }) {
  const router = useRouter();
  const params = useSearchParams();
  const roomFor = (["adult", "kids", "baby"].includes(params.get("for") ?? "") ? params.get("for") : "adult") as RoomFor;

  const [analysis, setAnalysis] = useState<RoomAnalysis | null>(null);
  const [slow, setSlow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [picker, setPicker] = useState<Picker | null>(null);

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

  // 처음에는 아무 가구도 골라 두지 않는다 (사용자가 + 나 품목을 직접 누를 때 목록이 열린다)

  const choose = (next: Picker) => {
    // 고른 칩·+ 를 다시 누르면 해제 (아래 상품 목록도 닫힌다)
    setPicker((p) => (p?.mode === next.mode && p.category === next.category ? null : next));
  };
  const changeRoomFor = (key: RoomFor) => router.replace(`/rooms/${analysisId}?for=${key}`, { scroll: false });

  if (error) return <Notice text={error} />;
  // 끝난 상태(DONE·FAILED)가 아니면 모두 기다리는 중 (PENDING·PROCESSING, 혹시 모를 새 상태도)
  if (!analysis || (analysis.status !== "DONE" && analysis.status !== "FAILED")) {
    return (
      <section className="panel narrow center">
        <div className="spinner" aria-hidden="true" />
        <AnalyzingSignal />
        <p className="title-sm">사진을 분석하고 있어요</p>
        <p className="muted small-text">공간의 분위기와 가구를 읽는 중이에요. 보통 10~30초 걸려요.</p>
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
          onPick={(category) => choose({ category, mode: "room" })}
        />
      </RoomFlow>

      {picker && (
        <CenterPicker
          key={`${picker.mode}-${picker.category}-${roomFor}`}
          analysisId={analysisId}
          spaceWord={spaceWord(analysis)}
          roomFor={roomFor}
          onRoomFor={changeRoomFor}
          picker={picker}
          onClose={() => setPicker(null)}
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
        <p className="add-mood-title">원하는 스타일 사진도 있나요?</p>
        <p className="muted small-text">이렇게 꾸미고 싶은 방 사진을 올리면 그 분위기와 가구를 닮은 상품을 골라 드려요.</p>
        {error && <p className="error small-text">{error}</p>}
      </div>
      <button type="button" className="button outline" disabled={busy || !roomSrc} onClick={() => input.current?.click()}>
        {busy ? <Busy label="올리는 중" /> : "원하는 스타일 사진 올리기"}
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
            <RoomPhoto src={roomSrc} analysisId={analysis.analysisId} />
          </div>
        </div>
        <div className="room-top-side">
          <div className="room-top-head">
            <p className="room-top-title">내 {spaceWord(analysis)} 분위기</p>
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
      <p className="flow-label flow-room-label">내 공간 사진</p>
      <p className="flow-label flow-mood-label">원하는 스타일</p>

      <div className="flow-frame flow-room">
        <RoomPhoto src={roomSrc} analysisId={analysis.analysisId} />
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
            alt="원하는 스타일 사진"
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
              "원하는 스타일 사진 없이 내 공간 분위기로 골랐어요"
            )}
          </div>
        )}
      </div>

      {moodPieces.length > 0 && (
        <p className="flow-hint">+ 를 누르면 그 가구와 닮은 상품을 볼 수 있어요</p>
      )}

      {unspotted.length > 0 && (
        <div className="flow-picks" role="group" aria-label="원하는 스타일 사진 속 가구">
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
  // 무슨 공간인지 알면 그 공간 품목부터 (침실이면 침대·협탁·이불 …), 사진에 없어도 그 공간에서 많이 찾는 품목을 칩으로 더 보여 준다
  const spaceCats = spaceCategories(analysis.space);
  const rank = (c: string) => (spaceCats.includes(c) ? spaceCats.indexOf(c) : spaceCats.length);
  const inRoom = Array.from(new Set((analysis.profile?.furniture ?? []).map((f) => f.category)))
    .filter((c) => categories.includes(c))
    .sort((a, b) => rank(a) - rank(b));
  const forSpace = spaceCats.filter((c) => categories.includes(c) && !inRoom.includes(c)).slice(0, Math.max(0, 6 - inRoom.length));
  const found = searchCategories(query, categories).slice(0, 8);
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
      {(inRoom.length > 0 || forSpace.length > 0) && (
        <p className="muted small-text category-search-hint">
          {forSpace.length > 0 && analysis.spaceLabel
            ? `사진에서 찾은 가구와 ${analysis.spaceLabel}에서 많이 찾는 품목이에요. 고르면 바로 아래에 내 공간과 어울리는 상품이 나와요.`
            : "사진에서 찾은 가구예요. 고르면 바로 아래에 내 공간과 어울리는 상품이 나와요."}
        </p>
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
        {forSpace.map((c) => (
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
        {active && !inRoom.includes(active) && !forSpace.includes(active) && (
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
  spaceWord,
  roomFor,
  onRoomFor,
  picker,
  onClose,
}: {
  analysisId: string;
  /** "거실" · "침실" … 모르면 "공간" */
  spaceWord: string;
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
        <div className="picker-heading">
          <p className="picker-title">
            {picker.mode === "mood" ? `원하는 스타일 속 ${name}${josa(name, "과", "와")} 닮은 ${name}` : `내 ${spaceWord}에 어울리는 ${name}`}
          </p>
          <p className="picker-sub muted">상품을 누르면 자세히 보고, 어울리는 조합까지 볼 수 있어요</p>
        </div>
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
      {!items && !failed && <Loading label="불러오는 중" className="small-text" />}
      {items && items.length === 0 && <p className="muted small-text">이 품목에 고를 수 있는 상품이 없어요</p>}
      {/* 아이·아기 방인데 그 방 전용 상품이 하나도 없으면 어른 방과 같은 목록이 된다 → 왜 같은지 한 줄로 알린다 */}
      {items && items.length > 0 && roomFor !== "adult" && !items.some((i) => i.audience === roomFor.toUpperCase()) && (
        <p className="audience-note">
          {roomForName[roomFor]} 전용 {name}
          {josa(name, "이", "가")} 아직 적어서 누구나 쓰는 상품을 보여 드려요
        </p>
      )}
      {items && items.length > 0 && (
        <ShopGrid>
          {items.map((item) => (
            <ShopCard
              key={item.itemId}
              product={item}
              room={analysisId}
              roomFor={roomFor}
              footer={
                picker.mode === "mood" && item.reasons.some((r) => r.startsWith(CURRENT_ROOM_REASON)) ? (
                  <span className="fit-badge">내 공간과도 어울려요</span>
                ) : undefined
              }
            />
          ))}
        </ShopGrid>
      )}
    </section>
  );
}

/** 내 방 사진. 서버 사진을 못 받으면(지워졌거나 서버 꺼짐) 빈 칸에 안내를 띄운다 */
/**
 * 내 공간 사진. 보드에 올린 사진은 분석 주소로는 보이지 않으니(남이 주소로 못 보게 막아 둠),
 * 못 불러오면 내 공간에 저장된 사진인지 보고 주인 전용 주소로 다시 그린다
 */
function RoomPhoto({ src, analysisId }: { src: string | null; analysisId: string }) {
  const [current, setCurrent] = useState(src);
  const [broken, setBroken] = useState(false);
  const retried = useRef(false);

  function fallback() {
    if (retried.current) return setBroken(true);
    retried.current = true;
    savedSpaceOf(analysisId)
      .then((space) => (space ? setCurrent(space.photoUrl) : setBroken(true)))
      .catch(() => setBroken(true));
  }

  if (!current || broken) return <div className="flow-empty">사진을 불러오지 못했어요</div>;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={current} alt="내 공간 사진" onError={fallback} />;
}
