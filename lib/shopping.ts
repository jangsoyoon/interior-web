"use client";

import { useEffect, useReducer } from "react";
import { api, query } from "./api";
import type { PriceTier } from "./room";

/**
 * 쇼핑: 전체 상품 목록, 장바구니, 북마크.
 * 장바구니 개수와 북마크 여부는 여러 화면(머리, 상품 카드, 상세)이 같이 보므로 이 파일의 작은 저장소에 두고 구독한다
 */

export interface ProductSummary {
  itemId: string;
  name: string;
  category: string;
  imageUrl: string | null;
  ratingCount: number;
  styles: string[];
  colors: string[];
  brand: string | null;
  priceTier: PriceTier | null;
  priceKrw?: number | null;
  priceEstimated?: boolean;
}

export interface CartLine {
  product: ProductSummary;
  quantity: number;
  addedAt: string;
}

export interface Cart {
  lines: CartLine[];
  totalQuantity: number;
}

export const PAGE_SIZE = 40;

/** 전체 상품 (인기 순). category 나 검색어로 좁힌다 */
export type ProductSort = "recommended" | "popular" | "price_asc" | "price_desc";

export const SORTS: { key: ProductSort; label: string }[] = [
  { key: "recommended", label: "추천순" },
  { key: "popular", label: "인기순" },
  { key: "price_asc", label: "낮은 가격순" },
  { key: "price_desc", label: "높은 가격순" },
];

/** 가격대 칩 (원, 양 끝 포함). key 는 주소(?price=)에 남는다 */
export const PRICE_RANGES: { key: string; label: string; min?: number; max?: number }[] = [
  { key: "", label: "전체 가격" },
  { key: "u50k", label: "5만원 이하", max: 50_000 },
  { key: "50k-100k", label: "5만~10만원", min: 50_000, max: 100_000 },
  { key: "100k-300k", label: "10만~30만원", min: 100_000, max: 300_000 },
  { key: "300k-500k", label: "30만~50만원", min: 300_000, max: 500_000 },
  { key: "o500k", label: "50만원 이상", min: 500_000 },
];

export function listProducts(params: {
  category?: string;
  /** 여러 품목 (큰 분류) */
  categories?: string[];
  keyword?: string;
  offset?: number;
  limit?: number;
  /** recommended(기본: 로그인 회원 취향) · popular · price_asc · price_desc */
  sort?: ProductSort;
  minPrice?: number;
  maxPrice?: number;
  /** 브랜드 페이지 */
  brand?: string;
  /** 태그 페이지 (스타일·색상·소재·마감) */
  tag?: string;
}) {
  const q: Record<string, string> = { limit: String(params.limit ?? PAGE_SIZE), offset: String(params.offset ?? 0) };
  if (params.sort) q.sort = params.sort;
  if (params.brand) q.brand = params.brand;
  if (params.tag) q.tag = params.tag;
  if (params.minPrice != null) q.minPrice = String(params.minPrice);
  if (params.maxPrice != null) q.maxPrice = String(params.maxPrice);
  if (params.category) q.category = params.category;
  if (params.categories?.length) q.categories = params.categories.join("|");
  if (params.keyword) q.query = params.keyword;
  return api.get<ProductSummary[]>(`/api/v1/products?${query(q)}`);
}

/** 목록과 같은 조건(품목·가격·검색어·브랜드·태그)의 전체 상품 수. 정렬·쪽은 상관없다 */
export async function countProducts(params: Omit<Parameters<typeof listProducts>[0], "offset" | "limit" | "sort">): Promise<number> {
  const q: Record<string, string> = {};
  if (params.brand) q.brand = params.brand;
  if (params.tag) q.tag = params.tag;
  if (params.minPrice != null) q.minPrice = String(params.minPrice);
  if (params.maxPrice != null) q.maxPrice = String(params.maxPrice);
  if (params.category) q.category = params.category;
  if (params.categories?.length) q.categories = params.categories.join("|");
  if (params.keyword) q.query = params.keyword;
  const res = await api.get<{ count: number }>(`/api/v1/products/count?${query(q)}`);
  return res.count;
}

