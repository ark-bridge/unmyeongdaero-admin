import { adminFetch } from "@/utils/api";
import type { Attribution } from "./common";

export interface OrderRow {
  orderNo: string; userIdx?: number; userName?: string; items?: string[]; payAmount: number; listAmount?: number; status: string; method?: string;
  source?: string; campaign?: string; link?: string; shareId?: string; paidAt?: string; refundedAt?: string; regDate?: string;
}

export interface OrderItem {
  itemIdx?: number; publicId?: string; kind?: string; slug?: string; title?: string; sub?: string; name?: string; productName?: string;
  listPrice?: number; paidPrice?: number; price?: number; amount?: number; status?: string; deliveryStatus?: string; inputStatus?: string;
  firstOpenedAt?: string; readCompleteAt?: string; readingId?: number | string; readingStatus?: string; chapterDone?: number; chapterTotal?: number;
}

export interface OrderDetail {
  order?: Record<string, unknown> & OrderRow & {
    bundleDiscount?: number; couponDiscount?: number; discountAmount?: number; couponAmount?: number; refundAmount?: number;
    refundReason?: string; canceledAt?: string; clientIp?: string;
  };
  items?: OrderItem[];
  coupon?: { couponKey?: string; title?: string; code?: string; name?: string; discountType?: string; discountValue?: number; discount?: number; amount?: number; status?: string } | null;
  attribution?: { first?: Attribution | null; last?: Attribution | null };
  attrFirst?: Attribution | null;
  attrLast?: Attribution | null;
  readings?: { id?: number | string; slug?: string; status?: string; chapterDone?: number; chapterTotal?: number }[];
  user?: { userIdx: number; name?: string; nickname?: string } | null;
  adminLogs?: { action?: string; detail?: unknown; at?: string; adminLoginId?: string }[];
  [k: string]: unknown;
}

export const ordersApi = {
  get: (orderNo: string) => adminFetch<OrderDetail>(`/orders/${encodeURIComponent(orderNo)}`),
  refund: (orderNo: string, reason: string) => adminFetch(`/orders/${encodeURIComponent(orderNo)}/refund`, { method: "POST", body: { reason } }),
};
