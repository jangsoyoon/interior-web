import Link from "next/link";
import { tagHref, tagName, type ProductDetail } from "@/lib/room";

const ASSEMBLY = { none: "완제품으로 와요", easy: "간단 조립", hard: "조립이 필요해요" } as const;

/** 상품 정보 표 (크기·수납·좌석·소재·색상·조립·스타일). 아는 것만 보여 준다. 상세 화면과 간략히 보기가 같이 쓴다 */
export function ProductFacts({ product, linkTags = true }: { product: ProductDetail; linkTags?: boolean }) {
  // 같은 한글 이름(예: 다른 세부 색)이 겹치면 처음 것 하나만
  const koNames = (values: string[]) => Array.from(new Set(values.map(tagName)));
  const styleTags = Array.from(new Map([...product.styles, ...product.finishes].map((raw) => [tagName(raw), raw] as const))).slice(0, 6);
  const spec = product.spec;
  const dims = spec
    ? [
        spec.widthCm != null && `가로 ${spec.widthCm}`,
        spec.depthCm != null && `깊이 ${spec.depthCm}`,
        spec.heightCm != null && `높이 ${spec.heightCm}`,
      ].filter(Boolean)
    : [];
  const storage = spec
    ? [spec.drawers ? `서랍 ${spec.drawers}` : null, spec.shelves ? `선반 ${spec.shelves}` : null, spec.doors ? `문 ${spec.doors}` : null].filter(Boolean)
    : [];
  const facts = (
    [
      ["크기", dims.length ? `${dims.join(" × ")}cm` : null],
      ["수납", storage.length ? storage.join(" · ") : null],
      ["좌석", spec?.seats ? `${spec.seats}인` : null],
      ["소재", product.materials.length ? koNames(product.materials).join(", ") : null],
      ["색상", product.colors.length ? koNames(product.colors).slice(0, 4).join(", ") : null],
      ["조립", spec?.assembly ? ASSEMBLY[spec.assembly] : null],
    ] as [string, string | null][]
  ).filter((f): f is [string, string] => f[1] != null);

  if (facts.length === 0 && styleTags.length === 0) return null;
  return (
    <dl className="product-facts">
      {facts.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
      {styleTags.length > 0 && (
        <div>
          <dt>스타일</dt>
          {/* 다른 칸과 같은 글자 모양으로 (알약이면 이 줄만 튀었다). 상세에서는 누르면 그 스타일 상품 목록 */}
          <dd>
            {styleTags.map(([ko, raw], i) => (
              <span key={ko}>
                {i > 0 && ", "}
                {linkTags ? (
                  <Link href={tagHref(raw)} className="fact-link">
                    {ko}
                  </Link>
                ) : (
                  ko
                )}
              </span>
            ))}
          </dd>
        </div>
      )}
    </dl>
  );
}