// ── 작은 저장소 (장바구니 개수·북마크 여부) ──

const listeners = new Set<() => void>();
const bookmarked = new Map<string, boolean>();
let cartCount: number | null = null;

function notify() {
  listeners.forEach((l) => l());
}

function useStore() {
  const [, force] = useReducer((x: number) => x + 1, 0);
  useEffect(() => {
    listeners.add(force);
    return () => {
      listeners.delete(force);
    };
  }, []);
}

/** 로그아웃하면 지운다 (다른 회원의 표시가 남지 않게) */
export function resetShopping() {
  bookmarked.clear();
  cartCount = null;
  notify();
}

// ── 장바구니 ──

export async function getCart(): Promise<Cart> {
  const cart = await api.get<Cart>("/api/v1/me/cart");
  cartCount = cart.totalQuantity;
  notify();
  return cart;
}

export async function addToCart(itemId: string, quantity = 1): Promise<Cart> {
  const cart = await api.post<Cart>("/api/v1/me/cart/items", { itemId, quantity });
  cartCount = cart.totalQuantity;
  notify();
  return cart;
}

export async function changeCartQuantity(itemId: string, quantity: number): Promise<Cart> {
  const cart = await api.patch<Cart>(`/api/v1/me/cart/items/${encodeURIComponent(itemId)}`, { quantity });
  cartCount = cart.totalQuantity;
  notify();
  return cart;
}

export async function removeFromCart(itemId: string): Promise<Cart> {
  const cart = await api.delete<Cart>(`/api/v1/me/cart/items/${encodeURIComponent(itemId)}`);
  cartCount = cart.totalQuantity;
  notify();
  return cart;
}

/** 머리의 장바구니 개수. 로그인했을 때 한 번 읽는다 */
export function useCartCount(loggedIn: boolean): number | null {
  useStore();
  useEffect(() => {
    if (loggedIn && cartCount === null) getCart().catch(() => undefined);
  }, [loggedIn]);
  return loggedIn ? cartCount : null;
}

// ── 북마크 ──

export const getBookmarks = () => api.get<ProductSummary[]>("/api/v1/me/bookmarks");

/** 이 상품을 하트로 담은 사람 수 (로그인 없이) */
export const bookmarkCount = (itemId: string) =>
  api.get<{ count: number }>(`/api/v1/products/${encodeURIComponent(itemId)}/bookmark-count`).then((r) => r.count);

/** 목록에 보이는 상품들의 북마크 여부를 한 번에 읽어 둔다 (이미 아는 상품은 건너뛴다) */
export async function loadBookmarks(itemIds: string[]) {
  const unknown = Array.from(new Set(itemIds.filter((id) => !bookmarked.has(id)))).slice(0, 200);
  if (unknown.length === 0) return;
  const on = new Set(await api.get<string[]>(`/api/v1/me/bookmarks/check?${query({ itemIds: unknown.join(",") })}`));
  unknown.forEach((id) => bookmarked.set(id, on.has(id)));
  notify();
}

export async function setBookmark(itemId: string, on: boolean) {
  bookmarked.set(itemId, on); // 먼저 바꿔 보여 주고, 실패하면 되돌린다
  notify();
  try {
    if (on) await api.put(`/api/v1/me/bookmarks/${encodeURIComponent(itemId)}`);
    else await api.delete(`/api/v1/me/bookmarks/${encodeURIComponent(itemId)}`);
  } catch (e) {
    bookmarked.set(itemId, !on);
    notify();
    throw e;
  }
}

export function useBookmarked(itemId: string): boolean {
  useStore();
  return bookmarked.get(itemId) ?? false;
}

/** 목록 화면: 보이는 상품들의 북마크 여부를 읽어 둔다 (로그인했을 때만) */
export function usePreloadBookmarks(itemIds: string[], loggedIn: boolean) {
  const key = itemIds.join(",");
  useEffect(() => {
    if (!loggedIn || !key) return;
    loadBookmarks(key.split(",")).catch(() => undefined);
  }, [key, loggedIn]);
}
