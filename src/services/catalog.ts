import { adminFetch } from "@/utils/api";

/** 9절 상품, 쿠폰, 후기, 무료 방 (12/03 실제 API 기준) */
export interface Product {
  slug: string; name?: string; price: number; sort?: number;
  /** active | testing | hidden */
  status?: string;
  orders30?: number; revenue30?: number; options?: unknown;
  specVersion?: string | number; orderKind?: string; deliveryKind?: string; needsPartner?: boolean | number; updtDate?: string;
}
/** PUT /products/{slug} 는 이 네 가지만 바꾼다(나머지는 응답 ignored[]) */
export interface ProductForm { name: string; price: number; status: string; sort: number }

export interface Coupon {
  id: number; couponKey?: string; title?: string; code?: string | null;
  discountType?: "AMOUNT" | "RATE" | string; discountValue?: number; maxDiscount?: number | null; minPrice?: number | null;
  targetSlugs?: string[] | string | null; validDays?: number | null; validFrom?: string | null; validTo?: string | null;
  issueLimit?: number | null; perUserLimit?: number | null; issuedCount?: number; used?: number; available?: number;
  status?: string; regDate?: string;
}
export interface CouponForm {
  couponKey: string; title: string; discountType: "AMOUNT" | "RATE"; discountValue: number;
  maxDiscount?: number; minPrice?: number; targetSlugs?: string[]; validDays?: number; validFrom?: string; validTo?: string;
  issueLimit?: number; perUserLimit?: number; code?: string;
}

export interface Review {
  id?: number; reviewIdx?: number; slug?: string; productName?: string; userIdx?: number; userName?: string;
  rating?: number; content?: string; body?: string; displayName?: string; orderNo?: string; kind?: string; publicId?: string; status?: string; hidden?: boolean | number; regDate?: string;
}
export const reviewId = (r: Review) => r.id ?? r.reviewIdx ?? 0;

/** play = fortune, tarot, lotto, manse, food */
export interface FreeRoomStat {
  play: string; label?: string;
  visitors?: number; entered?: number; played?: number; results?: number; shares?: number;
  logins?: number; signups?: number; payers?: number; orders?: number; revenue?: number;
}

/** 빈 값은 빼고 보낸다(서버 기본값을 쓰게) */
const clean = <T extends object>(o: T) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== "" && !(Array.isArray(v) && v.length === 0)));

export const catalogApi = {
  updateProduct: (slug: string, f: ProductForm) => adminFetch<{ ignored?: string[] }>(`/products/${encodeURIComponent(slug)}`, { method: "PUT", body: f }),
  createCoupon: (f: CouponForm) => adminFetch<Coupon>("/coupons", { method: "POST", body: clean(f) }),
  issueCoupon: (id: number, userIdx: number, reason?: string) => adminFetch<{ publicId?: string; expiresAt?: string }>(`/coupons/${id}/issue`, { method: "POST", body: clean({ userIdx, reason }) }),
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
