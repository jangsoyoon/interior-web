import { useId, type ReactNode } from "react";

/**
 * 카테고리 일러스트 아이콘 (상자 없이 물건만 둥실 떠 있는 느낌). 64×64, 부드러운 그라데이션 + 바닥 그림자.
 * 상품 사진 대신 써서 카테고리 줄이 한 톤으로 정돈돼 보이게 한다
 */
export function CategoryIcon({ group, size = 64 }: { group: string; size?: number }) {
  const uid = useId().replace(/:/g, "");
  const g = (n: string) => `${uid}-${n}`;
  const url = (n: string) => `url(#${g(n)})`;
  const Grad = ({ id, from, to }: { id: string; from: string; to: string }) => (
    <linearGradient id={g(id)} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor={from} />
      <stop offset="1" stopColor={to} />
    </linearGradient>
  );
  const shadow = (rx = 20) => <ellipse cx="32" cy="58" rx={rx} ry="3" fill="rgba(42,27,25,0.12)" />;

  const icons: Record<string, ReactNode> = {
    living: (
      <>
        <defs>
          <Grad id="a" from="#d3d6db" to="#aeb2b9" />
          <Grad id="b" from="#c3c7cd" to="#9fa3aa" />
        </defs>
        {shadow(24)}
        <rect x="14" y="47" width="3" height="9" rx="1" fill="#d9b88f" />
        <rect x="47" y="47" width="3" height="9" rx="1" fill="#d9b88f" />
        <rect x="11" y="16" width="42" height="22" rx="7" fill={url("a")} />
        <rect x="9" y="33" width="46" height="15" rx="6" fill={url("b")} />
        <rect x="6" y="28" width="10" height="21" rx="5" fill={url("a")} />
        <rect x="48" y="28" width="10" height="21" rx="5" fill={url("a")} />
        <rect x="18" y="35" width="28" height="3" rx="1.5" fill="#fff" opacity=".35" />
      </>
    ),
    bedroom: (
      <>
        <defs>
          <Grad id="a" from="#f0d2a8" to="#cfa06b" />
        </defs>
        {shadow(18)}
        <rect x="17" y="50" width="3" height="7" rx="1" fill="#b8865a" />
        <rect x="44" y="50" width="3" height="7" rx="1" fill="#b8865a" />
        <rect x="14" y="20" width="36" height="31" rx="5" fill={url("a")} />
        <rect x="14" y="20" width="36" height="4" rx="2" fill="#fff" opacity=".35" />
        <rect x="18" y="27" width="28" height="9" rx="2.5" fill="#fff" opacity=".22" />
        <rect x="18" y="39" width="28" height="9" rx="2.5" fill="#fff" opacity=".22" />
        <circle cx="32" cy="31.5" r="1.6" fill="#9a6b42" />
        <circle cx="32" cy="43.5" r="1.6" fill="#9a6b42" />
        <path d="M27 20 L29 11 h6 l2 9z" fill="#fbe7c6" />
        <rect x="31" y="11" width="2" height="2" fill="#e0b37a" />
      </>
    ),
    desk: (
      <>
        <defs>
          <Grad id="a" from="#f2d5ad" to="#d4a873" />
          <Grad id="b" from="#8f97a3" to="#5f6773" />
        </defs>
        {shadow(25)}
        <rect x="10" y="35" width="3" height="21" rx="1.2" fill="#c49465" />
        <rect x="51" y="35" width="3" height="21" rx="1.2" fill="#c49465" />
        <rect x="6" y="31" width="52" height="5" rx="2.5" fill={url("a")} />
        <rect x="18" y="13" width="28" height="18" rx="3" fill={url("b")} />
        <rect x="20" y="15" width="24" height="13" rx="2" fill="#bcd6f0" />
        <rect x="20" y="15" width="24" height="5" rx="2" fill="#fff" opacity=".35" />
        <rect x="14" y="30" width="36" height="2" rx="1" fill="#6b7380" />
      </>
    ),
    dining: (
      <>
        <defs>
          <Grad id="a" from="#f3d4a8" to="#d6a66e" />
          <Grad id="b" from="#ffffff" to="#ece4d8" />
        </defs>
        {shadow(24)}
        <rect x="13" y="32" width="3.2" height="24" rx="1.3" fill="#c49465" />
        <rect x="47.8" y="32" width="3.2" height="24" rx="1.3" fill="#c49465" />
        <rect x="21" y="32" width="2.6" height="20" rx="1.2" fill="#b3845a" />
        <rect x="40.4" y="32" width="2.6" height="20" rx="1.2" fill="#b3845a" />
        <ellipse cx="32" cy="30" rx="27" ry="6" fill="#c9965f" />
        <ellipse cx="32" cy="28.5" rx="27" ry="6" fill={url("a")} />
        <ellipse cx="25" cy="27" rx="7" ry="1.6" fill="#fff" opacity=".35" />
        <ellipse cx="38" cy="25" rx="6" ry="2" fill="#fff" stroke="#e5dccf" strokeWidth=".8" />
        <path d="M24 20 h5 l-.8 6 h-3.4z" fill="#a9cdf2" />
        <path d="M25 14 c-2 3 0 5 1.5 6 M27 13 c2 3 0 5 -1 7" stroke="#7dbb73" strokeWidth="1.4" fill="none" strokeLinecap="round" />
      </>
    ),
    chair: (
      <>
        <defs>
          <Grad id="a" from="#f9c08a" to="#e8915a" />
          <Grad id="b" from="#f6ad73" to="#de7f47" />
        </defs>
        {shadow(16)}
        <rect x="20" y="38" width="3" height="18" rx="1.2" fill="#c9865a" />
        <rect x="41" y="38" width="3" height="18" rx="1.2" fill="#c9865a" />
        <rect x="21" y="8" width="22" height="25" rx="7" fill={url("a")} />
        <rect x="24" y="11" width="16" height="4" rx="2" fill="#fff" opacity=".35" />
        <rect x="16" y="31" width="32" height="9" rx="4" fill={url("b")} />
      </>
    ),
    storage: (
      <>
        <defs>
          <Grad id="a" from="#faf5ec" to="#e3d8c6" />
        </defs>
        {shadow(18)}
        <rect x="14" y="7" width="36" height="49" rx="4" fill={url("a")} />
        <rect x="17" y="10" width="30" height="13" rx="1.5" fill="#efe6d7" />
        <rect x="17" y="26" width="30" height="13" rx="1.5" fill="#efe6d7" />
        <rect x="17" y="42" width="30" height="11" rx="1.5" fill="#efe6d7" />
        <rect x="19" y="12" width="4" height="11" rx="1" fill="#8fb3d9" />
        <rect x="24" y="13" width="4" height="10" rx="1" fill="#f0a77a" />
        <rect x="29" y="12" width="3" height="11" rx="1" fill="#c9d7a6" />
        <rect x="36" y="31" width="8" height="8" rx="4" fill="#9cc49a" />
        <rect x="19" y="30" width="4" height="9" rx="1" fill="#e6c27c" />
        <rect x="20" y="46" width="12" height="7" rx="2" fill="#d9b88f" />
      </>
    ),
    bedding: (
      <>
        <defs>
          <Grad id="a" from="#a9cdf2" to="#6fa4dc" />
          <Grad id="b" from="#c4ddf6" to="#8dbbe8" />
        </defs>
        {shadow(22)}
        <rect x="9" y="38" width="46" height="18" rx="7" fill={url("a")} />
        <rect x="9" y="45" width="46" height="2" fill="#fff" opacity=".3" />
        <rect x="13" y="26" width="38" height="13" rx="6.5" fill={url("b")} />
        <rect x="15" y="14" width="34" height="13" rx="6.5" fill={url("b")} />
        <rect x="20" y="16" width="20" height="3" rx="1.5" fill="#fff" opacity=".5" />
      </>
    ),
    rug: (
      <>
        <defs>
          <Grad id="a" from="#f1a98a" to="#d3765a" />
        </defs>
        {shadow(24)}
        <rect x="7" y="28" width="42" height="22" rx="4" fill={url("a")} />
        <rect x="14" y="28" width="3" height="22" fill="#fbe3d4" opacity=".7" />
        <rect x="24" y="28" width="3" height="22" fill="#f7cf63" opacity=".8" />
        <rect x="34" y="28" width="3" height="22" fill="#fbe3d4" opacity=".7" />
        <ellipse cx="49" cy="39" rx="7" ry="11" fill="#e48c6d" />
        <ellipse cx="49" cy="39" rx="4" ry="7" fill="#c9664b" />
        <ellipse cx="49" cy="39" rx="1.6" ry="3" fill="#f6c3ae" />
      </>
    ),
    decor: (
      <>
        <defs>
          <Grad id="a" from="#f2a882" to="#d47a55" />
          <Grad id="b" from="#9fd08f" to="#5ea05c" />
        </defs>
        {shadow(14)}
        <path d="M32 36 C22 30 16 20 19 10 C27 13 31 22 32 36z" fill={url("b")} />
        <path d="M32 36 C42 30 48 20 45 10 C37 13 33 22 32 36z" fill={url("b")} />
        <path d="M32 36 C29 26 29 16 32 7 C35 16 35 26 32 36z" fill="#7dbb73" />
        <path d="M20 35 h24 l-3 21 h-18z" fill={url("a")} />
        <rect x="19" y="34" width="26" height="5" rx="2" fill="#e8936d" />
      </>
    ),
    mirror: (
      <>
        <defs>
          <Grad id="a" from="#e9c99d" to="#c79763" />
          <Grad id="b" from="#e4f0f8" to="#b8d2e4" />
        </defs>
        {shadow(14)}
        <path d="M18 56 V24 a14 14 0 0 1 28 0 V56z" fill={url("a")} />
        <path d="M21.5 53 V24.5 a10.5 10.5 0 0 1 21 0 V53z" fill={url("b")} />
        <path d="M26 22 l9 -6 2 3 -10 7z" fill="#fff" opacity=".6" />
        <path d="M27 32 l12 -8 1 2 -12 8z" fill="#fff" opacity=".4" />
      </>
    ),
    lighting: (
      <>
        <defs>
          <Grad id="a" from="#ffb07a" to="#ee6a3c" />
          <Grad id="b" from="#ffa36b" to="#e85f33" />
        </defs>
        {shadow(14)}
        <path d="M10 30 C10 14 54 14 54 30 C54 34 10 34 10 30z" fill={url("a")} />
        <ellipse cx="25" cy="21" rx="7" ry="2.5" fill="#fff" opacity=".45" />
        <rect x="29" y="31" width="6" height="21" rx="3" fill={url("b")} />
        <ellipse cx="32" cy="54" rx="13" ry="3.5" fill="#f07a48" />
      </>
    ),
    tableware: (
      <>
        <defs>
          <Grad id="a" from="#ffffff" to="#e9e2d8" />
        </defs>
        {shadow(22)}
        <ellipse cx="32" cy="50" rx="24" ry="6" fill="#efe8de" />
        <ellipse cx="32" cy="49" rx="24" ry="5" fill="#fbf8f3" stroke="#a9c3e0" strokeWidth="1.5" />
        <path d="M14 30 h36 c0 12 -8 19 -18 19 s-18 -7 -18 -19z" fill={url("a")} />
        <ellipse cx="32" cy="30" rx="18" ry="4" fill="#f4eee6" stroke="#8fb3d9" strokeWidth="1.5" />
        <path d="M18 37 h28" stroke="#8fb3d9" strokeWidth="1.5" strokeLinecap="round" opacity=".7" />
      </>
    ),
    glass: (
      <>
        <defs>
          <Grad id="a" from="#e8f2fa" to="#c7dcec" />
          <Grad id="b" from="#ffd08a" to="#f2a54a" />
        </defs>
        {shadow(14)}
        <path d="M44 24 c9 0 9 18 0 18" fill="none" stroke="#c7dcec" strokeWidth="4" strokeLinecap="round" />
        <path d="M18 12 h28 l-3 42 a3 3 0 0 1 -3 2 h-16 a3 3 0 0 1 -3 -2z" fill={url("a")} opacity=".95" />
        <path d="M19.5 28 h25 l-2 25 a2 2 0 0 1 -2 1.5 h-17 a2 2 0 0 1 -2 -1.5z" fill={url("b")} />
        <rect x="22" y="15" width="3" height="34" rx="1.5" fill="#fff" opacity=".55" />
      </>
    ),
    cutlery: (
      <>
        <defs>
          <Grad id="a" from="#eef1f4" to="#b4bcc5" />
        </defs>
        {shadow(14)}
        <g transform="rotate(-14 32 32)">
          <ellipse cx="24" cy="15" rx="5.5" ry="8" fill={url("a")} />
          <rect x="22.5" y="21" width="3" height="34" rx="1.5" fill={url("a")} />
        </g>
        <g transform="rotate(14 32 32)">
          <path d="M34 6 v10 M38 6 v10 M42 6 v10" stroke="#c2c9d1" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M33 14 h10 c0 5 -2 8 -5 8 s-5 -3 -5 -8z" fill={url("a")} />
          <rect x="36.5" y="21" width="3" height="34" rx="1.5" fill={url("a")} />
        </g>
      </>
    ),
    linen: (
      <>
        <defs>
          <Grad id="a" from="#9bbfd8" to="#7aa3c2" />
          <Grad id="b" from="#fbf5e9" to="#ece1cc" />
          <Grad id="c" from="#ead3a6" to="#d6b680" />
        </defs>
        {shadow(20)}
        <rect x="12" y="43" width="40" height="13" rx="4" fill={url("a")} />
        <rect x="12" y="30" width="40" height="13" rx="4" fill={url("b")} />
        <rect x="12" y="17" width="40" height="13" rx="4" fill={url("c")} />
        <rect x="16" y="19" width="32" height="2" rx="1" fill="#fff" opacity=".45" />
        <rect x="16" y="32" width="32" height="2" rx="1" fill="#fff" opacity=".6" />
        <rect x="16" y="45" width="32" height="2" rx="1" fill="#fff" opacity=".35" />
      </>
    ),
  };

  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      {icons[group] ?? icons.decor}
    </svg>
  );
}
