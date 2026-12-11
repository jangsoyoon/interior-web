import { Suspense } from "react";
import { Shop } from "./Shop";

/** 첫 화면 = 쇼핑: 전체 상품 목록 (로그인 없이도 볼 수 있다) */
export default function HomePage() {
  return (
    <Suspense>
      <Shop />
    </Suspense>
  );
}
