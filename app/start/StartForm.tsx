"use client";

import Link from "next/link";
import { DropArt, SPACE_NAME, SpaceIcon, WHO_TEXT, WhoIcon, type SpaceKey } from "./WhoIcons";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { roomForName, startAnalysis, type RoomFor } from "@/lib/room";
import { guessSpace, SPACE_LABEL, withRo, type SpaceKind } from "@/lib/spaces";
import { useRequireLogin } from "@/components/ShopCard";
import { BoardPhotoPicker } from "./BoardPhotoPicker";
import { MoodOnlyDialog } from "./MoodOnlyDialog";

const MAX_BYTES = 10 * 1024 * 1024; // 서버 제한과 같게

/** 3단계 "누가 쓰나요" 카드 이름 (공간 이름과 겹치지 않게 사람만) */
const WHO_NAME: Record<RoomFor, string> = { adult: "어른", kids: "아이", baby: "아기" };

type Step = "room" | "mood" | "who";
const STEPS: { key: Step; label: string }[] = [
  { key: "room", label: "내 공간 사진" },
  { key: "mood", label: "원하는 스타일" },
  { key: "who", label: "공간 정보" },
];

/**
 * 내 집 꾸미기: 한 단계씩.
 * 01 내 방 사진(필수) → 02 "추구미 사진도 올리겠어요?" (올리거나 건너뛰기) → 03 누구의 방 → 맞춤 아이템 보기
 */
