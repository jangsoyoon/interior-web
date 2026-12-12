# interior-web 이미지. interior-api 의 compose.yaml 이 web 서비스로 쓴다 (docker compose up --build)
FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM node:22-alpine AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
# /api 프록시 대상. next.config.ts 의 rewrites 는 빌드할 때 정해지므로 빌드 인자로 받는다
# (.env.local 의 API_ORIGIN 보다 환경 변수가 우선한다. NEXT_PUBLIC_* 는 .env.local / .env 에서 읽힌다)
ARG API_ORIGIN=http://api:8080
ENV API_ORIGIN=$API_ORIGIN
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1
ARG API_ORIGIN=http://api:8080
ENV API_ORIGIN=$API_ORIGIN
COPY --from=build /app ./
EXPOSE 3000
CMD ["npm", "start", "--", "-H", "0.0.0.0", "-p", "3000"]
