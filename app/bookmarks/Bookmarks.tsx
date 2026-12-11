"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { getBookmarks, loadBookmarks, type ProductSummary } from "@/lib/shopping";
import { useSession } from "@/lib/session";
import { ShopCard, ShopGrid } from "@/components/ShopCard";

/** 북마크: 나중에 다시 볼 상품 (하트를 다시 누르면 빠진다) */
export function Bookmarks() {
  const router = useRouter();
  const { member } = useSession();
  const [items, setItems] = useState<ProductSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (member === null) router.replace("/login?next=/bookmarks");
  }, [member, router]);

  useEffect(() => {
    if (!member) return;
    getBookmarks()
      .then((list) => {
        setItems(list);
        return loadBookmarks(list.map((p) => p.itemId));
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : "북마크를 불러오지 못했어요"));
  }, [member]);

  if (!member) return <p className="muted">불러오는 중…</p>;

  return (
    <div className="page-lg">
      <div className="page-head">
        <h1 className="display-sm">북마크</h1>
        {items && items.length > 0 && <p className="lead-lg">마음에 든 상품 {items.length}개</p>}
      </div>
      {error && <p className="error">{error}</p>}
      {!items && !error && <p className="muted">불러오는 중…</p>}
      {items && items.length === 0 && (
        <section className="empty-panel">
          <p className="title-sm">북마크한 상품이 없어요</p>
          <p className="muted">상품 사진의 하트를 누르면 여기에 모여요.</p>
          <Link href="/" className="button">
            상품 보러 가기
          </Link>
        </section>
      )}
      {items && items.length > 0 && (
        <ShopGrid>
          {items.map((p) => (
            <ShopCard key={p.itemId} product={p} />
          ))}
        </ShopGrid>
      )}
    </div>
  );
}
