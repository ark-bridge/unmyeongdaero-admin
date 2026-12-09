export interface ShareRow {
  shareId: string; slug?: string; productName?: string;
  sharer?: { userIdx: number; name?: string } | null;
  opens: number; uniqueOpeners: number; signups: number; payers: number; revenue: number; createdAt?: string;
  kind?: string | null; button?: string | null; target?: string | null; selfOpens?: number; orders?: number;
}
/** 공유 종류, 누른 단추를 쉬운 말로 */
export const SHARE_KIND: Record<string, string> = { room: "방 소개", result: "결과", pick: "뽑은 것", card: "카드", "room-item": "방 항목", invite: "초대" };
export const SHARE_BUTTON: Record<string, string> = {
  compat_send: "궁합 보내기", gift_send: "선물 보내기", today_share: "오늘 운세 공유", lotto_share_more: "로또 더 받기 공유", free_result_share: "무료 결과 공유",
};
export interface SharerRow { userIdx: number; name?: string; shares: number; opens: number; signups: number; payers: number; revenue: number }
export interface ShareDetail {
  share?: ShareRow & Record<string, unknown>;
  shareId?: string; slug?: string; sharer?: { userIdx: number; name?: string } | null; createdAt?: string;
  opens?: { anonId?: string; userIdx?: number | null; userName?: string; openedAt?: string; at?: string; referrer?: string; isSelf?: boolean | number }[];
  signups?: { userIdx: number; name?: string; regDate?: string; createdAt?: string; at?: string; anonId?: string }[];
  orders?: { orderNo: string; userIdx?: number; userName?: string; amount?: number; payAmount?: number; paidAt?: string; slug?: string }[];
}
