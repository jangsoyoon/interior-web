/** 사진 종류 아이콘: 우리 집 = 집, 스타일 = 별 (따라 하고 싶은 사진을 찜해 둔 느낌) · 나만 보기 = 자물쇠 */
export function HomeIcon({ size = 16 }: { size?: number }) {
  return (
    <svg className="kind-icon" viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      <path d="M3.5 11.2 12 4l8.5 7.2V20a1 1 0 0 1-1 1H15v-5.5H9V21H4.5a1 1 0 0 1-1-1z" />
    </svg>
  );
}

export function StarIcon({ size = 16 }: { size?: number }) {
  return (
    <svg className="kind-icon" viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      <path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z" />
    </svg>
  );
}

export function LockIcon({ size = 16 }: { size?: number }) {
  return (
    <svg className="kind-icon" viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      <rect x="5" y="11" width="14" height="10" rx="2.5" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
  );
}

/**
 * 사진 수를 종류별 아이콘으로: [집] 2  [별] 5. 0장인 쪽은 빼고, 하나도 없으면 "사진 0장".
 * 마우스를 올리면 바로 "내 공간 사진 2장 · 취향 사진 5장" 말풍선 (화면 읽기 프로그램도 그렇게 읽는다)
 */
export function PhotoKindCounts({ total, home, size = 14 }: { total: number; home: number; size?: number }) {
  const style = total - home;
  const label = [home > 0 ? `내 공간 사진 ${home}장` : null, style > 0 ? `취향 사진 ${style}장` : null].filter(Boolean).join(" · ");
  if (!label) return <span className="photo-kind-counts">사진 0장</span>;
  return (
    <span className="photo-kind-counts" role="img" aria-label={label} data-tip={label} tabIndex={0}>
      {home > 0 && (
        <span className="photo-kind-count home">
          <HomeIcon size={size} />
          {home}
        </span>
      )}
      {style > 0 && (
        <span className="photo-kind-count style">
          <StarIcon size={size} />
          {style}
        </span>
      )}
    </span>
  );
}
