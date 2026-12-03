export interface ShareRow {
  shareId: string; slug?: string; productName?: string;
  sharer?: { userIdx: number; name?: string } | null;
  opens: number; uniqueOpeners: number; signups: number; payers: number; revenue: number; createdAt?: string;
}
export interface SharerRow { userIdx: number; name?: string; shares: number; opens: number; signups: number; payers: number; revenue: number }
export interface ShareDetail {
  share?: ShareRow & Record<string, unknown>;
  shareId?: string; slug?: string; sharer?: { userIdx: number; name?: string } | null; createdAt?: string;
  opens?: { anonId?: string; userIdx?: number | null; userName?: string; openedAt?: string; at?: string; referrer?: string; isSelf?: boolean | number }[];
  signups?: { userIdx: number; name?: string; regDate?: string; createdAt?: string; at?: string; anonId?: string }[];
  orders?: { orderNo: string; userIdx?: number; userName?: string; amount?: number; payAmount?: number; paidAt?: string; slug?: string }[];
}
