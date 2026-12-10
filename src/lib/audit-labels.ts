import type { DrawerKind } from "@/lib/drawer-store";

/** 관리자 활동 기록: 행동 이름을 쉬운 말로(모르는 것은 그대로) */
export const ACTION_LABEL: Record<string, string> = {
  LOGIN: "로그인", LOGIN_FAIL: "로그인 실패", LOGOUT: "로그아웃",
  USER_BLOCK: "회원 정지", USER_UNBLOCK: "회원 정지 풀기",
  ORDER_REFUND: "환불", ORDER_PARTIAL_REFUND: "부분 환불", REFUND: "환불", M2NET_EVENT_REPROCESS: "결제 알림 다시 처리",
  LINK_CREATE: "링크 만들기", LINK_UPDATE: "링크 고치기", LINK_PAUSE: "링크 멈춤", LINK_RESUME: "링크 다시 켜기", LINK_MEDIA: "링크 소재 올리기",
  READING_RETRY: "결과지 다시 시도",
  PRODUCT_UPDATE: "상품 고치기", COUPON_CREATE: "쿠폰 만들기", COUPON_ISSUE: "쿠폰 주기", COUPON_STATUS: "쿠폰 상태",
  REVIEW_HIDE: "후기 숨기기", REVIEW_SHOW: "후기 보이기",
  INQUIRY_ANSWER: "문의 답변", INQUIRY_ANSWER_EDIT: "문의 답변 고침", INQUIRY_CLOSE: "문의 닫기",
  CONFIG_UPDATE: "설정 바꾸기", ADMIN_CREATE: "관리자 추가", ADMIN_UPDATE: "관리자 고치기",
  ADMIN_RESET_PASSWORD: "비밀번호 초기화", ADMIN_PASSWORD_RESET: "비밀번호 초기화", ADMIN_PASSWORD_CHANGE: "내 비밀번호 바꿈",
};

export const TYPE_LABEL: Record<string, string> = {
  USER: "회원", ORDER: "주문", LINK: "링크", SHARE: "공유", READING: "결과지", ADMIN: "관리자",
  COUPON: "쿠폰", PRODUCT: "상품", REVIEW: "후기", INQUIRY: "문의", CONFIG: "설정",
};

/** 대상 종류 → 열 수 있는 서랍(대소문자 무시) */
export function auditDrawer(t?: string | null): DrawerKind | null {
  const k = String(t ?? "").toLowerCase();
  if (k.startsWith("user") || k === "member") return "user";
  if (k.startsWith("order") || k === "payment") return "order";
  if (k.startsWith("link") || k === "campaign_link") return "link";
  if (k.startsWith("share")) return "share";
  if (k.startsWith("reading")) return "reading";
  if (k === "product") return "product";
  if (k === "coupon") return "coupon";
  if (k === "review") return "review";
  if (k === "inquiry") return "inquiry";
  if (k === "admin") return "admin";
  return null;
}

export const actionTone = (a?: string) => (a?.includes("FAIL") ? "danger" : a === "LOGIN" ? "neutral" : a?.includes("REFUND") || a === "USER_BLOCK" ? "warning" : "primary") as "danger" | "neutral" | "warning" | "primary";

export const auditDetailText = (d: unknown, memo?: string) => {
  if (d == null || d === "") return memo ?? "";
  return typeof d === "string" ? d : JSON.stringify(d);
};
