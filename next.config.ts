import type { NextConfig } from "next";

/**
 * /api 요청은 Spring 서버(interior-recommender)로 넘긴다.
 * 브라우저 입장에서는 웹과 API가 같은 주소라서 세션 쿠키(SESSION, HttpOnly)와 CSRF 쿠키가 그대로 붙는다.
 * 운영에서도 같은 도메인 아래 두면 CORS 설정이 필요 없다.
 */
const apiOrigin = process.env.API_ORIGIN ?? "http://localhost:8080";

const nextConfig: NextConfig = {
  // 큐레이터·쇼핑 도우미는 에이전트가 도구를 여러 번 불러 30초를 넘길 수 있다 (프록시 기본 30초에 끊기지 않게)
  experimental: { proxyTimeout: 120_000 },
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${apiOrigin}/api/:path*` }];
  },
};

export default nextConfig;
