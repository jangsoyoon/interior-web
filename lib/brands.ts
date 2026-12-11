"use client";

import { api } from "./api";
import type { ProductSummary } from "./shopping";

/** 브랜드 소개: 카탈로그의 그 브랜드 상품들로 만든 프로필 (지어낸 이야기는 없다) */
export interface TagCount {
  name: string;
  count: number;
}

export interface BrandProfile {
  name: string;
  productCount: number;
  categories: TagCount[];
  styles: TagCount[];
  colors: TagCount[];
  materials: TagCount[];
  minPriceKrw: number | null;
  maxPriceKrw: number | null;
  medianPriceKrw: number | null;
  averageRating: number | null;
  ratingCount: number;
  origin: "DOMESTIC_PUBLIC" | "OVERSEAS" | "MIXED";
  coverImages: string[];
  featured: ProductSummary[];
}

export const brandProfile = (name: string) =>
  api.get<BrandProfile>(`/api/v1/brands/${encodeURIComponent(name)}/profile`);
