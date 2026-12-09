import { adminFetch } from "@/utils/api";
import type { BadgeTone } from "@/components/admin/kit";

/**
 * 엠투넷(M2Net, KCP 결제창) 관리자 API - saju-backend/docs/m2net-pay-contract.md "관리자 API" 절.
 *  GET  /m2net/status                    연결 상태(키는 있음/없음만, 값은 안 옴)
 *  GET  /m2net/events?status&page&size   받은 결제 알림 원문
 *  POST /m2net/events/{id}/reprocess     같은 원문으로 한 번 더 처리
 */

export interface M2netStatus {
  enabled: boolean;
  cpid?: boolean;
  apiKey?: boolean;
  payKey?: boolean;
  baseUrl?: string | null;
  payBaseUrl?: string | null;
  notifyIps?: boolean;
  [k: string]: unknown;
}

/** 알림 한 줄 - 약속에 칸 이름이 없어 아는 이름을 두루 받는다 */
export interface M2netEvent {
  eventIdx?: number;
  id?: number;
  oid?: string | null;
  orderNo?: string | null;
  kind?: string | null;
  reason?: string | null;
  status?: string | null;
  processedStatus?: string | null;
  error?: string | null;
  lastError?: string | null;
  remoteIp?: string | null;
  tid?: string | null;
  amount?: number | null;
  attempts?: number | null;
  membid?: string | null;
  receivedAt?: string | null;
  processedAt?: string | null;
  regDate?: string | null;
  payload?: unknown;
  [k: string]: unknown;
}

export const eventId = (e: M2netEvent) => e.eventIdx ?? e.id ?? null;
export const eventStatus = (e: M2netEvent) => String(e.status ?? e.processedStatus ?? "");
export const eventAt = (e: M2netEvent) => e.receivedAt ?? e.regDate ?? null;
export const eventOrder = (e: M2netEvent) => e.oid ?? e.orderNo ?? null;
export const eventError = (e: M2netEvent) => e.error ?? e.lastError ?? null;

/** 처리 상태 - 서버 값이 정해지면 여기만 맞춘다 */
export const EVENT_STATUS: Record<string, { label: string; tone: BadgeTone }> = {
  RECEIVED: { label: "처리 전", tone: "neutral" },
  PENDING: { label: "처리 전", tone: "neutral" },
  OK: { label: "반영됨", tone: "success" },
  DONE: { label: "반영됨", tone: "success" },
  PROCESSED: { label: "반영됨", tone: "success" },
  DUP: { label: "이미 반영", tone: "info" },
  DUPLICATE: { label: "이미 반영", tone: "info" },
  IGNORED: { label: "무시", tone: "neutral" },
  ERROR: { label: "실패", tone: "danger" },
  FAILED: { label: "실패", tone: "danger" },
};

/** 원문 보기 - 문자열 JSON 이면 풀어서 들여쓰기 */
export const prettyJson = (v: unknown): string => {
  if (v == null) return "(원문 없음)";
  if (typeof v === "string") {
    try { return JSON.stringify(JSON.parse(v), null, 2); } catch { return v; }
  }
  try { return JSON.stringify(v, null, 2); } catch { return String(v); }
};

export const m2netApi = {
  status: () => adminFetch<M2netStatus>("/m2net/status"),
  reprocess: (id: number) => adminFetch<M2netEvent | null>(`/m2net/events/${id}/reprocess`, { method: "POST" }),
};
