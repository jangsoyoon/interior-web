import { won } from "@/lib/room";
import type { OrderLine } from "@/lib/orders";

/** 주문서·결제 완료 화면의 상품 목록: 사진 · 이름 · 수량 · 금액 */
export function OrderLines({ lines }: { lines: OrderLine[] }) {
  return (
    <ul className="order-lines">
      {lines.map((l) => (
        <li key={l.itemId} className="order-line">
          <span className="order-line-image">
            {l.product?.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={l.product.imageUrl} alt="" />
            ) : null}
          </span>
          <span className="order-line-info">
            <span className="order-line-name">{l.name}</span>
            <span className="order-line-meta">
              {won(l.unitPriceKrw)} · {l.quantity}개
            </span>
          </span>
          <span className="order-line-price">{won(l.unitPriceKrw * l.quantity)}</span>
        </li>
      ))}
    </ul>
  );
}
