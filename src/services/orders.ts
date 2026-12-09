import { adminFetch } from "@/utils/api";
import type { Attribution } from "./common";
import type { M2netEvent } from "./m2net";

export interface OrderRow {
  orderNo: string; userIdx?: number; userName?: string; items?: string[]; payAmount: number; listAmount?: number; couponDiscount?: number; bundleDiscount?: number; status: string; method?: string;
  source?: string; campaign?: string; link?: string; shareId?: string; paidAt?: string; refundedAt?: string; regDate?: string;
  /** 결제사(M2NET 등) - 서버가 주면 */
  provider?: string;
  /** 환불이 필요한 이용권이 있는지(풀이 실패 등) - 서버가 주면. true/1 또는 건수 */
  needsRefund?: boolean | number;
  refundAmount?: number;
}

export interface OrderItem {
  itemIdx?: number; publicId?: string; kind?: string; slug?: string; title?: string; sub?: string; name?: string; productName?: string;
  listPrice?: number; paidPrice?: number; price?: number; amount?: number; status?: string; deliveryStatus?: string; inputStatus?: string;
  firstOpenedAt?: string; readCompleteAt?: string; readingId?: number | string; readingStatus?: string; chapterDone?: number; chapterTotal?: number;
  needsRefund?: boolean | number;
}

/** 실제 결제(엠투넷) 정보 - m2net-pay-contract.md: GET /orders/{no} 의 payment */
export interface OrderPayment {
  provider?: string | null;
  pgTid?: string | null;
  method?: string | null;
  refundAmount?: number | null;
  refundedAt?: string | null;
  cancelableUntil?: string | null;
  events?: M2netEvent[] | null;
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
  payment?: OrderPayment | null;
  [k: string]: unknown;
}

/** 환불 요청 - itemIds 없으면 전액 */
export interface RefundBody { reason: string; itemIds?: number[]; amount?: number }
export interface RefundResult { orderNo?: string; status?: string; refundAmount?: number; amount?: number; [k: string]: unknown }

export const ordersApi = {
  get: (orderNo: string) => adminFetch<OrderDetail>(`/orders/${encodeURIComponent(orderNo)}`),
  refund: (orderNo: string, body: RefundBody) =>
    adminFetch<RefundResult | null>(`/orders/${encodeURIComponent(orderNo)}/refund`, { method: "POST", body }),
};
