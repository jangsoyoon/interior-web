"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { rememberPreview, requestAnalysis, roomForName, type RoomFor } from "@/lib/room";

const MAX_BYTES = 10 * 1024 * 1024; // 서버 제한과 같게

/** 사진 올리기: 내 방 사진(필수) + 추구미 사진(선택) + 누구의 방인지 */
export function StartForm() {
  const router = useRouter();
  const [room, setRoom] = useState<File | null>(null);
  const [mood, setMood] = useState<File | null>(null);
  const [roomFor, setRoomFor] = useState<RoomFor>("adult");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
    <section className="start">
      <h1 className="title">우리 집 사진을 올려 주세요</h1>
      <p className="muted">방 전체가 보이게 찍은 사진이면 좋아요. 사진 속 위치 정보는 지우고 저장해요.</p>

      <div className="start-grid">
        <PhotoDrop label="내 방 사진" hint="필수" file={room} onFile={setRoom} onError={setError} />
        <PhotoDrop label="추구미 사진" hint="선택 · 이렇게 꾸미고 싶은 방 사진 (핀터레스트 등)" file={mood} onFile={setMood} onError={setError} />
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
              className={roomFor === key ? "chip-option on" : "chip-option"}
              onClick={() => setRoomFor(key)}
            >
              {roomForName[key]}
            </button>
          ))}
        </div>
      </div>

      {error && <p className="error">{error}</p>}
      <button className="button wide-lg" disabled={!room || busy} onClick={() => void submit()}>
        {busy ? "올리는 중…" : "어울리는 가구 찾기"}
      </button>
    </section>
  );
}

function PhotoDrop({
  label,
  hint,
  file,
  onFile,
  onError,
}: {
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
      className={["drop", dragging && "dragging", preview && "filled"].filter(Boolean).join(" ")}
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
