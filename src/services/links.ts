import { adminFetch, adminUpload, adminUrl } from "@/utils/api";

export const SITE = "https://www.unmyeongdaero.co.kr";
export const goUrl = (code: string) => `${SITE}/go/${code}`;

export interface CampaignLink {
  code: string; name: string; channel?: string; url?: string; targetPath: string;
  utmSource?: string; utmMedium?: string; utmCampaign?: string; utmContent?: string; memo?: string;
  status: "ACTIVE" | "PAUSED" | string;
  clicks: number; visitors: number; signups: number; returners?: number; payers: number; orders: number; revenue: number;
  regDate?: string; createdBy?: string;
  /** 광고 소재, 노출 화면 캡처 파일 이름(서버 디스크) - 주소는 mediaUrl */
  creativeFile?: string | null; shotFile?: string | null;
}

export type MediaKind = "creative" | "shot";
/** 파일 이름을 꼬리에 붙여 바꾸면 새로 받게 */
export const mediaUrl = (code: string, kind: MediaKind, file?: string | null) =>
  file ? `${adminUrl(`/links/${encodeURIComponent(code)}/media/${kind}`)}?v=${encodeURIComponent(file)}` : null;
export const isVideo = (file?: string | null) => !!file && /\.mp4$/i.test(file);

export interface LinkForm {
  name: string; channel: string; targetPath: string;
  utmSource: string; utmMedium: string; utmCampaign: string; utmContent: string; memo: string; code?: string;
}

export interface LinkStats {
  daily: { date: string; clicks: number; visitors: number; signups: number; payers: number; revenue: number }[];
  funnel: { key: string; label: string; count: number }[];
  orders: { orderNo: string; userIdx?: number; userName?: string; amount: number; status?: string; method?: string; paidAt?: string; slug?: string }[];
  link?: CampaignLink;
  summary?: Partial<Pick<CampaignLink, "clicks" | "visitors" | "signups" | "returners" | "payers" | "orders" | "revenue">>;
  from?: string; to?: string;
}

/** 뿌릴 곳 - 고르면 utm 을 미리 채운다(고칠 수 있음) */
export const CHANNELS: { value: string; label: string; source: string; medium: string }[] = [
  { value: "instagram", label: "인스타그램", source: "instagram", medium: "social" },
  { value: "youtube", label: "유튜브", source: "youtube", medium: "video" },
  { value: "tiktok", label: "틱톡", source: "tiktok", medium: "video" },
  { value: "threads", label: "스레드", source: "threads", medium: "social" },
  { value: "blog", label: "블로그", source: "naver_blog", medium: "blog" },
  { value: "kakao", label: "카카오톡", source: "kakao", medium: "message" },
  { value: "sms", label: "문자", source: "sms", medium: "message" },
  { value: "ad", label: "광고", source: "ad", medium: "cpc" },
  { value: "influencer", label: "인플루언서", source: "influencer", medium: "social" },
  { value: "etc", label: "기타", source: "etc", medium: "etc" },
];
export const channelLabel = (v?: string) => CHANNELS.find((c) => c.value === v)?.label ?? v ?? "-";

/** 실제로 도착하는 주소 미리보기(서버가 302 로 보낼 곳) */
export function landingPreview(f: { targetPath?: string; utmSource?: string; utmMedium?: string; utmCampaign?: string; utmContent?: string }, code: string) {
  const path = f.targetPath?.startsWith("/") ? f.targetPath : `/${f.targetPath ?? ""}`;
  const usp = new URLSearchParams();
  if (f.utmSource) usp.set("utm_source", f.utmSource);
  if (f.utmMedium) usp.set("utm_medium", f.utmMedium);
  if (f.utmCampaign) usp.set("utm_campaign", f.utmCampaign);
  if (f.utmContent) usp.set("utm_content", f.utmContent);
  usp.set("lk", code || "{code}");
  return `${SITE}${path}${path.includes("?") ? "&" : "?"}${usp.toString().replace("%7Bcode%7D", "{code}")}`;
}

export const linksApi = {
  create: (f: LinkForm) => adminFetch<CampaignLink>("/links", { method: "POST", body: { ...f, code: f.code?.trim() || undefined } }),
  update: (code: string, f: Partial<LinkForm>) => adminFetch<CampaignLink>(`/links/${encodeURIComponent(code)}`, { method: "PUT", body: f }),
  pause: (code: string) => adminFetch(`/links/${encodeURIComponent(code)}/pause`, { method: "POST" }),
  resume: (code: string) => adminFetch(`/links/${encodeURIComponent(code)}/resume`, { method: "POST" }),
  uploadMedia: (code: string, kind: MediaKind, file: File) => {
    const f = new FormData();
    f.append("file", file);
    return adminUpload<CampaignLink>(`/links/${encodeURIComponent(code)}/media/${kind}`, f);
  },
};
