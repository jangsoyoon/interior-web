"use client";

import Link from "next/link";
import type { BrandProfile, TagCount } from "@/lib/brands";
import { categoryName, productHref, tagHref, tagName } from "@/lib/room";
import { Loading } from "@/components/Loading";

const ORIGIN: Record<BrandProfile["origin"], string> = {
  DOMESTIC_PUBLIC: "국내 · 조달청 나라장터 등록 공급업체",
  OVERSEAS: "해외 판매 브랜드",
  MIXED: "국내·해외 판매",
};

/** 상위 몇 개 이름을 "·"로 잇는다 (한글 이름으로) */
const names = (list: TagCount[], n: number, label: (s: string) => string) =>
  list.slice(0, n).map((t) => label(t.name)).join("·");

/**
 * 소개 문장: 실제 카탈로그 집계로만 만든다 (실제 회사라 창립 이야기 같은 건 지어내지 않는다).
 * 주어를 빼서 브랜드 이름 뒤 조사(은/는)를 고르지 않아도 되게 쓴다
 */
function introOf(p: BrandProfile): string[] {
  const lines: string[] = [];
  const cats = names(p.categories, 2, categoryName);
  lines.push(
    cats
      ? `${cats}${p.categories.length > 2 ? " 등" : ""} 중심으로 상품 ${p.productCount.toLocaleString()}개를 선보이는 브랜드예요.`
      : `상품 ${p.productCount.toLocaleString()}개를 선보이는 브랜드예요.`,
  );
  const styles = names(p.styles, 2, tagName);
  const colors = names(p.colors, 2, tagName);
  const materials = names(p.materials, 2, tagName);
  // 조사가 이름 끝 글자에 따라 달라지지 않게 "스타일은 …, 색상은 …" 꼴로 쓴다
  const look = [
    styles && `스타일은 ${styles}`,
    colors && `색상은 ${colors}`,
    materials && `소재는 ${materials}`,
  ].filter(Boolean);
  if (look.length) lines.push(`${look.join(", ")} 위주예요.`);
  return lines;
}


/** 브랜드 페이지 머리: 대표 사진 + 소개 + 대표 태그. 못 불러오면 이름만 보인다 (상품 수는 필터 막대에) */
export function BrandHero({ brand, profile, loaded }: { brand: string; profile: BrandProfile | null; loaded: boolean }) {
  const name = profile?.name ?? brand;
  const tags = profile ? [...profile.styles.slice(0, 3), ...profile.colors.slice(0, 2), ...profile.materials.slice(0, 2)] : [];
  const covers = profile?.featured.filter((f) => f.imageUrl).slice(0, 4) ?? [];

  return (
    <section className={covers.length ? "brand-hero" : "brand-hero no-cover"}>
      <div className="brand-hero-text">
        <p className="eyebrow-lg">BRAND{profile ? ` · ${ORIGIN[profile.origin]}` : ""}</p>
        <h1 className="display-sm">{name}</h1>
        {!loaded && <Loading label="브랜드 정보를 불러오는 중" className="brand-intro" />}
        {profile && (
          <>
            <div className="brand-intro">
              {introOf(profile).map((l) => (
                <p key={l}>{l}</p>
              ))}
            </div>
            {tags.length > 0 && (
              <div className="tags brand-tags">
                {tags.map((t) => (
                  <Link key={t.name} href={tagHref(t.name)} className="tag tag-link">
                    #{tagName(t.name)}
                  </Link>
                ))}
              </div>
            )}
          </>
        )}
      </div>
      {covers.length > 0 && (
        <div className={`brand-cover n${covers.length}`}>
          {covers.map((p, i) => (
            <Link key={p.itemId} href={productHref(p.itemId)} className={i === 0 ? "brand-cover-main" : undefined}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.imageUrl!} alt={p.name} loading={i === 0 ? "eager" : "lazy"} />
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
