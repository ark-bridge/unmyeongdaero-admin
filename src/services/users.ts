import { adminFetch } from "@/utils/api";
import type { Attribution } from "./common";

export interface UserRow {
  userIdx: number; name?: string; realName?: string; nickname?: string; socialType?: string; status?: string; isTest?: boolean | number; phone?: string;
  email?: string; gender?: string; birthYear?: string | number; birthday?: string; ageRange?: string; marketingAgreed?: boolean | number; channelAdded?: boolean | number; sajuBirth?: string;
  firstSource?: string; firstCampaign?: string; firstReferrer?: string; firstLink?: string; orders: number; paid: number; regDate?: string; lastLoginAt?: string;
}

type Profile = Record<string, unknown> & {
  userIdx: number; name?: string; realName?: string; nickname?: string; email?: string; phone?: string; phoneNumber?: string;
  socialType?: string; status?: string; regDate?: string; lastLoginAt?: string; birth?: string; gender?: string;
};

/** GET /users/{idx} - 서버가 묶어서 준다. 이름이 조금 달라도 읽히게 넉넉히 받는다 */
export interface UserDetail {
  user?: Profile;
  profile?: Profile;
  consents?: { consent?: string; type?: string; consentType?: string; agreed?: boolean | number; source?: string; termsVersion?: string; version?: string; at?: string; regDate?: string }[];
  attribution?: { first?: Attribution | null; last?: Attribution | null };
  sajuProfiles?: { name?: string; relation?: string; birth?: string; birthDate?: string; birthTime?: string; gender?: string; calendar?: string; isMine?: boolean | number }[];
  orders?: { orderNo: string; payAmount?: number; amount?: number; status?: string; paidAt?: string; regDate?: string; items?: string[]; slugs?: string; slug?: string }[];
  readings?: { id?: number | string; readingId?: number | string; slug?: string; status?: string; chapterDone?: number; chapterTotal?: number; queuedAt?: string; finishedAt?: string; createdAt?: string; regDate?: string }[];
  reviews?: { id?: number; publicId?: string; slug?: string; rating?: number; body?: string; content?: string; hidden?: boolean | number; status?: string; regDate?: string }[];
  logins?: { at?: string; loginAt?: string; ip?: string; device?: string; ua?: string; userAgent?: string; type?: string; socialType?: string; success?: boolean | number; failCode?: string }[];
  shares?: { shareId: string; slug?: string; kind?: string; opens?: number; openCount?: number; signups?: number; revenue?: number; createdAt?: string }[];
  coupons?: { publicId?: string; couponIdx?: number; couponKey?: string; title?: string; status?: string; issueReason?: string; expiresAt?: string; usedAt?: string; regDate?: string }[];
  adminLogs?: { action?: string; detail?: unknown; at?: string; adminIdx?: number; adminLoginId?: string; adminName?: string }[];
  inquiries?: { id: number; category?: string; title?: string; status?: string; relatedOrderNo?: string | null; answeredAt?: string | null; regDate?: string }[];
  anonIds?: string[];
  [k: string]: unknown;
}

export const usersApi = {
  get: (idx: number) => adminFetch<UserDetail>(`/users/${idx}`),
  block: (idx: number, reason: string) => adminFetch(`/users/${idx}/block`, { method: "POST", body: { reason } }),
  unblock: (idx: number, reason: string) => adminFetch(`/users/${idx}/unblock`, { method: "POST", body: { reason } }),
};
