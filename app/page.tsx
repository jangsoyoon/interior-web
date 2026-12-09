import Link from "next/link";
import { Logo } from "@/components/Logo";

/** 첫 화면. 로그인 없이도 볼 수 있다 (서버에서 그려서 보내므로 검색·링크 미리보기에 잡힌다) */
export default function HomePage() {
  return (
    <section className="hero">
      <Logo size={72} wordmark={false} />
      <h1>
        우리 집 사진 한 장이면
        <br />
        어울리는 가구를 골라 드려요
      </h1>
      <p className="lead">
        방 사진을 올리면 분위기와 가구를 읽고, 함께 두기 좋은 가구 세트를 같은 가격대로도 추천해요.
      </p>
      <div className="actions">
        <Link href="/login?next=/" className="button">
          시작하기
        </Link>
      </div>
    </section>
  );
}
