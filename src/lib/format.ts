/**
 * 화면 공통 표기. 서버 시각은 이미 한국 시간 문자열("YYYY-MM-DD HH:mm:ss")로 온다 — 시간대 변환을 하지 않는다.
 */

export const num = (v: unknown): number => {
  const n = typeof v === "number" ? v : Number(v ?? 0);
  return Number.isFinite(n) ? n : 0;
};

/** 12,345 */
export const fmtNum = (v: unknown) => num(v).toLocaleString("ko-KR");
/** 12,345원 */
export const fmtWon = (v: unknown) => `${fmtNum(v)}원`;
/** 12,345코인 */
export const fmtCoin = (v: unknown) => `${fmtNum(v)}코인`;
/** 부호 붙인 코인 (+1,000 / -500) */
export const fmtSigned = (v: unknown) => {
  const n = num(v);
  return `${n > 0 ? "+" : ""}${n.toLocaleString("ko-KR")}`;
};

/** "2026-09-29 13:05:22" → "2026-09-29 13:05" */
export const fmtDateTime = (s?: string | null) => (s ? s.slice(0, 16) : "-");
/** "2026-09-29 13:05:22" → "2026-09-29" */
export const fmtDate = (s?: string | null) => (s ? s.slice(0, 10) : "-");
/** "2026-09-29" → "9/29" */
export const fmtMd = (d: string) => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;

/** 초 → "1시간 3분" / "12분 5초" */
export const fmtDuration = (sec: unknown) => {
  const s = Math.max(0, Math.round(num(sec)));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  if (h > 0) return `${h}시간 ${m}분`;
  if (m > 0) return r ? `${m}분 ${r}초` : `${m}분`;
  return `${r}초`;
};

/** 01012345678 → 010-1234-5678 */
export const fmtPhone = (p?: string | null) => {
  if (!p) return "-";
  const d = p.replace(/\D/g, "");
  if (d.startsWith("0") && d.length === 11) return `${d.slice(0, 3)}-${d.slice(3, 7)}-${d.slice(7)}`;
  if (d.startsWith("0") && d.length === 10) return `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}`;
  // 해외 번호(카카오가 국가번호째 준다 — 81 일본 등)는 + 를 붙여 한국 번호와 헷갈리지 않게
  if (!d.startsWith("0") && d.length >= 10) return `+${d}`;
  return p;
};

/** "2026-10-13 10:06:00" → "방금" · "3시간 전" · "2일 전" · "10/13" */
export const fmtAgo = (s?: string | null) => {
  if (!s) return "-";
  const t = new Date(s.replace(" ", "T") + "+09:00").getTime();
  if (Number.isNaN(t)) return s.slice(0, 10);
  const m = Math.floor((Date.now() - t) / 60000);
  if (m < 1) return "방금";
  if (m < 60) return `${m}분 전`;
  if (m < 60 * 24) return `${Math.floor(m / 60)}시간 전`;
  if (m < 60 * 24 * 30) return `${Math.floor(m / 1440)}일 전`;
  return fmtMd(s.slice(0, 10));
};

/** 한국 날짜 오늘 YYYY-MM-DD */
export const todayKST = () => new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
/** YYYY-MM-DD 에 n일 더하기 */
export const addDays = (d: string, n: number) => {
  const t = new Date(`${d}T00:00:00Z`);
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
};

export const truthy = (v: unknown) => v === true || v === 1 || v === "1" || v === "true";

/** 중복 처리 방지용 요청 번호 */
export const newRequestId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

/** 비율 → "12.3%" (분모 0 이면 "-") */
export const pct = (n: unknown, d: unknown, digits = 1) => {
  const a = num(n);
  const b = num(d);
  if (b <= 0) return "-";
  const v = (a / b) * 100;
  return `${v >= 100 || v === 0 ? Math.round(v) : v.toFixed(digits)}%`;
};
/** 0~1 또는 0~100 로 온 비율을 "12.3%" 로 */
export const fmtRate = (r: unknown) => {
  const v = num(r);
  const p = v <= 1 ? v * 100 : v;
  return `${p >= 100 || p === 0 ? Math.round(p) : p.toFixed(1)}%`;
};

/** 쿼리 문자열 - 빈 값은 뺀다 */
export const qs = (q: Record<string, unknown>) => {
  const usp = new URLSearchParams();
  Object.entries(q).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== "" && v !== false) usp.append(k, String(v === true ? 1 : v));
  });
  const s = usp.toString();
  return s ? `?${s}` : "";
};

/** 관리자 권한 - 최고관리자만 되는 일 */
export const isSuperAdmin = () => {
  try { return (localStorage.getItem("admin-role") ?? "").includes("SUPER"); } catch { return false; }
};

/** 이름 가운데 가리기(목록 표시용) - 서버가 이미 가려 주면 그대로 */
export const maskName = (s?: string | null) => {
  if (!s) return "-";
  if (s.includes("*")) return s;
  if (s.length <= 1) return s;
  if (s.length === 2) return `${s[0]}*`;
  return `${s[0]}${"*".repeat(s.length - 2)}${s[s.length - 1]}`;
};
