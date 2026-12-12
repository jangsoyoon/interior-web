"use client";

import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import Link from "next/link";
import { fromDatasetReview, reviewEligibility, type ReviewEligibility } from "@/lib/orders";
import { myReviews, type MyReview as DatasetReview } from "@/lib/reviewers";
import { useSession } from "@/lib/session";
import { useRequireLogin } from "@/components/ShopCard";
import { ReviewEditor, type ReviewTarget } from "@/components/ReviewEditor";
import { Loading, Busy } from "@/components/Loading";

interface Summary {
  count: number;
  average: number | null;
  distribution: Record<string, number>;
}
interface Review {
  reviewer: string;
  rating: number | null;
  title: string;
  body: string;
  reviewedAt: string;
  /** 우리 서비스에서 산 회원이 쓴 리뷰 */
  verified: boolean;
}
type Sort = "recent" | "rating_high" | "rating_low";

const SORTS: { key: Sort; label: string }[] = [
  { key: "recent", label: "최신순" },
  { key: "rating_high", label: "별점 높은순" },
  { key: "rating_low", label: "별점 낮은순" },
];
const PAGE = 10;
const LONG = 220;

function Stars({ value, large }: { value: number | null; large?: boolean }) {
  const pct = Math.max(0, Math.min(100, ((value ?? 0) / 5) * 100));
  return (
    <span className={large ? "stars large" : "stars"} aria-label={`별점 ${value ?? "-"}점`}>
      <span className="stars-back">★★★★★</span>
      <span className="stars-front" style={{ width: `${pct}%` }}>
        ★★★★★
      </span>
    </span>
  );
}

/** 아바타: 사진이 없어 기본 얼굴 (쇼핑몰 리뷰처럼) */
function Avatar() {
  return (
    <span className="review-avatar" aria-hidden="true">
      <svg viewBox="0 0 40 40">
        <circle cx="15" cy="17" r="1.8" />
        <circle cx="25" cy="17" r="1.8" />
        <path d="M14 24.5c3.2 3 8.8 3 12 0" />
      </svg>
    </span>
  );
}

/**
 * 리뷰 한 개: 아바타 · 이름 / 별점 · 날짜 / 제목 / 본문
 */
function ReviewItem({ r }: { r: Review }) {
  const [open, setOpen] = useState(false);
  const long = r.body.length > LONG;
  const d = new Date(r.reviewedAt);
  return (
    <li className="review-item">
      <div className="review-item-head">
        <Avatar />
        <div className="review-item-who">
          <span className="review-item-name">{r.reviewer}</span>
          <span className="review-item-meta">
            <Stars value={r.rating} />
            <span>{`${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, "0")}.${String(d.getDate()).padStart(2, "0")}`}</span>
          </span>
        </div>
      </div>
      {r.title && <p className="review-item-title">{r.title}</p>}
      <p className="review-item-body">{open || !long ? r.body : `${r.body.slice(0, LONG)}…`}</p>
      {long && (
        <button type="button" className="review-more" onClick={() => setOpen(!open)}>
          {open ? "접기" : "더보기"}
        </button>
      )}
    </li>
  );
}

