"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { PinMasonry } from "@/components/PinCards";
import { followMember, memberPins, unfollowMember, type MemberPins } from "@/lib/pins";
import { useSession } from "@/lib/session";
import { Loading } from "@/components/Loading";

/** 한 사람이 공개 보드에 올린 사진 모아 보기 (집 구경에서 이름을 누르면) + 팔로우 */
export function MemberPage({ memberId }: { memberId: string }) {
  const { member } = useSession();
  const [data, setData] = useState<MemberPins | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [following, setFollowing] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    memberPins(memberId)
      .then((d) => {
        setData(d);
        setFollowing(d.following);
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : "불러오지 못했어요"));
  }, [memberId, member?.interactionKey]);

  async function toggleFollow() {
    if (!member) {
      window.location.href = `/login?next=${encodeURIComponent(window.location.pathname)}`;
      return;
    }
    setBusy(true);
    try {
      if (following) await unfollowMember(memberId);
      else await followMember(memberId);
      setFollowing(!following);
    } finally {
      setBusy(false);
    }
  }

  if (error) return <p className="error page-lg">{error}</p>;
  if (!data) return <Loading label="불러오는 중" className="page-lg" />;

  return (
    <div className="page-lg">
      <nav className="crumbs" aria-label="위치">
        <Link href="/homes">집 구경</Link>
        <span aria-hidden="true">›</span>
        <span>{data.nickname}</span>
      </nav>
      <header className="member-head">
        <span className="pin-avatar xl" aria-hidden="true">
          {data.nickname.slice(0, 1)}
        </span>
        <div className="member-head-text">
          <h1 className="display-sm">{data.nickname}</h1>
          <p className="muted">사진 {data.pins.length}장</p>
        </div>
        {!data.mine && (
          <button type="button" className={following ? "pin-follow on" : "pin-follow"} disabled={busy} onClick={() => void toggleFollow()}>
            {following ? "팔로잉" : "팔로우"}
          </button>
        )}
      </header>
      {data.pins.length === 0 ? <p className="muted">아직 공개한 사진이 없어요.</p> : <PinMasonry pins={data.pins} />}
    </div>
  );
}
