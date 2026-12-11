"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { SPACES } from "@/lib/categories";
import { brandProfile, type BrandProfile } from "@/lib/brands";
import { ProductBrowser } from "@/components/ProductBrowser";
import { BrandHero } from "./BrandHero";

/** 브랜드 소개(대표 사진·소개·태그) + 브랜드의 모든 상품과 필터 막대(품목·가격·정렬, 전체 상품 수) */
export function BrandPage({ brand }: { brand: string }) {
  const [profile, setProfile] = useState<BrandProfile | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let stopped = false;
    setLoaded(false);
    brandProfile(brand)
      .then((p) => !stopped && setProfile(p))
      .catch(() => !stopped && setProfile(null))
      .finally(() => !stopped && setLoaded(true));
    return () => {
      stopped = true;
    };
  }, [brand]);

  return (
    <div className="category-page">
      <nav className="crumbs" aria-label="위치">
        <Link href="/">쇼핑</Link>
        <span aria-hidden="true">›</span>
        <span>브랜드</span>
      </nav>
      <ProductBrowser
        spaces={SPACES}
        brand={brand}
        total={profile?.productCount}
        title={<BrandHero brand={brand} profile={profile} loaded={loaded} />}
      />
    </div>
  );
}