/** 리뷰 정렬 드롭다운 (상품 목록의 정렬 메뉴와 같은 모양). 바깥을 누르거나 Esc 로 닫는다 */
function SortMenu({ sort, onChange }: { sort: Sort; onChange: (s: Sort) => void }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  return (
    <div className="review-sort" ref={box}>
      <button
        type="button"
        className={open ? "filter-button sort open" : "filter-button sort"}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {SORTS.find((s) => s.key === sort)!.label} <span className="filter-caret" aria-hidden="true" />
      </button>
      {open && (
        <div className="filter-panel small right" role="menu" aria-label="리뷰 정렬">
          {SORTS.map((s) => (
            <button
              key={s.key}
              type="button"
              role="menuitemradio"
              aria-checked={sort === s.key}
              className={sort === s.key ? "sort-option on" : "sort-option"}
              onClick={() => {
                onChange(s.key);
                setOpen(false);
              }}
            >
              {s.label}
              {sort === s.key && (
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M5 12.5l4.5 4.5L19 7.5" />
                </svg>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * 상품 상세 리뷰: 평균 별점·별점 분포 + 리뷰 목록 (최신순·별점순, 더 보기).
 * totalRatings 는 아마존 전체 평점 수 (본문 없는 평점 포함). 목록은 본문이 있는 리뷰라 더 적을 수 있다
 */
export function ProductReviews({
  itemId,
  totalRatings,
  target,
}: {
  itemId: string;
  totalRatings: number;
  target: ReviewTarget;
}) {
  const { member } = useSession();
  const requireLogin = useRequireLogin();
  const [eligibility, setEligibility] = useState<ReviewEligibility | null>(null);
  const [writing, setWriting] = useState(false);
  const [reload, setReload] = useState(0);
  // 시연 회원: 이 상품에 연결된 학습 데이터 리뷰어가 남긴 리뷰 (아직 고치지 않았으면 "내 리뷰"로 보여 고칠 수 있게)
  const [datasetReview, setDatasetReview] = useState<DatasetReview | null>(null);

  // 리뷰 쓰기 버튼: 산 상품인지 (주문했거나, 시연 회원의 학습 데이터 구매) 미리 알아 둔다
  useEffect(() => {
    if (!member) {
      setEligibility(null);
      return;
    }
    let stopped = false;
    reviewEligibility(itemId)
      .then((e) => {
        if (stopped) return;
        setEligibility(e);
        if (e.canWrite && !e.review)
          return myReviews().then((list) => !stopped && setDatasetReview(list.find((r) => r.product.itemId === itemId && !r.hidden) ?? null));
        setDatasetReview(null);
      })
      .catch(() => !stopped && setEligibility(null));
    return () => {
      stopped = true;
    };
  }, [itemId, member, reload]);

  const [sort, setSort] = useState<Sort>("recent");
  const [summary, setSummary] = useState<Summary | null>(null);
  const [items, setItems] = useState<Review[] | null>(null);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = (offset: number) =>
    api.get<{ summary: Summary | null; items: Review[] }>(
      `/api/v1/products/${encodeURIComponent(itemId)}/reviews?sort=${sort}&limit=${PAGE}&offset=${offset}`,
    );

  useEffect(() => {
    let stopped = false;
    setItems(null);
    setError(null);
    load(0)
      .then((r) => {
        if (stopped) return;
        if (r.summary) setSummary(r.summary);
        setItems(r.items);
        setDone(r.items.length < PAGE);
      })
      .catch(() => !stopped && setError("리뷰를 불러오지 못했어요"));
    return () => {
      stopped = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itemId, sort, reload]);

  async function more() {
    if (!items) return;
    setBusy(true);
    try {
      const r = await load(items.length);
      setItems([...items, ...r.items]);
      setDone(r.items.length < PAGE);
    } catch {
      setError("리뷰를 불러오지 못했어요");
    } finally {
      setBusy(false);
    }
  }

  const count = summary?.count ?? 0;
  // 내 리뷰: 직접 쓴 리뷰, 없으면 연결된 학습 데이터 리뷰 (고쳐 저장하면 직접 쓴 리뷰가 된다)
  const mine = eligibility?.review ?? (datasetReview ? fromDatasetReview(datasetReview) : null);
  const hasMine = !!mine;
  const max = Math.max(1, ...Object.values(summary?.distribution ?? {}));

  return (
    <section className="product-combo product-reviews" id="reviews">
      <div className="reviews-head">
        <h2 className="section-title-lg">
          리뷰 <span className="muted">{count.toLocaleString()}</span>
        </h2>
        <div className="reviews-write">
          {member && eligibility && !eligibility.canWrite && (
            <span className="muted small-text">구매한 상품만 리뷰를 쓸 수 있어요</span>
          )}
          {hasMine && (
            <Link href={`/me?tab=reviews&item=${encodeURIComponent(itemId)}`} className="link-button">
              내 리뷰 보기
            </Link>
          )}
          <button
            type="button"
            className={hasMine ? "button outline" : "button"}
            disabled={!!member && (!eligibility || !eligibility.canWrite)}
            onClick={() => requireLogin() && setWriting(true)}
          >
            {hasMine ? "내 리뷰 수정" : "리뷰 쓰기"}
          </button>
        </div>
      </div>
      <ReviewEditor
        target={writing ? target : null}
        initial={mine}
        onClose={() => setWriting(false)}
        onSaved={() => {
          setWriting(false);
          setReload((n) => n + 1);
        }}
      />
      {error && <p className="error">{error}</p>}
      {summary && count === 0 && <p className="muted">아직 리뷰가 없어요.</p>}

      {summary && count > 0 && (
        <div className="review-summary">
          <div className="review-average">
            <strong>{summary.average?.toFixed(1) ?? "-"}</strong>
            <Stars value={summary.average} large />
            {totalRatings > count && (
              <span className="muted small-text">아마존 전체 평점 {totalRatings.toLocaleString()}개 중 글 리뷰 {count.toLocaleString()}개</span>
            )}
          </div>
          <ul className="review-bars">
            {[5, 4, 3, 2, 1].map((star) => {
              const n = summary.distribution[String(star)] ?? 0;
              return (
                <li key={star}>
                  <span>{star}점</span>
                  <span className="bar">
                    <span style={{ width: `${(n / max) * 100}%` }} />
                  </span>
                  <span className="muted">{n.toLocaleString()}</span>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {count > 0 && (
        <div className="review-toolbar">
          <span className="review-toolbar-count">
            전체 리뷰 <b>{count.toLocaleString()}</b>
          </span>
          <SortMenu sort={sort} onChange={setSort} />
        </div>
      )}

      {!items && !error && <Loading label="리뷰를 불러오는 중" />}
      {items && items.length > 0 && (
        <ul className="review-list">
          {items.map((r) => (
            <ReviewItem key={`${r.reviewer}-${r.reviewedAt}-${r.title}`} r={r} />
          ))}
        </ul>
      )}
      {items && !done && (
        <div className="center">
          <button type="button" className="button outline" disabled={busy} onClick={() => void more()}>
            {busy ? <Busy label="불러오는 중" /> : "리뷰 더 보기"}
          </button>
        </div>
      )}
    </section>
  );
}
