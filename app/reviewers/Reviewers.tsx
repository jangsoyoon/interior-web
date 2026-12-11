"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { reviewerModelName, sampleReviewers, shortId, type ReviewerModel, type ReviewerSummary } from "@/lib/reviewers";
import { Loading } from "@/components/Loading";

/**
 * 추천 체험: 모델을 학습시킨 실제 아마존 리뷰어(익명 ID) 중 한 명을 골라,
 * 그 사람이 리뷰한 상품과 모델이 그 사람에게 추천하는 상품을 본다
 */
export function Reviewers() {
  const router = useRouter();
  const params = useSearchParams();
  const model = (["dining", "room"].includes(params.get("model") ?? "") ? params.get("model") : null) as ReviewerModel | null;
  const seed = Number(params.get("seed") ?? "1") || 1;
  const [list, setList] = useState<ReviewerSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [direct, setDirect] = useState("");

  useEffect(() => {
    setList(null);
    setError(null);
    sampleReviewers(model, seed)
      .then(setList)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : "리뷰어를 불러오지 못했어요"));
  }, [model, seed]);

  const go = (next: { model?: ReviewerModel | null; seed?: number }) => {
    const q = new URLSearchParams();
    const m = next.model === undefined ? model : next.model;
    if (m) q.set("model", m);
    q.set("seed", String(next.seed ?? seed));
    router.replace(`/reviewers?${q.toString()}`, { scroll: false });
  };

  return (
    <div className="page-lg">
      <div className="page-head">
        <p className="eyebrow-lg">MODEL LAB</p>
        <h1 className="display-sm">리뷰어로 추천 체험하기</h1>
        <p className="lead-lg">
          추천 모델은 실제 아마존 리뷰 데이터로 학습했어요. 리뷰어 한 명을 골라 그 사람이 리뷰한 상품과,
          <br />
          모델이 그 사람에게 추천하는 상품을 나란히 비교해 보세요. (아이디는 데이터셋이 익명화한 값이에요)
        </p>
      </div>

      <div className="reviewer-tools">
        <div className="chips" role="radiogroup" aria-label="모델">
          {([null, "dining", "room"] as (ReviewerModel | null)[]).map((m) => (
            <button
              key={m ?? "all"}
              type="button"
              role="radio"
              aria-checked={model === m}
              className={model === m ? "chip-option large on" : "chip-option large"}
              onClick={() => go({ model: m })}
            >
              {m ? reviewerModelName[m] : "전체"}
            </button>
          ))}
        </div>
        <button type="button" className="button outline" onClick={() => go({ seed: seed + 1 })}>
          다른 리뷰어 보기 ↻
        </button>
        <form
          className="reviewer-direct"
          onSubmit={(e) => {
            e.preventDefault();
            const id = direct.trim();
            if (id) router.push(`/reviewers/${model ?? "room"}/${encodeURIComponent(id)}`);
          }}
        >
          <input value={direct} onChange={(e) => setDirect(e.target.value)} placeholder="리뷰어 ID로 바로 보기" />
          <button type="submit" className="button small">
            보기
          </button>
        </form>
      </div>

      {error && <p className="alert">{error}</p>}
      {!list && !error && <Loading label="불러오는 중" />}
      {list && list.length === 0 && (
        <section className="empty-panel">
          <p className="title-sm">체험 데이터가 아직 연결되지 않았어요</p>
          <p className="muted">서버 설정에 리뷰어 데이터 폴더(INTERIOR_REVIEWERS_DIR)를 넣어 주세요.</p>
        </section>
      )}
      {list && list.length > 0 && (
        <div className="reviewer-grid">
          {list.map((r) => (
            <Link key={`${r.model}-${r.reviewerId}`} href={`/reviewers/${r.model}/${encodeURIComponent(r.reviewerId)}`} className="reviewer-card">
              <span className="reviewer-avatar" aria-hidden="true">
                {r.reviewerId.slice(0, 2)}
              </span>
              <span className="reviewer-body">
                <span className="reviewer-name">리뷰어 {shortId(r.reviewerId)}</span>
                <span className="muted small-text">
                  {reviewerModelName[r.model]} · 리뷰 {r.reviewCount}개 · {new Date(r.firstReviewedAt).getFullYear()}~
                  {new Date(r.lastReviewedAt).getFullYear()}
                </span>
              </span>
              <span className="reviewer-go">›</span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