export function StartForm() {
  const router = useRouter();
  const [step, setStep] = useState<Step>("room");
  const [room, setRoom] = useState<File | null>(null);
  const [mood, setMood] = useState<File | null>(null);
  const [roomFor, setRoomFor] = useState<RoomFor>("adult");
  const [space, setSpace] = useState<SpaceKey | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [moodOnly, setMoodOnly] = useState(false);
  // 공간 사진을 고르면 뒤에서 무슨 공간인지 알아보고, 3단계에서 그 값으로 미리 골라 둔다 (따로 묻지 않고 3단계에서 확인)
  const [guess, setGuess] = useState<SpaceKind | null>(null);
  const [picked, setPicked] = useState(false);
  const [guessing, setGuessing] = useState(false);
  const pickedRef = useRef(false);

  useEffect(() => {
    if (!room) {
      setGuess(null);
      setGuessing(false);
      return;
    }
    let stopped = false;
    setPicked(false);
    pickedRef.current = false;
    setGuessing(true);
    void guessSpace(room).then((kind) => {
      if (stopped) return;
      setGuessing(false);
      setGuess(kind);
      // 알아보는 사이 사용자가 3단계에서 직접 골랐으면 그걸 둔다
      if (kind && !pickedRef.current) setSpace(kind);
    });
    return () => {
      stopped = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room]);

  const pickSpace = (kind: SpaceKey) => {
    setSpace(kind);
    setPicked(true);
    pickedRef.current = true;
  };

  const index = STEPS.findIndex((s) => s.key === step);

  function submit() {
    if (!room) return;
    startAnalysis(room, mood, { space: space ?? undefined, roomFor });
    router.push("/rooms/new");
  }

  return (
    <div className="studio">
      <aside className="studio-intro">
        <p className="eyebrow-lg">THE ROOM EDIT</p>
        <h1 className="display">
          마음에 쏙 드는 공간,
          <br />
          이제 우리 집으로!
        </h1>
        <p className="lead-lg">지금 공간과 따라 하고 싶은 인테리어 사진을 올리면, 어울리는 아이템을 골라 드려요.</p>

        {/* 잘 나오는 사진 팁 */}
        <div className="studio-tips">
          <p className="studio-tips-title">이런 사진이면 더 잘 찾아요</p>
          <ul>
            {[
              ["공간이 넓게 보이게", "가구 한두 개보다 공간 전체가 나오게 찍어 주세요."],
              ["밝을 때 찍은 사진", "색과 소재를 더 정확하게 읽어요."],
              ["가구가 가려지지 않게", "물건이 덜 올라가 있을수록 좋아요."],
            ].map(([title, text]) => (
              <li key={title}>
                <CheckIcon />
                <span>
                  <strong>{title}</strong>
                  <em>{text}</em>
                </span>
              </li>
            ))}
          </ul>
          <p className="studio-tips-note">사진 속 위치 정보는 지우고 저장해요.</p>
        </div>

        {/* 사진이 없는 사람: 그 자리에서 "분위기만으로 꾸며 보기" 창을 연다 (아래로 내려가지 않게) */}
        <button type="button" className="studio-nophoto" onClick={() => setMoodOnly(true)}>
          <span className="studio-nophoto-icon" aria-hidden="true">✦</span>
          <span>
            <strong>지금 공간 사진이 없나요?</strong>
            <em>원하는 분위기만 고르면 방 하나를 꾸며 드려요</em>
          </span>
        </button>

      </aside>

      <section className="studio-main">
        <ol className="progress-steps" aria-label={`${STEPS.length}단계 중 ${index + 1}단계`}>
          {STEPS.map((s, i) => {
            const state = i < index ? "done" : i === index ? "on" : "todo";
            return (
              <li key={s.key} className={state} aria-current={state === "on" ? "step" : undefined}>
                <span className="progress-dot">{state === "done" ? <CheckIcon /> : i + 1}</span>
                <span className="progress-label">
                  <span className="progress-no">STEP {String(i + 1).padStart(2, "0")}</span>
                  {s.label}
                </span>
              </li>
            );
          })}
        </ol>

        {step === "room" && (
          <div className="studio-step">
            <div className="studio-step-head">
              <div>
                <h2 className="studio-title">먼저 지금 공간 사진을 올려 주세요</h2>
                <p className="muted">꾸미고 싶은 공간이에요. 사진은 꼭 한 장 필요해요.</p>
              </div>
              <div className="studio-actions">
                <button className="button large" disabled={!room} onClick={() => setStep("mood")}>
                  다음 →
                </button>
              </div>
            </div>
            <PhotoDrop art="room" label="내 공간 사진" hint="필수 · 거실·침실·다이닝 어디든" file={room} onFile={setRoom} onError={setError} large />
          </div>
        )}

        {step === "mood" && (
          <div className="studio-step">
            <div className="studio-step-head">
              <div>
                <h2 className="studio-title">이렇게 바꾸고 싶은 사진이 있나요?</h2>
                <p className="muted">핀터레스트나 인스타에 저장해 둔 인테리어 사진이면 돼요. 그 분위기와 가구를 닮은 상품을 골라 드려요.</p>
              </div>
              <div className="studio-actions">
                <button className="button ghost large" onClick={() => setStep("room")}>
                  ← 이전
                </button>
                {/* 버튼 하나: 사진을 올리면 "다음", 안 올렸으면 "건너뛰기" (둘을 나란히 두면 고민 없이 건너뛰게 된다) */}
                <button className={mood ? "button large" : "button outline large"} onClick={() => setStep("who")}>
                  {mood ? "다음 →" : "건너뛰기 →"}
                </button>
              </div>
            </div>
            <PhotoDrop art="mood" label="원하는 스타일 사진" hint="선택 · 따라 하고 싶은 인테리어" file={mood} onFile={setMood} onError={setError} large />
          </div>
        )}

        {step === "who" && (
          <div className="studio-step">
            <div className="studio-step-head">
              <div>
                <h2 className="studio-title">어떤 공간인가요?</h2>
                <p className="muted">
                  {guessing && !picked ? (
                    <span className="guess-wait">
                      <span className="spinner small" aria-hidden="true" /> 사진을 보고 어떤 공간인지 알아보는 중이에요…
                    </span>
                  ) : guess && space === guess && !picked ? (
                    <>
                      사진을 보고 <b className="guess-mark">{SPACE_LABEL[guess]}</b>
                      {withRo(SPACE_LABEL[guess]).slice(SPACE_LABEL[guess].length)} 골라 뒀어요. 맞는지 확인해 주세요.
                    </>
                  ) : (
                    "공간에 맞는 품목부터 골라 드려요."
                  )}
                </p>
              </div>
              <div className="studio-actions">
                <button className="button ghost large" onClick={() => setStep("mood")}>
                  ← 이전
                </button>
                <button className="button large" disabled={!space} onClick={submit}>
                  {space ? "맞춤 아이템 보기 →" : "공간을 골라 주세요"}
                </button>
              </div>
            </div>
            <div className="space-cards" role="radiogroup" aria-label="어떤 공간">
              {(Object.keys(SPACE_NAME) as SpaceKey[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  role="radio"
                  aria-checked={space === key}
                  className={space === key ? "who-card space-card on" : "who-card space-card"}
                  onClick={() => pickSpace(key)}
                >
                  {/* "누가 쓰나요" 카드와 같은 체크 동그라미 (하나 고르는 칸이라는 게 보이게) */}
                  <span className="who-check" aria-hidden="true">
                    <CheckIcon />
                  </span>
                  <SpaceIcon kind={key} />
                  <strong>{SPACE_NAME[key]}</strong>
                </button>
              ))}
            </div>

            <h2 className="studio-title studio-subtitle">누가 쓰나요?</h2>
            <p className="muted">쓰는 사람에 맞춰 가구 크기와 분위기를 골라 드려요.</p>
            <div className="who-cards" role="radiogroup" aria-label="누가 쓰나요">
              {(Object.keys(roomForName) as RoomFor[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  role="radio"
                  aria-checked={roomFor === key}
                  className={roomFor === key ? "who-card on" : "who-card"}
                  onClick={() => setRoomFor(key)}
                >
                  <span className="who-check" aria-hidden="true">
                    <CheckIcon />
                  </span>
                  <WhoIcon kind={key} />
                  <strong>{WHO_NAME[key]}</strong>
                  <span className="who-text">{WHO_TEXT[key]}</span>
                </button>
              ))}
            </div>

          </div>
        )}

        {error && <p className="error">{error}</p>}
      </section>
      {moodOnly && <MoodOnlyDialog onClose={() => setMoodOnly(false)} />}
    </div>
  );
}

function PhotoDrop({
  art,
  label,
  hint,
  file,
  onFile,
  onError,
  large,
}: {
  large?: boolean;
  /** 빈 칸에 그릴 그림 */
  art: "room" | "mood";
  label: string;
  hint: string;
  file: File | null;
  onFile: (file: File | null) => void;
  onError: (message: string | null) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const requireLogin = useRequireLogin();
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    if (!file) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  function pick(candidate: File | undefined) {
    if (!candidate) return;
    if (!candidate.type.startsWith("image/")) return onError("사진 파일만 올릴 수 있어요");
    if (candidate.size > MAX_BYTES) return onError("사진은 10MB 이하로 올려 주세요");
    onError(null);
    onFile(candidate);
  }

  return (
    <div
      className={["drop", large && "large", dragging && "dragging", preview && "filled"].filter(Boolean).join(" ")}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        pick(e.dataTransfer.files[0]);
      }}
      onClick={() => input.current?.click()}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && input.current?.click()}
    >
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          pick(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      {preview ? (
        <>
          {/* 사진 양옆 빈자리는 같은 사진을 흐리게 깔아 채운다 (단색 띠 대신) */}
          <span className="drop-backdrop" style={{ backgroundImage: `url(${preview})` }} aria-hidden="true" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={preview} alt={label} className="drop-preview" />
          <button
            type="button"
            className="drop-remove"
            aria-label={`${label} 빼기`}
            onClick={(e) => {
              e.stopPropagation();
              onFile(null);
            }}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M7 7l10 10M17 7L7 17" />
            </svg>
          </button>
        </>
      ) : (
        <div className="drop-empty">
          <DropArt kind={art} />
          <span className="drop-buttons">
            <span className="drop-pick">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 5v14M5 12h14" />
              </svg>
              사진 올리기
            </span>
            <button
              type="button"
              className="drop-board"
              onClick={(e) => {
                e.stopPropagation();
                if (requireLogin()) setPicking(true);
              }}
            >
              {/* 보드 아이콘: 둥근 네모 하나를 왼쪽 긴 칸 + 오른쪽 두 칸으로 나눈 콜라주 (바깥 모서리만 둥글게) */}
              <svg viewBox="0 0 24 24" className="board-icon" aria-hidden="true">
                <path d="M6.2 4H11v16H6.2A2.2 2.2 0 0 1 4 17.8V6.2A2.2 2.2 0 0 1 6.2 4z" />
                <path d="M13 4h4.8A2.2 2.2 0 0 1 20 6.2V11h-7z" />
                <path d="M13 13h7v4.8a2.2 2.2 0 0 1-2.2 2.2H13z" />
              </svg>
              보드에서 가져오기
            </button>
          </span>
        </div>
      )}
      {picking && (
        <BoardPhotoPicker
          prefer={art === "room" ? "HOME" : "INSPIRATION"}
          onPick={(f) => pick(f)}
          onClose={() => setPicking(false)}
        />
      )}
    </div>
  );
}

/** 굵은 체크 (글자 ✓ 는 글꼴에 따라 너무 가늘어서 선으로 그린다) */
function CheckIcon() {
  return (
    <svg viewBox="0 0 24 24" className="check-icon" aria-hidden="true">
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  );
}
