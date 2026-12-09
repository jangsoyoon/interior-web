/** 서버 응답 모양 (interior-recommender). 필요한 값만 적는다 */

export type Provider = "KAKAO" | "GOOGLE" | "DEV" | "EMAIL";

export interface Member {
  nickname: string;
  provider: Provider;
  joinedAt: string;
  /** 행동 기록용 가명 키 */
  interactionKey: string;
}

export const providerLabel: Record<Provider, string> = {
  KAKAO: "카카오",
  GOOGLE: "구글",
  DEV: "테스트 계정",
  EMAIL: "이메일",
};
