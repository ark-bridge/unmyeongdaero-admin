/**
 * 운명대로 관리자 API 헬퍼 (saju-backend/saju-admin-api)
 *
 * - 서버: saju-admin-api (로컬 8287), Base Path /client/v1/api/admin
 * - 프론트는 항상 상대경로 "/api/admin/**" 로 호출 → 프록시가 Base Path 로 전달
 *   (dev: vite.config.ts server.proxy, 운영: 호스팅 rewrites)
 * - 인증: httpOnly 쿠키(accessToken/refreshToken) → 모든 요청 credentials:'include' 필수
 * - 응답 봉투: { code, message, data } — 성공은 code === 100
 * - 에러: 400 잘못된요청 / 821 토큰만료 / 856 토큰없음·무효(→재로그인) / 900 서버오류
 */

export const SUCCESS_CODE = 100;
export const ADMIN_BASE = "/api/admin";

/** code !== 100 응답용 에러 — code/data 를 보존해 호출부가 422(필수값 누락) 등을 분기할 수 있게 한다 */
export class AdminApiError extends Error {
  code?: number;
  data?: unknown;
  constructor(message: string, code?: number, data?: unknown) {
    super(message);
    this.name = "AdminApiError";
    this.code = code;
    this.data = data;
  }
}

/** 관리자 API 절대 경로 — adminUrl("/curation/regions") → /api/admin/curation/regions */
export const adminUrl = (path: string): string => {
  const p = path.startsWith("/") ? path : `/${path}`;
  return `${ADMIN_BASE}${p}`;
};

export const getApiOptions = (method: string = "GET", body?: unknown): RequestInit => {
  const options: RequestInit = {
    method,
    cache: "no-cache",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
  };
  if (body !== undefined) {
    options.body = JSON.stringify(body);
  }
  return options;
};

/** multipart 업로드 — Content-Type 을 브라우저가 boundary 와 함께 붙이도록 헤더를 비운다. 봉투 검증은 adminFetch 와 동일 */
export async function adminUpload<T = unknown>(path: string, form: FormData): Promise<T> {
  const res = await fetch(adminUrl(path), { method: "POST", body: form, credentials: "include", cache: "no-cache" });
  const json: { code?: number; message?: string; data?: T } = await res.json().catch(() => ({}));
  if (json.code !== SUCCESS_CODE) throw new AdminApiError(json.message || "업로드에 실패했습니다.", json.code ?? res.status);
  return json.data as T;
}

/**
 * 파일 내려받기(POST + JSON 본문) — 성공하면 브라우저 저장, 실패면 서버 문구로 throw.
 * 서버는 성공 시 text/csv 등 파일을, 실패 시 평소처럼 JSON {code, message} 를 준다.
 * @returns 받은 줄 수(X-Row-Count, 없으면 null)
 */
export async function adminDownload(path: string, body: unknown, fallbackName = "download.csv"): Promise<number | null> {
  let res = await fetch(adminUrl(path), getApiOptions("POST", body));
  if ((res.headers.get("content-type") ?? "").includes("application/json")) {
    const json: { code?: number; message?: string } = await res.json().catch(() => ({}));
    if ((json.code === EXPIRED_CODE || json.code === INVALID_CODE) && (await tryRefresh())) {
      res = await fetch(adminUrl(path), getApiOptions("POST", body));
      if ((res.headers.get("content-type") ?? "").includes("application/json")) {
        const j2: { code?: number; message?: string } = await res.json().catch(() => ({}));
        throw new AdminApiError(j2.message || "파일을 받지 못했어요.", j2.code);
      }
    } else {
      throw new AdminApiError(json.message || "파일을 받지 못했어요.", json.code);
    }
  }
  if (!res.ok) throw new AdminApiError("파일을 받지 못했어요.", res.status);
  const cd = res.headers.get("content-disposition") ?? "";
  const m = /filename\*=UTF-8''([^;]+)/i.exec(cd);
  const name = m ? decodeURIComponent(m[1]) : fallbackName;
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  const rows = res.headers.get("x-row-count");
  return rows == null ? null : Number(rows);
}

/** 토큰 만료(재발급 시도) */
const EXPIRED_CODE = 821;
/** 토큰 없음·무효(재로그인) */
const INVALID_CODE = 856;

/** accessToken 만료 시 refreshToken 으로 조용히 재발급. 성공하면 true. */
let refreshInflight: Promise<boolean> | null = null;
async function tryRefresh(): Promise<boolean> {
  // 동시에 여러 요청이 만료를 맞아도 재발급은 1회만 수행
  if (!refreshInflight) {
    refreshInflight = (async () => {
      try {
        const res = await fetch(adminUrl("/auth/refresh"), getApiOptions("POST"));
        const json: { code?: number } = await res.json().catch(() => ({}));
        return res.ok && json.code === SUCCESS_CODE;
      } catch {
        return false;
      } finally {
        // 다음 만료를 위해 곧바로 비움
        setTimeout(() => (refreshInflight = null), 0);
      }
    })();
  }
  return refreshInflight;
}

/**
 * 관리자 API 호출 공통 래퍼
 * - code !== 100 이면 throw. 만료(821)면 refresh 후 1회 재시도, 그래도 실패하거나
 *   무효(856)면 세션 정리 후 로그인으로.
 * - data 를 반환.
 */
export async function adminFetch<T = unknown>(
  path: string,
  init?: { method?: string; body?: unknown },
  _retried = false,
): Promise<T> {
  const res = await fetch(adminUrl(path), getApiOptions(init?.method ?? "GET", init?.body));
  let json: { code?: number; message?: string; data?: T };
  try {
    json = await res.json();
  } catch {
    if (res.status === 401) {
      // 본문 없는 401도 만료로 보고 1회 재발급 시도
      if (!_retried && (await tryRefresh())) return adminFetch<T>(path, init, true);
      handleAuthExpired();
      throw new Error("로그인이 필요합니다.");
    }
    if (res.status === 404) throw new AdminApiError("아직 서버에 이 기능이 없어요.", 404);
    throw new Error("응답을 해석하지 못했습니다.");
  }
  // 만료(821)/무효(856): refreshToken 이 살아있으면 재발급 후 1회 재시도 → 세션 유지.
  // (백엔드가 만료를 856으로 주는 경우가 있어 856도 우선 refresh 시도. refreshToken 없으면 어차피 실패→로그아웃)
  if ((json.code === EXPIRED_CODE || json.code === INVALID_CODE || res.status === 401) && !_retried) {
    if (await tryRefresh()) return adminFetch<T>(path, init, true);
  }
  if (res.status === 401 || json.code === EXPIRED_CODE || json.code === INVALID_CODE) {
    handleAuthExpired();
    throw new Error(json.message || "로그인이 필요합니다.");
  }
  if (!res.ok || json.code !== SUCCESS_CODE) {
    throw new AdminApiError(
      json.message || `요청 실패 (code: ${json.code ?? res.status})`,
      json.code ?? res.status,
      json.data,
    );
  }
  return json.data as T;
}

function handleAuthExpired() {
  localStorage.removeItem("admin-authed");
  localStorage.removeItem("admin-name");
  localStorage.removeItem("admin-role");
  if (window.location.pathname !== "/app/login") {
    window.history.replaceState({}, "", "/app/login");
    window.dispatchEvent(new PopStateEvent("popstate"));
  }
}

/** 어드민 API 페이지 응답 (curation: { total, page, size, items }) */
export interface AdminPage<T> {
  total: number;
  page: number;
  size: number;
  items: T[];
}
