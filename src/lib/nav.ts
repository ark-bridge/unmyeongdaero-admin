import { adminUrl } from "@/utils/api";

/** 화면을 떠나기 전 확인 — true 를 돌려주면 이동을 막는다(화면이 직접 확인 창을 띄우고, 확인하면 force 로 다시 이동) */
type NavGuard = (to: string) => boolean;
let navGuard: NavGuard | null = null;
// navigate() 가 직접 쏜 popstate 인지(이미 확인을 거쳤으니 다시 묻지 않는다)
let selfPop = false;

/** 떠나기 확인을 건다 — 돌려받은 함수로 푼다 */
export function setNavGuard(g: NavGuard): () => void {
  navGuard = g;
  return () => { if (navGuard === g) navGuard = null; };
}

/** 브라우저 뒤로/앞으로(popstate)를 막을지 — App 이 묻는다 */
export function popBlocked(to: string): boolean {
  if (selfPop || !navGuard) return false;
  return navGuard(to);
}

/** 클라이언트 사이드 라우팅 헬퍼 (라우터 라이브러리 없음, window.history 기반) */
export function navigate(path: string, opts?: { force?: boolean; replace?: boolean; state?: unknown }) {
  if (!opts?.force && navGuard && navGuard(path)) return;
  if (opts?.replace) window.history.replaceState(opts.state ?? {}, "", path);
  else window.history.pushState(opts?.state ?? {}, "", path);
  selfPop = true;
  try {
    window.dispatchEvent(new PopStateEvent("popstate"));
  } finally {
    selfPop = false;
  }
}

/** 로그인 여부 (쿠키는 httpOnly 라 못 읽음 → 로그인 성공 시 세운 플래그로 판단)
 *  localStorage 사용 → 탭을 닫았다 열어도 세션 유지(쿠키가 살아있는 한). */
export function isAuthed(): boolean {
  return localStorage.getItem("admin-authed") === "1";
}

export function setAuthed(name?: string, role?: string) {
  localStorage.setItem("admin-authed", "1");
  if (name) localStorage.setItem("admin-name", name);
  if (role) localStorage.setItem("admin-role", role);
}

function clearSession() {
  localStorage.removeItem("admin-authed");
  localStorage.removeItem("admin-name");
  localStorage.removeItem("admin-role");
}

export async function logout() {
  try {
    await fetch(adminUrl("/auth/logout"), { method: "POST", credentials: "include" });
  } catch {
    /* 쿠키 삭제 실패해도 세션은 정리 */
  }
  clearSession();
  navigate("/app/login", { force: true });
}
