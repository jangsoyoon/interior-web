"use client";

import { AnalyzingSignal } from "@/components/AnalyzingSignal";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { takePendingAnalysis } from "@/lib/room";

type Pending = NonNullable<ReturnType<typeof takePendingAnalysis>>;

/**
 * 사진을 올리는 동안 보이는 화면. 결과 화면의 "분석하고 있어요"와 같은 모양이라
 * 올리기 → 분석이 한 화면처럼 이어진다. 올리기가 끝나면 결과 주소로 바꾼다(뒤로 가기에 남지 않게 replace).
 * 실패하면 같은 사진으로 다시 시도할 수 있다.
 */
export function PendingRoom() {
  const router = useRouter();
  const [failed, setFailed] = useState<{ message: string; pending: Pending } | null>(null);
  const started = useRef(false);

  const wait = useCallback(
    (pending: Pending) => {
      setFailed(null);
      pending.promise
        .then((analysis) => router.replace(`/rooms/${analysis.analysisId}?for=${pending.roomFor}`))
        .catch((e) => setFailed({ message: e instanceof Error ? e.message : "사진을 올리지 못했어요", pending }));
    },
    [router],
  );

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const pending = takePendingAnalysis();
    if (!pending) {
      router.replace("/start");
      return;
    }
    wait(pending);
  }, [router, wait]);

  if (failed) {
    return (
      <section className="panel narrow center">
        <p className="error">{failed.message}</p>
        <div className="button-row">
          <button type="button" className="button" onClick={() => wait(failed.pending.retry())}>
            다시 시도하기
          </button>
          <Link href="/start" className="button outline">
            다른 사진 고르기
          </Link>
        </div>
      </section>
    );
  }
  return (
    <section className="panel narrow center">
      <div className="spinner" aria-hidden="true" />
      <AnalyzingSignal />
        <p className="title-sm">사진을 분석하고 있어요</p>
      <p className="muted small-text">공간의 분위기와 가구를 읽는 중이에요. 보통 10~30초 걸려요.</p>
    </section>
  );
}
