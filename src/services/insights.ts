/** 3-5 행동 지표(saju-backend docs/admin-api.md 3-5절) */

export type RoomPayBy = "room" | "step" | "link" | "source" | "campaign" | "device";
export const ROOM_PAY_BY: { value: RoomPayBy; label: string }[] = [
  { value: "room", label: "방" },
  { value: "step", label: "값 창이 열린 단계" },
  { value: "link", label: "뿌린 링크(/go)" },
  { value: "source", label: "유입처" },
  { value: "campaign", label: "캠페인" },
  { value: "device", label: "기기" },
];
export interface RoomPayRow {
  group: string; label?: string; people: number; opens: number; clicked: number; checkoutPage: number; payers: number; revenue: number; clickRate: number; payRate: number;
}
export interface RoomPayResp { by: RoomPayBy; rows: RoomPayRow[]; total: Omit<RoomPayRow, "group" | "label"> }

export interface ReviewRateRow {
  group: string; label?: string; prompted: number; submitted: number; fails: number; paidItems: number; reviews: number; avgRating: number | null; writeRate: number; reviewRate: number;
}
export interface ReviewRateResp { rows: ReviewRateRow[]; total: Omit<ReviewRateRow, "group" | "label" | "avgRating"> }

export interface KeywordRow { q: string; n: number; people: number; zero: number; avgResults: number | null; withPaid: number; lastAt?: string }
export interface SearchResp { total: { searches: number; people: number; zero: number; hidden: number; zeroRate: number } | null; top: KeywordRow[]; zero: KeywordRow[] }

export interface PayFailReason { reason: string; label: string; kind: string; n: number; people: number; lastAt?: string }
export interface PayFailSlug { group: string; label?: string; slug: string; clicks: number; fails: number; successes: number; failRate: number }
export interface PayFailResp {
  total: { clicks: number; fails: number; successes: number; failRate: number };
  reasons: PayFailReason[];
  bySlug: PayFailSlug[];
  unpaidOrders: { n: number; people: number; amount: number } | null;
}

export interface WaitRow { group: string; label?: string; slug: string; n: number; people: number; avgWaitSec: number; maxWaitSec: number }
export interface SaveRow { kind: string; slug: string; n: number; people: number }
export interface WaitsResp { waitLeaves: WaitRow[]; saves: SaveRow[] }
