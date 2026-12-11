import type { Metadata } from "next";
import { SITE } from "@/lib/site";

export const metadata: Metadata = { title: "개인정보처리방침" };

/** 개인정보처리방침 (학습용 프로젝트 안내) */
export default function PrivacyPage() {
  return (
    <article className="page-lg policy-page">
      <p className="eyebrow-lg">PRIVACY</p>
      <h1 className="display-sm">개인정보처리방침</h1>
      <section>
        <h2>1. 모으는 정보</h2>
        <p>로그인에 필요한 이메일·닉네임과, 서비스를 쓰며 남는 기록(북마크·장바구니·보드·버섯집사 대화)을 저장합니다.</p>
      </section>
      <section>
        <h2>2. 사진</h2>
        <p>
          올린 방 사진은 저장할 때 위치(GPS)·촬영 기기 같은 메타데이터를 모두 지우고, 가구 추천을 위한 분석에만 씁니다. 보드에서 사진을 빼면 사진과 분석 결과도 함께
          지워집니다.
        </p>
      </section>
      <section>
        <h2>3. 탈퇴와 삭제</h2>
        <p>탈퇴하면 회원 정보와 기록을 지우며, 공개 보드도 더 이상 보이지 않습니다.</p>
      </section>
      <section>
        <h2>4. 문의</h2>
        <p>
          개인정보에 관한 문의는 <a href={`mailto:${SITE.email}`}>{SITE.email}</a> 로 보내 주세요.
        </p>
      </section>
    </article>
  );
}
