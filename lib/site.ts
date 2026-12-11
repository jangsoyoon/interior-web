/**
 * 서비스 기본 정보 (머리글·바닥글·약관 페이지가 함께 쓴다).
 * 고객 문의 메일은 여기 한 곳만 바꾸면 바닥글·약관에 모두 반영된다
 */
export const SITE = {
  name: "룸메이트",
  englishName: "roomate",
  tagline: "우리 집 사진 한 장이면, 어울리는 가구를 골라 드려요.",
  email: "roomate.service@gmail.com",
  /** 시연용 상담 번호. 국내에 없는 국번(000)이라 실제 누군가의 번호와 겹치지 않는다 */
  phone: "02-000-0000",
  team: "룸메이트 팀",
  since: 2026,
} as const;
