import { Suspense } from "react";
import { KakaoCallback } from "./KakaoCallback";

export default function KakaoCallbackPage() {
  return (
    <Suspense>
      <KakaoCallback />
    </Suspense>
  );
}
