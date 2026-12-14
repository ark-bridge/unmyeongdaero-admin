import { adminFetch, adminUpload } from "@/utils/api";

/** 사주 매거진(saju-admin-api AdminMagazineController, 표 V052 magazine_articles). 사이트 /magazine 이 공개 API 로 읽는다(5분 안에 반영) */
export const SITE = "https://www.unmyeongdaero.co.kr";

export type MagStatus = "DRAFT" | "PUBLISHED" | "HIDDEN";
export type MagHub = "love" | "reunion" | "breakup" | "ai" | "basics";

export const MAG_HUBS: { value: MagHub; label: string }[] = [
  { value: "love", label: "연애상담" },
  { value: "reunion", label: "재회상담" },
  { value: "breakup", label: "이별상담" },
  { value: "ai", label: "AI 사주" },
  { value: "basics", label: "사주 상식" },
];
export const hubLabel = (h?: string | null) => MAG_HUBS.find((x) => x.value === h)?.label ?? h ?? "-";

export const MAG_STATUS: Record<string, { label: string; tone: "success" | "warning" | "neutral" }> = {
  PUBLISHED: { label: "발행", tone: "success" },
  DRAFT: { label: "쓰는 중", tone: "warning" },
  HIDDEN: { label: "숨김", tone: "neutral" },
};

export interface MagSub { h3: string; paras: string[] }
export interface MagImage { src: string; alt: string; caption?: string }
export interface MagSection { h2: string; paras?: string[]; points?: string[]; subs?: MagSub[]; tip?: string; image?: MagImage }
export interface MagFaq { q: string; a: string }
export interface MagRef { title: string; url: string }
export interface MagContent { intro?: string[]; sections?: MagSection[]; faq?: MagFaq[]; figures?: (MagImage & { after: number })[]; refs?: MagRef[] }

export interface MagRow {
  id: number;
  slug: string;
  hub: MagHub;
  keyword?: string | null;
  title: string;
  excerpt?: string | null;
  heroImage?: string | null;
  heroAlt?: string | null;
  featured?: number | boolean;
  status: MagStatus;
  publishedOn: string;
  viewCount?: number;
  regDate?: string;
  updtDate?: string;
  stats?: MagStats;
}
export interface MagStats { views: number; visitors: number; search: number; blog: number; moved: number }
export interface MagFull extends MagRow { content: MagContent }

export interface MagInput {
  slug: string;
  hub: MagHub;
  keyword?: string;
  title: string;
  excerpt?: string;
  heroImage?: string;
  heroAlt?: string;
  featured: boolean;
  status: MagStatus;
  publishedOn: string;
  content: MagContent;
}

export const magApi = {
  detail: (id: number) => adminFetch<MagFull>(`/magazine/${id}`),
  create: (b: MagInput) => adminFetch<MagFull>("/magazine", { method: "POST", body: b }),
  update: (id: number, b: MagInput) => adminFetch<MagFull>(`/magazine/${id}`, { method: "PUT", body: b }),
  status: (id: number, status: MagStatus) => adminFetch<MagFull>(`/magazine/${id}/status`, { method: "POST", body: { status } }),
  image: (file: File) => {
    const f = new FormData();
    f.append("file", file);
    return adminUpload<{ url: string }>("/magazine/image", f);
  },
};

/** 사이트 그림 주소(/media/...)면 사이트 주소를 붙여 미리보기 */
export const imgUrl = (src?: string | null) => (!src ? "" : src.startsWith("http") ? src : `${SITE}${src}`);

/** 본문 글자 수(소제목, 목록, 자주 묻는 것 포함) */
export function contentLength(c: MagContent): number {
  const s: string[] = [...(c.intro ?? [])];
  for (const x of c.sections ?? []) {
    s.push(x.h2, ...(x.paras ?? []), ...(x.points ?? []), x.tip ?? "");
    for (const y of x.subs ?? []) s.push(y.h3, ...y.paras);
  }
  for (const f of c.faq ?? []) s.push(f.q, f.a);
  return s.join("").replace(/\s/g, "").length;
}
