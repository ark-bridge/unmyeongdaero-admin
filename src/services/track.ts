import { anyLabel } from "@/lib/labels";
import type { Attribution } from "./common";

/** 3-1 단계 퍼널 */
export type FunnelBy = "none" | "slug" | "source" | "medium" | "campaign" | "content" | "link" | "share" | "device" | "landing" | "referrer";
export const FUNNEL_BY: { value: FunnelBy; label: string }[] = [
  { value: "none", label: "전체" },
  { value: "slug", label: "상품(방)" },
  { value: "source", label: "유입처" },
  { value: "medium", label: "매체" },
  { value: "campaign", label: "캠페인" },
  { value: "content", label: "소재" },
  { value: "link", label: "뿌린 링크" },
  { value: "share", label: "공유 링크" },
  { value: "device", label: "기기" },
  { value: "landing", label: "첫 화면" },
  { value: "referrer", label: "이전 사이트" },
];

/** 서버가 라벨을 안 줄 때 쓰는 단계 이름(문서 3-1 순서) */
export const STEP_LABEL: Record<string, string> = {
  visit: "방문",
  product_view: "상품 보기",
  room_enter: "방 입장",
  input_done: "정보 입력 끝",
  checkout_open: "결제창",
  pay_click: "결제 누름",
  paid: "결제 완료",
  result_open: "결과 열람",
  read_complete: "끝까지 읽음",
};

export interface FunnelRow { group: string; label?: string; counts: number[]; raw?: number[]; revenue: number; visitors?: number; signups?: number; payers?: number; orders?: number }
export interface FunnelResp {
  steps: { key: string; label: string }[];
  rows: FunnelRow[];
  total: { counts: number[]; raw?: number[]; revenue: number; signups?: number; payers?: number; orders?: number; ordersCheck?: { payers?: number; orders?: number; revenue?: number } };
}

/** 3-2 방 안 단계 */
export interface RoomStepsResp {
  slug: string;
  steps: { step: string; label: string; reached: number; leftHere: number }[];
  rows?: { group: string; label?: string; reached: number[] }[];
}

/** 3-3 유입 경로 */
export type SourceBy = "source" | "medium" | "campaign" | "content" | "link" | "share" | "device" | "referrer" | "landing";
export const SOURCE_BY: { value: SourceBy; label: string }[] = [
  { value: "source", label: "유입처" },
  { value: "medium", label: "매체" },
  { value: "campaign", label: "캠페인" },
  { value: "content", label: "소재" },
  { value: "link", label: "뿌린 링크" },
  { value: "share", label: "공유 링크" },
  { value: "device", label: "기기" },
  { value: "referrer", label: "이전 사이트" },
  { value: "landing", label: "첫 화면" },
];
export interface SourceRow {
  key: string; label?: string; visitors: number; signups: number; payers: number; orders: number; revenue: number; convRate?: number; arpu?: number;
}

/** 3-4 한 사람 여정 */
export interface JourneyEvent { at: string; name: string; screen?: string; target?: string; props?: Record<string, unknown> | string | null }
export interface JourneyResp {
  attribution?: { first?: Attribution | null; last?: Attribution | null };
  user?: { userIdx: number; name?: string; nickname?: string; socialType?: string; status?: string; regDate?: string; lastLoginAt?: string; [k: string]: unknown } | null;
  anonIds?: string[];
  events: JourneyEvent[];
  orders: { orderNo: string; payAmount?: number; amount?: number; status?: string; method?: string; paidAt?: string; regDate?: string; items?: string[]; slugs?: string; slug?: string }[];
}

/** 빈 값/알 수 없음 이름 */
export const groupName = (g?: string | null, label?: string | null) => {
  if (label) return label;
  if (g == null || g === "" || g === "null" || g === "(direct)") return "직접 방문";
  if (g === "(none)") return "없음";
  if (g === "(unknown)") return "모름";
  return anyLabel(g);
};
