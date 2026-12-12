"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { brandHref, categoryName, productHref } from "@/lib/room";
import {
  deleteReview,
  REVIEW_BODY_MAX,
  REVIEW_BODY_MIN,
  REVIEW_TITLE_MAX,
  writeReview,
  type MyReview,
} from "@/lib/orders";
import { Busy } from "./Loading";
import { useConfirm } from "./ConfirmDialog";

export interface ReviewTarget {
  itemId: string;
  name: string;
  imageUrl: string | null;
  category?: string;
  brand?: string | null;
}

const LABELS = ["", "별로예요", "그저 그래요", "보통이에요", "좋아요", "최고예요"];

/**
 * 리뷰 쓰기·고치기 창 (산 상품에만 열린다). 별점 → 제목 → 내용 순으로, 저장하면 onSaved, 지우면 onSaved(null).
 * 마이페이지 구매 기록과 상품 상세의 "리뷰 쓰기"가 같이 쓴다
 */
export function ReviewEditor({
  target,
  initial,
  onClose,
  onSaved,
}: {
  /** null 이면 창이 닫혀 있다 */
  target: ReviewTarget | null;
  initial: MyReview | null;
  onClose: () => void;
  onSaved: (review: MyReview | null) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDialog, confirm] = useConfirm();

  // 부모가 다시 그려져 target 객체가 새로 만들어져도 쓰던 내용이 지워지지 않게, 상품·원래 리뷰가 바뀔 때만 채운다
  const openKey = target ? `${target.itemId}:${initial?.updatedAt ?? ""}` : null;
  useEffect(() => {
    if (!target) {
      dialog.current?.close();
      return;
    }
    setRating(initial?.rating ?? 0);
    setTitle(initial?.title ?? "");
    setBody(initial?.body ?? "");
    setError(null);
    if (!dialog.current?.open) dialog.current?.showModal();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openKey]);

  const bodyLength = body.trim().length;
  const ready = rating > 0 && title.trim().length > 0 && bodyLength >= REVIEW_BODY_MIN && bodyLength <= REVIEW_BODY_MAX;

  async function save() {
    if (!target || !ready) return;
    setBusy(true);
    setError(null);
    try {
      onSaved(await writeReview(target.itemId, { rating, title: title.trim(), body: body.trim() }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "리뷰를 저장하지 못했어요");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!target || !initial) return;
    if (!(await confirm({ title: "이 리뷰를 삭제할까요?", text: "삭제하면 되돌릴 수 없어요.", confirmLabel: "삭제", danger: true }))) return;
    setBusy(true);
    setError(null);
    try {
      await deleteReview(target.itemId);
      onSaved(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "리뷰를 삭제하지 못했어요");
    } finally {
      setBusy(false);
    }
  }

  const shown = hover || rating;
  // 고칠 리뷰가 있으면 지울 수 있다 (학습 데이터 리뷰도: 서버가 이 회원에게만 숨긴다)
  const canDelete = !!initial;
  return (
    <>
      <dialog
        ref={dialog}
        className="settings-dialog review-dialog review-editor"
        aria-labelledby="review-editor-title"
        onClick={(e) => e.target === e.currentTarget && !busy && onClose()}
        onClose={onClose}
      >
        {target && (
          <form
            className="settings-body"
            onSubmit={(e) => {
              e.preventDefault();
              void save();
            }}
          >
            <div className="settings-head">
              <h2 id="review-editor-title" className="title-sm">
                {initial ? "리뷰 수정" : "리뷰 쓰기"}
              </h2>
              <button type="button" className="settings-close" aria-label="닫기" onClick={onClose}>
                ×
              </button>
            </div>

            <div className="review-editor-product">
              <span className="review-editor-thumb">
                {target.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={target.imageUrl} alt="" />
                ) : null}
              </span>
              <div>
                {target.category && (
                  <span className="shop-card-eyebrow">
                    {categoryName(target.category)}
                    {target.brand && (
                      <>
                        {" · "}
                        <Link href={brandHref(target.brand)} className="eyebrow-link">
                          {target.brand}
                        </Link>
                      </>
                    )}
                  </span>
                )}
                <p className="review-editor-name">
                  <Link href={productHref(target.itemId)} className="review-editor-link">
                    {target.name}
                  </Link>
                </p>
              </div>
            </div>

            <fieldset className="review-editor-field">
              <legend>상품은 어떠셨나요?</legend>
              <div className="star-picker" onMouseLeave={() => setHover(0)}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    className={n <= shown ? "on" : undefined}
                    aria-label={`${n}점`}
                    aria-pressed={rating === n}
                    onMouseEnter={() => setHover(n)}
                    onClick={() => setRating(n)}
                  >
                    ★
                  </button>
                ))}
                <span className="star-picker-label">{shown ? LABELS[shown] : "별점을 골라 주세요"}</span>
              </div>
            </fieldset>

            <label className="review-editor-field">
              <span className="review-editor-legend">제목</span>
              <input
                value={title}
                maxLength={REVIEW_TITLE_MAX}
                placeholder="한 줄로 요약해 주세요"
                onChange={(e) => setTitle(e.target.value)}
              />
            </label>

            <label className="review-editor-field">
              <span className="review-editor-legend">
                내용
                <span className={bodyLength < REVIEW_BODY_MIN ? "muted small-text" : "muted small-text ok"}>
                  {bodyLength.toLocaleString()} / {REVIEW_BODY_MAX.toLocaleString()}자
                  {bodyLength < REVIEW_BODY_MIN ? ` · ${REVIEW_BODY_MIN}자 이상` : ""}
                </span>
              </span>
              <textarea
                value={body}
                rows={6}
                maxLength={REVIEW_BODY_MAX}
                placeholder="크기·색감·조립·마감 등 직접 써 보니 어땠는지 알려 주세요"
                onChange={(e) => setBody(e.target.value)}
              />
            </label>

            {error && <p className="error">{error}</p>}

            <div className="review-editor-actions">
              {canDelete && (
                <button type="button" className="review-editor-delete" disabled={busy} onClick={() => void remove()}>
                  삭제
                </button>
              )}
              <button type="button" className="button outline" disabled={busy} onClick={onClose}>
                취소
              </button>
              <button type="submit" className="button" disabled={busy || !ready}>
                {busy ? <Busy label="저장하는 중" /> : initial ? "저장" : "리뷰 등록"}
              </button>
            </div>
          </form>
        )}
      </dialog>
      {confirmDialog}
    </>
  );
}
