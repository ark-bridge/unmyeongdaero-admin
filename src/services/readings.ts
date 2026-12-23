import { adminFetch } from "@/utils/api";

export interface ReadingRow {
  id: number | string; readingId?: number | string; orderNo?: string; userIdx?: number; userName?: string; slug?: string; productName?: string;
  status: string; createdAt?: string; queuedAt?: string; startedAt?: string; doneAt?: string; finishedAt?: string; elapsedSec?: number; seconds?: number;
  error?: string; errorMessage?: string; lastError?: string; tries?: number; attempts?: number; chapterDone?: number; chapterTotal?: number; model?: string; workerId?: string;
}
/** reading_chapters.content - 풀이 워커가 쓴 장 본문 */
export interface ChapterContent {
  title?: string; headline?: string; closing?: string; uncertain?: string[];
  sections?: { heading?: string; itemKey?: string; action?: string; paragraphs?: ({ text?: string } | string)[] }[];
  tables?: { id?: string; title?: string; note?: string; columns?: string[]; rows?: unknown[][]; items?: { v?: string; id?: string }[] }[];
  meta?: { model?: string; narrator?: string; tier?: string; [k: string]: unknown };
  [k: string]: unknown;
}
export interface ReadingDetail {
  reading?: ReadingRow & Record<string, unknown>;
  chapters?: { no?: number; seq?: number; key?: string; title?: string; status?: string; chars?: number; length?: number; error?: string; doneAt?: string; elapsedSec?: number;
    isFree?: boolean | number; tier?: string | null; content?: ChapterContent | null; attempts?: number; latencyMs?: number; stopReason?: string; validatorErrors?: unknown; generatedAt?: string }[];
  [k: string]: unknown;
}

export const READING_STATUS: Record<string, { label: string; tone: "neutral" | "info" | "success" | "danger" | "warning" }> = {
  QUEUED: { label: "대기", tone: "neutral" }, PENDING: { label: "대기", tone: "neutral" }, WAITING: { label: "대기", tone: "neutral" },
  GENERATING: { label: "만드는 중", tone: "info" }, RUNNING: { label: "만드는 중", tone: "info" }, IN_PROGRESS: { label: "만드는 중", tone: "info" }, PROCESSING: { label: "만드는 중", tone: "info" },
  PARTIAL: { label: "일부만 됨", tone: "warning" }, FALLBACK: { label: "대체 글", tone: "warning" },
  DONE: { label: "완료", tone: "success" }, COMPLETED: { label: "완료", tone: "success" }, READY: { label: "완료", tone: "success" },
  FAILED: { label: "실패", tone: "danger" }, ERROR: { label: "실패", tone: "danger" },
};

export const readingsApi = {
  get: (id: string | number) => adminFetch<ReadingDetail>(`/readings/${encodeURIComponent(String(id))}`),
  retry: (id: string | number) => adminFetch(`/readings/${encodeURIComponent(String(id))}/retry`, { method: "POST" }),
  /** 손님 화면으로 보기 - {result: 손님 GET /results/{id} 모양, item: 손님 이용권 한 줄(입력 포함), viewKey?: 가린 값 여는 30분 열쇠} */
  customerView: (id: string | number) => adminFetch<{ result: unknown; item: unknown; viewKey?: string }>(`/readings/${encodeURIComponent(String(id))}/customer-view`),
};
