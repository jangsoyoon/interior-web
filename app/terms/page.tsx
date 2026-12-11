import type { Metadata } from "next";
import { SITE } from "@/lib/site";

export const metadata: Metadata = { title: "이용약관" };

/** 이용약관 (학습용 프로젝트 안내) */
export default function TermsPage() {
  return (
    <article className="page-lg policy-page">
      <p className="eyebrow-lg">TERMS</p>
      <h1 className="display-sm">이용약관</h1>
      <section>
        <h2>1. 서비스 안내</h2>
        <p>
          {SITE.name}은 방 사진과 취향 사진을 바탕으로 어울리는 가구를 추천하는 학습용 프로젝트입니다. 실제 상품 판매·결제·배송은 이루어지지 않으며, 주문·배송 상태는
          시연을 위해 자동으로 바뀝니다.
        </p>
      </section>
      <section>
        <h2>2. 회원과 게시물</h2>
        <p>
          회원은 스타일 보드에 사진을 올리고 공개할 수 있습니다. 다른 사람의 권리를 침해하는 사진은 올리지 말아 주세요. 공개한 사진은 다른 회원이 자신의 보드에 저장할 수
          있습니다.
        </p>
      </section>
      <section>
        <h2>3. 문의</h2>
        <p>
          서비스에 관한 문의는 <a href={`mailto:${SITE.email}`}>{SITE.email}</a> 로 보내 주세요.
        </p>
      </section>
    </article>
  );
}
