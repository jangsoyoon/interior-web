"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { rememberPreview, requestAnalysis, roomForName, type RoomFor } from "@/lib/room";

const MAX_BYTES = 10 * 1024 * 1024; // 서버 제한과 같게

type Step = "room" | "mood" | "who";
const STEPS: { key: Step; label: string }[] = [
  { key: "room", label: "내 방 사진" },
  { key: "mood", label: "추구미 사진" },
  { key: "who", label: "누구의 방" },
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
  const [skippedMood, setSkippedMood] = useState(false);
  const [roomFor, setRoomFor] = useState<RoomFor>("adult");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const index = STEPS.findIndex((s) => s.key === step);

  async function submit() {
    if (!room || busy) return;
    setBusy(true);
    setError(null);
    try {
      const analysis = await requestAnalysis(room, mood);
      rememberPreview(analysis.analysisId, URL.createObjectURL(room), mood ? URL.createObjectURL(mood) : undefined);
      router.push(`/rooms/${analysis.analysisId}?for=${roomFor}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "사진을 올리지 못했어요");
      setBusy(false);
    }
  }

  return (
    <div className="studio">
      <aside className="studio-intro">
        <p className="eyebrow-lg">THE ROOM EDIT</p>
        <h1 className="display">
          내 방에,
          <br />
          내 취향을 더해요.
        </h1>
        <p className="lead-lg">
          내 방과 추구미 사진을 한 장씩 올려 주세요.
          <br />
          공간에 어울리는 아이템을 찾아 드릴게요.
        </p>
        <div className="studio-tip">✦ 방 전체가 보이는 사진일수록 더 잘 어울리는 아이템을 찾을 수 있어요. 사진 속 위치 정보는 지우고 저장해요.</div>
        <Link href="/boards" className="link-plain small-text">
          추구미 사진을 모아 두고 싶다면 → 내 추구미 보드
        </Link>
      </aside>

      <section className="studio-main">
        <ol className="progress-steps" aria-label={`${STEPS.length}단계 중 ${index + 1}단계`}>
          {STEPS.map((s, i) => {
            const state = i < index ? "done" : i === index ? "on" : "todo";
            return (
              <li key={s.key} className={state} aria-current={state === "on" ? "step" : undefined}>
                <span className="progress-dot">{state === "done" ? "✓" : i + 1}</span>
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
            <h2 className="studio-title">먼저 내 방 사진을 올려 주세요</h2>
            <p className="muted">꾸미고 싶은 공간이에요. 사진은 꼭 한 장 필요해요.</p>
            <PhotoDrop label="내 방 사진" hint="필수 · 지금 내 방" file={room} onFile={setRoom} onError={setError} large />
            <div className="studio-actions">
              <span />
              <button className="button large" disabled={!room} onClick={() => setStep("mood")}>
                다음 →
              </button>
            </div>
          </div>
        )}

        {step === "mood" && (
          <div className="studio-step">
            <h2 className="studio-title">추구미 사진도 올리겠어요?</h2>
            <p className="muted">이렇게 꾸미고 싶은 방 사진(핀터레스트 등)이 있으면 그 분위기와 가구를 닮은 상품을 골라 드려요.</p>
            <PhotoDrop label="추구미 사진" hint="선택 · 닮고 싶은 분위기" file={mood} onFile={setMood} onError={setError} large />
            <div className="studio-actions">
              <button className="button ghost large" onClick={() => setStep("room")}>
                ← 이전
              </button>
              <div className="studio-actions-right">
                {!mood && (
                  <button
                    className="button outline large"
                    onClick={() => {
                      setSkippedMood(true);
                      setStep("who");
                    }}
                  >
                    건너뛰기
                  </button>
                )}
                <button
                  className="button large"
                  disabled={!mood}
                  onClick={() => {
                    setSkippedMood(false);
                    setStep("who");
                  }}
                >
                  다음 →
                </button>
              </div>
            </div>
          </div>
        )}

        {step === "who" && (
          <div className="studio-step">
            <div className="studio-title-row">
              <h2 className="studio-title">사진 등록</h2>
              <span className="count-pill">✓ {mood ? 2 : 1}장 등록</span>
            </div>
            <div className={mood ? "photo-pair" : "photo-pair single"}>
              <PhotoCard no="01" title="내 방 사진" sub="꾸미고 싶은 공간" file={room!} onChange={() => setStep("room")} />
              {mood ? (
                <PhotoCard no="02" title="추구미 사진" sub="닮고 싶은 분위기" file={mood} onChange={() => setStep("mood")} />
              ) : (
                <button type="button" className="photo-add" onClick={() => setStep("mood")}>
                  <span className="step-no">02</span>
                  <strong>추구미 사진</strong>
                  <span className="muted small-text">건너뛰었어요 · 눌러서 올리기</span>
                </button>
              )}
            </div>

            <div className="field-block">
              <p className="field-title">누구의 방인가요?</p>
              <div className="chips" role="radiogroup">
                {(Object.keys(roomForName) as RoomFor[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    role="radio"
                    aria-checked={roomFor === key}
                    className={roomFor === key ? "chip-option large on" : "chip-option large"}
                    onClick={() => setRoomFor(key)}
                  >
                    {roomForName[key]}
                  </button>
                ))}
              </div>
            </div>

            <div className="studio-actions bordered">
              <span className="muted small-text">{mood ? "추천에는 두 사진을 함께 사용해요." : "내 방 사진으로 어울리는 가구를 골라요."}</span>
              <button className="button large" disabled={busy} onClick={() => void submit()}>
                {busy ? "올리는 중…" : "맞춤 아이템 보기 →"}
              </button>
            </div>
          </div>
        )}

        {error && <p className="error">{error}</p>}
      </section>
    </div>
  );
}

/** 올린 사진 카드 (마지막 단계): 사진 + 번호·이름 + 사진 변경 */
function PhotoCard({ no, title, sub, file, onChange }: { no: string; title: string; sub: string; file: File; onChange: () => void }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    const u = URL.createObjectURL(file);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);
  return (
    <div className="photo-card">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {url && <img src={url} alt={title} />}
      <div className="photo-card-foot">
        <div>
          <span className="step-no plain">{no}</span>
          <p className="photo-card-title">{title}</p>
          <p className="muted small-text">{sub}</p>
        </div>
        <button type="button" className="button outline" onClick={onChange}>
          사진 변경
        </button>
      </div>
    </div>
  );
}

function PhotoDrop({
  label,
  hint,
  file,
  onFile,
  onError,
  large,
}: {
  large?: boolean;
  label: string;
  hint: string;
  file: File | null;
  onFile: (file: File | null) => void;
  onError: (message: string | null) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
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
            ✕
          </button>
        </>
      ) : (
        <div className="drop-empty">
          <strong>{label}</strong>
          <span className="muted small-text">{hint}</span>
          <span className="small-text">끌어다 놓거나 눌러서 고르기</span>
        </div>
      )}
    </div>
  );
}
