# interior-web

룸메이트 웹 서비스 (Next.js). API 는 [interior-recommender](../interior-recommender) (Spring).

## 실행

```bash
cp .env.example .env.local   # 값 채우기 (구글 웹 클라이언트 ID 등)
npm install
npm run dev                  # http://localhost:3000
```

Spring 서버는 `devlogin` 프로필로 8080 에서 켜 둔다. `/api/*` 는 Next 가 서버로 넘긴다 (next.config.ts).

## 로그인 구조

- 세션은 서버가 주는 `SESSION` 쿠키(HttpOnly). 화면 자바스크립트는 세션 번호를 모른다.
- 상태를 바꾸는 요청에는 `XSRF-TOKEN` 쿠키 값을 `X-XSRF-TOKEN` 헤더로 보낸다 (lib/api.ts).
- 카카오: `/api/v1/auth/kakao/web/authorize-url` → 카카오 로그인 → `/auth/kakao/callback` → `POST /api/v1/auth/web/kakao`
- 구글: 구글 버튼 → ID 토큰 → `POST /api/v1/auth/web/google`

## 콘솔 설정 (로컬)

- 카카오: REST API 키 > 카카오 로그인 리다이렉트 URI 에 `http://localhost:3000/auth/kakao/callback`
  (서버 `INTERIOR_KAKAO_WEB_REDIRECT_URIS` 에도 같은 값)
- 구글: 웹 클라이언트 > 승인된 자바스크립트 원본에 `http://localhost:3000`
