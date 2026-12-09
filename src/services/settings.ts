import { adminFetch } from "@/utils/api";

/** 10절 운영 설정, 관리자 계정, 활동 기록 */
export interface ConfigItem { key: string; value: string; valueType?: string; description?: string; category?: string; updtDate?: string; updatedBy?: string }

/** 배열 [{key,value}] 또는 맵 {key: value} 둘 다 받는다 */
export function toConfigList(d: unknown): ConfigItem[] {
  if (Array.isArray(d)) return (d as Record<string, unknown>[]).map((r) => ({
    key: String(r.key ?? r.configKey ?? ""), value: r.value == null ? "" : String(r.value ?? r.configValue),
    description: (r.description ?? r.desc) as string | undefined, updtDate: (r.updtDate ?? r.updatedAt) as string | undefined,
    valueType: r.valueType as string | undefined, category: r.category as string | undefined,
    updatedBy: (r.updtBy ?? r.updatedBy) as string | undefined,
  }));
  if (d && typeof d === "object") {
    const o = d as Record<string, unknown>;
    if (Array.isArray(o.items)) return toConfigList(o.items);
    return Object.entries(o).map(([key, value]) => ({ key, value: typeof value === "object" ? JSON.stringify(value) : String(value ?? "") }));
  }
  return [];
}

export interface AdminUser { adminIdx: number; loginId: string; name?: string; role?: string; status?: string; lastLoginAt?: string; regDate?: string }

export interface AuditRow {
  auditIdx?: number; id?: number; adminIdx?: number; adminName?: string; adminLoginId?: string; loginId?: string; action: string;
  targetType?: string; targetId?: string | number; ip?: string; detail?: string | Record<string, unknown> | null; memo?: string; regDate?: string; at?: string;
}

export const settingsApi = {
  setConfig: (key: string, value: string) => adminFetch(`/config/${encodeURIComponent(key)}`, { method: "PUT", body: { value } }),
  /** 비밀번호를 비우면 서버가 tempPassword 를 한 번 돌려준다 */
  createAdmin: (b: { loginId: string; name: string; role: string; password?: string }) => adminFetch<unknown>("/admins", { method: "POST", body: b }),
  updateAdmin: (idx: number, b: { name: string; role: string; status: string }) => adminFetch(`/admins/${idx}`, { method: "PUT", body: b }),
  resetPassword: (idx: number) => adminFetch<unknown>(`/admins/${idx}/reset-password`, { method: "POST" }),
};

export const ROLE_LABEL: Record<string, string> = { ROLE_SUPER_ADMIN: "최고관리자", ROLE_ADMIN: "관리자" };
export const ADMIN_STATUS: Record<string, { label: string; tone: "success" | "danger" | "neutral" }> = {
  ACTIVE: { label: "사용 중", tone: "success" }, LOCKED: { label: "잠김", tone: "danger" }, DISABLED: { label: "끔", tone: "neutral" }, DELETED: { label: "지움(로그인 못 함)", tone: "neutral" }, INACTIVE: { label: "끔", tone: "neutral" },
};
