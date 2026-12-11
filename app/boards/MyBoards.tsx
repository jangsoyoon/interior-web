"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { createBoard, myBoards, type BoardSummary } from "@/lib/boards";
import { useSession } from "@/lib/session";

/** 내 보드 목록 + 새 보드 만들기. 로그인해야 볼 수 있다 */
export function MyBoards() {
  const router = useRouter();
  const { member } = useSession();
  const [boards, setBoards] = useState<BoardSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [making, setMaking] = useState(false);
    const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (member === null) router.replace("/login?next=/boards");
  }, [member, router]);

  useEffect(() => {
    if (!member) return;
    let stopped = false;
    myBoards()
      .then((list) => !stopped && setBoards(list))
      .catch((e: unknown) => !stopped && setError(e instanceof Error ? e.message : "보드를 불러오지 못했어요"));
    return () => {
      stopped = true;
    };
  }, [member]);

  async function make() {
    const value = title.trim();
    if (!value) {
      setError("보드 이름을 적어 주세요");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const board = await createBoard("INSPIRATION", value);
      router.push(`/boards/${board.boardId}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "보드를 만들지 못했어요");
      setBusy(false);
    }
  }

  if (!member) return <section className="panel narrow muted center">불러오는 중…</section>;

  return (
    <div className="boards-page">
      <div className="boards-head">
        <div>
          <h1 className="display-sm">내 추구미 보드</h1>
          <p className="muted small-text">닮고 싶은 방 사진을 모아 두는 곳이에요. 공개하면 집구경에서 다른 사람들도 볼 수 있어요. 마음에 든 상품은 북마크·장바구니에 담아요.</p>
        </div>
        {!making && (
          <button type="button" className="button" onClick={() => setMaking(true)}>
            + 새 보드
          </button>
        )}
      </div>

      {making && (
        <section className="board-new">
          <p className="muted small-text">보드 이름을 정하고, 만든 뒤 닮고 싶은 방 사진을 올려 주세요. 사진 속 가구와 닮은 상품을 찾아 드려요.</p>
          <div className="input-row">
            <input
              value={title}
              maxLength={40}
              autoFocus
              placeholder="예: 따뜻한 원목 침실"
              onChange={(e) => setTitle(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && void make()}
            />
            <button type="button" className="button small" disabled={busy} onClick={() => void make()}>
              {busy ? "만드는 중…" : "만들기"}
            </button>
            <button type="button" className="button small ghost" onClick={() => setMaking(false)}>
              취소
            </button>
          </div>
        </section>
      )}

      {error && <p className="error">{error}</p>}
      {!boards && !error && <p className="muted">불러오는 중…</p>}
      {boards && boards.length === 0 && !making && (
        <section className="panel narrow center">
          <p className="title-sm">아직 보드가 없어요</p>
          <p className="muted small-text">새 보드를 만들고 닮고 싶은 방 사진을 올려 보세요.</p>
          <Link href="/start" className="button">
            내 방 사진으로 시작하기
          </Link>
        </section>
      )}
      {boards && boards.length > 0 && (
        <div className="board-grid">
          {boards.map((b) => (
            <Link key={b.boardId} href={`/boards/${b.boardId}`} className="board-card">
              <span className="board-cover">
                {b.coverImageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={b.coverImageUrl} alt="" loading="lazy" onError={(e) => (e.currentTarget.style.visibility = "hidden")} />
                ) : (
                  <span className="muted small-text">비어 있어요</span>
                )}
              </span>
              <span className="board-card-body">
                <span className="board-card-title">{b.title}</span>
                <span className="muted small-text">사진 {b.photoCount}장</span>
                <span className={b.visibility === "PUBLIC" ? "tag mint" : "tag"}>{b.visibility === "PUBLIC" ? "공개" : "나만 보기"}</span>
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
