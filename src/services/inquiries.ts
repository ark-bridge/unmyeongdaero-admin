import { adminFetch } from "@/utils/api";

/** 9-1절 1:1 문의 (saju-admin-api AdminInquiryController, 표 V025 inquiries) */
export type InquiryStatus = "WAITING" | "ANSWERED" | "CLOSED";
export const INQUIRY_CATEGORIES = ["결제", "환불", "풀이 오류", "계정", "기타"] as const;

export const INQUIRY_STATUS: Record<string, { label: string; tone: "success" | "warning" | "danger" | "neutral" | "info" }> = {
  WAITING: { label: "답변 대기", tone: "warning" },
  ANSWERED: { label: "답변 완료", tone: "success" },
  CLOSED: { label: "닫음", tone: "neutral" },
};

export interface InquiryRow {
  id: number;
  publicId?: string;
  userIdx?: number;
  userName?: string;
  category?: string;
  title?: string;
  status?: InquiryStatus | string;
  relatedOrderNo?: string | null;
  answeredAt?: string | null;
  regDate?: string;
}

export interface InquiryFull extends InquiryRow {
  body?: string;
  answer?: string | null;
  relatedItemId?: string | null;
  relatedTitle?: string | null;
  attachmentUrl?: string | null;
  answeredBy?: number | null;
  answeredByName?: string | null;
  updtDate?: string;
}

export interface InquiryDetail {
  inquiry: InquiryFull;
  user?: { userIdx?: number; userName?: string; status?: string; regDate?: string } | null;
  others?: InquiryRow[];
}

export interface InquirySummary { total?: number; waiting?: number; answered?: number; closed?: number }

export const ANSWER_MAX = 4000;

export const inquiryApi = {
  detail: (id: number) => adminFetch<InquiryDetail>(`/inquiries/${id}`),
  answer: (id: number, answer: string) => adminFetch<InquiryFull>(`/inquiries/${id}/answer`, { method: "PUT", body: { answer } }),
  close: (id: number, reason?: string) => adminFetch<InquiryFull>(`/inquiries/${id}/close`, { method: "POST", body: reason ? { reason } : {} }),
};
