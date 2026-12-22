import { adminFetch } from "@/utils/api";

/** 화면 숫자, 후기(12/22). 손님 화면은 saju-api GET /promo/config 로 읽는다 */
export interface PromoProductRow {
  slug: string; hidden?: boolean; updtDate?: string;
  listPrice?: number; views?: number;
  /** 실제 보이는 후기(관리자 후기 + 손님 후기) 수, 평균 - 읽기만(12/22) */
  realCount?: number; realRating?: number | null; adminCount?: number; userCount?: number; badge?: string; rank?: number; visitors?: number; visitorsPerDay?: number; salePrice?: number;
}
export interface PromoGlobal { totalUsers?: number; totalUsersPerDay?: number; growthBaseDate?: string }
export interface PromoCounter { key: string; baseCount: number; fakeAdded: number; realAdded: number; shown: number; dayMin: number; dayMax: number; todayTarget: number; todayAdded: number; enabled: boolean | number; updtDate?: string }
export interface PromoReview { id: number; slug: string; name: string; rating: number; body: string; minutesAgo: number; writtenAt?: string | null; hidden: boolean | number; sample?: boolean | number; sort: number; updtDate?: string }
export interface PromoFeed { id: number; name: string; wish: string; minutesAgo: number; writtenAt?: string | null; hidden: boolean | number; sort: number; updtDate?: string }

/** 손님 화면 닉네임 가림(손님 프론트 lib/reviews maskNick 과 같은 규칙): 앞 세 글자(짧으면 두 글자) + ** + 숫자 한 자리 + ** */
export function maskNick(name: string): string {
  const base = name.replace(/\d+$/, "").replace(/\*+/g, "").trim() || name;
  let h = 11;
  for (let i = 0; i < name.length; i++) h = (h * 33 + name.charCodeAt(i)) >>> 0;
  const keep = Array.from(base).slice(0, base.length > 3 ? 3 : 2).join("");
  return `${keep}**${(h % 9) + 1}**`;
}

export type BulkReview = { slug: string; name: string; rating?: number; body: string; writtenAt?: string };

/** 작성일 칸 - 2026-12-20 또는 2026-12-20 14:30 (점, 빗금도 받음) */
const DATE_RE = /^\d{4}[-./]\d{1,2}[-./]\d{1,2}(\s+\d{1,2}:\d{2})?$/;

/**
 * 한꺼번에 넣기 한 줄: 상품|닉네임|별점|글|작성일 (별점은 빼면 5, 작성일은 빼면 자동으로 벌림)
 *  예) reunion|새벽세시|5|헤어진 이유를 정확하게 짚어서 놀랐어요|2026-12-20 14:30
 *      love|봄날|미호가 제 연애 습관을 그대로 말해 줬어요|2026-12-18
 */
export function parseBulk(text: string): { ok: BulkReview[]; bad: { line: number; text: string; why: string }[] } {
  const ok: BulkReview[] = [];
  const bad: { line: number; text: string; why: string }[] = [];
  text.split(/\r?\n/).forEach((raw, i) => {
    const line = raw.trim();
    if (!line) return;
    const parts = line.split("|").map((x) => x.trim());
    if (parts.length < 3) return bad.push({ line: i + 1, text: line, why: "칸이 모자라요(상품|닉네임|글)" });
    const [slug, name, ...rest0] = parts;
    // 맨 끝 칸이 날짜 모양이면 작성일
    let writtenAt: string | undefined;
    const rest = [...rest0];
    if (rest.length >= 2 && DATE_RE.test(rest[rest.length - 1])) writtenAt = rest.pop()!.replace(/[./]/g, "-");
    let rating: number | undefined;
    let body: string;
    if (rest.length >= 2 && /^[1-5]$/.test(rest[0])) {
      rating = Number(rest[0]);
      body = rest.slice(1).join("|").trim();
    } else body = rest.join("|").trim();
    if (!/^[a-z0-9][a-z0-9-]{1,58}$/.test(slug)) return bad.push({ line: i + 1, text: line, why: "상품 코드가 이상해요" });
    if (!name) return bad.push({ line: i + 1, text: line, why: "닉네임이 없어요" });
    if (!body) return bad.push({ line: i + 1, text: line, why: "후기 글이 없어요" });
    if (body.length > 500) return bad.push({ line: i + 1, text: line, why: "글이 500자를 넘어요" });
    ok.push({ slug, name, rating, body, ...(writtenAt ? { writtenAt } : {}) });
  });
  return { ok, bad };
}

export const WISH_LABEL: Record<string, string> = { health: "건강", wealth: "재물", love: "연애", family: "가족", pass: "합격", peace: "평안", work: "일" };

export const promoApi = {
  putProduct: (slug: string, b: Record<string, unknown>) => adminFetch(`/promo/products/${encodeURIComponent(slug)}`, { method: "PUT", body: b }),
  putGlobal: (b: Record<string, unknown>) => adminFetch("/promo/global", { method: "PUT", body: b }),
  putCounter: (key: string, b: Record<string, unknown>) => adminFetch(`/promo/counters/${encodeURIComponent(key)}`, { method: "PUT", body: b }),
  addReview: (b: Record<string, unknown>) => adminFetch("/promo/reviews", { method: "POST", body: b }),
  putReview: (id: number, b: Record<string, unknown>) => adminFetch(`/promo/reviews/${id}`, { method: "PUT", body: b }),
  addReviews: (items: BulkReview[]) => adminFetch<{ count: number }>("/promo/reviews/bulk", { method: "POST", body: { items } }),
  hideSamples: () => adminFetch<{ count: number }>("/promo/reviews/hide-samples", { method: "POST" }),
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
