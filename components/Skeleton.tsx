/** 불러오는 동안 카드 모양 자리 (글자 "불러오는 중…" 대신) */
export function SkeletonCard() {
  return (
    <div className="skeleton-card" aria-hidden="true">
      <span className="skeleton-box" />
      <span className="skeleton-line short" />
      <span className="skeleton-line" />
      <span className="skeleton-line mid" />
    </div>
  );
}

export function SkeletonRow({ count = 5 }: { count?: number }) {
  return (
    <div className="skeleton-row" role="status" aria-label="불러오는 중">
      {Array.from({ length: count }, (_, i) => (
        <SkeletonCard key={i} />
      ))}
    </div>
  );
}

export function SkeletonGrid({ count = 8 }: { count?: number }) {
  return (
    <div className="shop-grid" role="status" aria-label="불러오는 중">
      {Array.from({ length: count }, (_, i) => (
        <SkeletonCard key={i} />
      ))}
    </div>
  );
}
