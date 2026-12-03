import { adminFetch } from "@/utils/api";

/** 9절 상품, 쿠폰, 후기, 무료 방 */
export interface Product {
  slug: string; name?: string; title?: string; price: number; listPrice?: number; badge?: string | null; isNew?: boolean | number;
  status?: string; sort?: number; category?: string; updtDate?: string;
}
export interface ProductForm { price: number; listPrice: number; badge: string; isNew: boolean; status: string; sort: number }

export interface Coupon {
  id?: number; couponId?: number; couponIdx?: number; name: string; code?: string | null;
  discountType?: string; discountValue?: number; discount?: number; minAmount?: number;
  startAt?: string; endAt?: string; totalQty?: number | null; issuedQty?: number; usedQty?: number; issued?: number; used?: number;
  status?: string; memo?: string; regDate?: string;
}
export const couponId = (c: Coupon) => c.id ?? c.couponId ?? c.couponIdx ?? 0;
export interface CouponForm {
  name: string; code: string; discountType: "AMOUNT" | "PERCENT"; discountValue: number; minAmount: number;
  startAt: string; endAt: string; totalQty: number | null; memo: string;
}

export interface Review {
  id?: number; reviewIdx?: number; slug?: string; productName?: string; userIdx?: number; userName?: string;
  rating?: number; content?: string; status?: string; hidden?: boolean | number; regDate?: string;
}
export const reviewId = (r: Review) => r.id ?? r.reviewIdx ?? 0;

export interface FreeRoomStat {
  slug?: string; key?: string; room?: string; name?: string; label?: string;
  uses?: number; visitors?: number; users?: number; logins?: number; loginUsers?: number; payers?: number; paid?: number; orders?: number; revenue?: number;
}

export const catalogApi = {
  updateProduct: (slug: string, f: ProductForm) => adminFetch(`/products/${encodeURIComponent(slug)}`, { method: "PUT", body: f }),
  createCoupon: (f: CouponForm) => adminFetch<Coupon>("/coupons", { method: "POST", body: { ...f, code: f.code.trim() || undefined } }),
  issueCoupon: (id: number, userIdx: number) => adminFetch(`/coupons/${id}/issue`, { method: "POST", body: { userIdx } }),
  couponStatus: (id: number, status: string) => adminFetch(`/coupons/${id}/status`, { method: "PUT", body: { status } }),
  hideReview: (id: number) => adminFetch(`/reviews/${id}/hide`, { method: "POST" }),
  showReview: (id: number) => adminFetch(`/reviews/${id}/show`, { method: "POST" }),
};

/** 배열, AdminPage, {items} 어떤 모양이든 목록으로 */
export function asList<T>(d: unknown): T[] {
  if (Array.isArray(d)) return d as T[];
  if (d && typeof d === "object") {
    const o = d as Record<string, unknown>;
    if (Array.isArray(o.items)) return o.items as T[];
    if (Array.isArray(o.content)) return o.content as T[];
    if (Array.isArray(o.rows)) return o.rows as T[];
  }
  return [];
}
