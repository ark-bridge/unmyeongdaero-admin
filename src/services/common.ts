import type { Period } from "@/lib/period";

/** 기간 쿼리 */
export const range = (p: Pick<Period, "from" | "to">) => ({ from: p.from, to: p.to });

/** 방문 유입 기록(visitor_attribution 의 first/last, orders.attr_first/last) - 서버가 주는 키를 그대로 쓰되 아는 키는 이름을 붙인다 */
export type Attribution = Record<string, unknown> & {
  source?: string; medium?: string; campaign?: string; content?: string; term?: string;
  referrer?: string; landing?: string; lk?: string; refShare?: string; ref_share?: string; at?: string;
};

export const ATTR_LABEL: Record<string, string> = {
  source: "유입처", utm_source: "유입처", utmSource: "유입처",
  medium: "매체", utm_medium: "매체", utmMedium: "매체",
  campaign: "캠페인", utm_campaign: "캠페인", utmCampaign: "캠페인",
  content: "소재", utm_content: "소재", utmContent: "소재",
  term: "검색어", utm_term: "검색어", utmTerm: "검색어",
  referrer: "이전 사이트", landing: "첫 화면", landingPath: "첫 화면", landingUrl: "첫 주소", referralCode: "추천 코드", promoCode: "프로모션 코드", anonId: "방문자 번호",
  gclid: "구글 광고", fbclid: "메타 광고", ttclid: "틱톡 광고", nclid: "네이버 광고",
  lk: "뿌린 링크", link: "뿌린 링크", refShare: "공유 링크", ref_share: "공유 링크", share: "공유 링크",
  device: "기기", regDate: "기록 때", touchType: "구분", n_query: "네이버 검색어", n_media: "네이버 매체", n_rank: "네이버 순위", at: "시각", touchedAt: "시각", firstAt: "처음 온 때", lastAt: "마지막 온 때",
};

/** 주문 상태 */
export const ORDER_STATUS: Record<string, { label: string; tone: "success" | "warning" | "danger" | "neutral" | "info" }> = {
  PAID: { label: "결제 완료", tone: "success" },
  PARTIAL_REFUNDED: { label: "부분 환불", tone: "warning" },
  REFUNDED: { label: "환불", tone: "danger" },
  CREATED: { label: "결제 전", tone: "neutral" },
  PENDING: { label: "결제 전", tone: "neutral" },
  READY: { label: "결제 전", tone: "neutral" },
  FAILED: { label: "실패", tone: "danger" },
  CANCELED: { label: "취소", tone: "neutral" },
  CANCELLED: { label: "취소", tone: "neutral" },
};

export const PAY_METHOD: Record<string, string> = {
  PG: "엠투넷 카드", MOCK: "가짜 결제", FREE_COUPON: "무료 쿠폰", CARD: "카드", KAKAOPAY: "카카오페이", NAVERPAY: "네이버페이", TOSSPAY: "토스페이", TRANSFER: "계좌이체",
};

/** 결제 목록의 방법 고르기 - 운명대로가 실제로 쓰는 것만 */
export const PAY_METHOD_FILTER = ["PG", "MOCK", "FREE_COUPON"] as const;

/** 실제 돈이 오가는 결제(엠투넷)인지 */
export const isRealPay = (method?: unknown, provider?: unknown) =>
  String(provider ?? "").toUpperCase() === "M2NET" || String(method ?? "").toUpperCase() === "PG";

/** 엠투넷 카드 취소 가능 기한 - 결제 시각 + 7일 (한국 시각 "YYYY-MM-DD HH:mm:ss" 기준) */
export const kstToDate = (s?: string | null): Date | null => {
  if (!s) return null;
  const t = s.trim().replace(" ", "T");
  const d = new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(t) ? t : `${t}+09:00`);
  return Number.isNaN(d.getTime()) ? null : d;
};
export const fmtKst = (d: Date) => new Date(d.getTime() + 9 * 3600 * 1000).toISOString().slice(0, 16).replace("T", " ");

export const SOCIAL: Record<string, string> = { KAKAO: "카카오", NAVER: "네이버", GOOGLE: "구글", APPLE: "애플", EMAIL: "이메일", LOCAL: "아이디" };

export const USER_STATUS: Record<string, { label: string; tone: "success" | "danger" | "neutral" | "warning" }> = {
  ACTIVE: { label: "정상", tone: "success" },
  BLOCKED: { label: "정지", tone: "danger" },
  SUSPENDED: { label: "정지", tone: "danger" },
  WITHDRAWN: { label: "탈퇴", tone: "neutral" },
  DORMANT: { label: "휴면", tone: "warning" },
};
