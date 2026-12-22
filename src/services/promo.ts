import { adminFetch } from "@/utils/api";

/** 화면 숫자, 후기(12/22). 손님 화면은 saju-api GET /promo/config 로 읽는다 */
export interface PromoProductRow {
  slug: string; hidden?: boolean; updtDate?: string;
  listPrice?: number; views?: number; rating?: number; reviewCount?: number; badge?: string; rank?: number; visitors?: number; visitorsPerDay?: number; salePrice?: number;
}
export interface PromoGlobal { totalUsers?: number; totalUsersPerDay?: number; growthBaseDate?: string }
export interface PromoCounter { key: string; baseCount: number; fakeAdded: number; realAdded: number; shown: number; dayMin: number; dayMax: number; todayTarget: number; todayAdded: number; enabled: boolean | number; updtDate?: string }
export interface PromoReview { id: number; slug: string; name: string; rating: number; body: string; minutesAgo: number; hidden: boolean | number; sort: number; updtDate?: string }
export interface PromoFeed { id: number; name: string; wish: string; minutesAgo: number; hidden: boolean | number; sort: number; updtDate?: string }

export const WISH_LABEL: Record<string, string> = { health: "건강", wealth: "재물", love: "연애", family: "가족", pass: "합격", peace: "평안", work: "일" };

export const promoApi = {
  putProduct: (slug: string, b: Record<string, unknown>) => adminFetch(`/promo/products/${encodeURIComponent(slug)}`, { method: "PUT", body: b }),
  putGlobal: (b: Record<string, unknown>) => adminFetch("/promo/global", { method: "PUT", body: b }),
  putCounter: (key: string, b: Record<string, unknown>) => adminFetch(`/promo/counters/${encodeURIComponent(key)}`, { method: "PUT", body: b }),
  addReview: (b: Record<string, unknown>) => adminFetch("/promo/reviews", { method: "POST", body: b }),
  putReview: (id: number, b: Record<string, unknown>) => adminFetch(`/promo/reviews/${id}`, { method: "PUT", body: b }),
  addFeed: (b: Record<string, unknown>) => adminFetch("/promo/talisman-feed", { method: "POST", body: b }),
  putFeed: (id: number, b: Record<string, unknown>) => adminFetch(`/promo/talisman-feed/${id}`, { method: "PUT", body: b }),
};

/** "3분 전", "2시간 전", "어제", "N일 전" - 손님 화면과 같은 말 */
export function agoText(min: number): string {
  if (min < 60) return `${min}분 전`;
  if (min < 60 * 24) return `${Math.floor(min / 60)}시간 전`;
  if (min < 60 * 48) return "어제";
  return `${Math.floor(min / 1440)}일 전`;
}
