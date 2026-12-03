import { useState } from "react";
import AdminLayout from "@/components/admin/AdminLayout";
import { DataTable, PageHeader, SearchInput, StatusBadge, selectCls, useDebounced, type Column } from "@/components/admin/kit";
import { PeriodBar } from "@/components/admin/track-kit";
import { LinkText } from "@/components/admin/drawer-host";
import { useAdminList } from "@/hooks/use-admin-list";
import { openDrawer, type DrawerKind } from "@/lib/drawer-store";
import { fmtDateTime } from "@/lib/format";
import { usePeriod } from "@/lib/period";
import type { AuditRow } from "@/services/settings";

/** 행동 이름을 쉬운 말로(모르는 것은 그대로) */
const ACTION_LABEL: Record<string, string> = {
  LOGIN: "로그인", LOGIN_FAIL: "로그인 실패", LOGOUT: "로그아웃",
  USER_BLOCK: "회원 정지", USER_UNBLOCK: "회원 정지 풀기",
  ORDER_REFUND: "환불", REFUND: "환불",
  LINK_CREATE: "링크 만들기", LINK_UPDATE: "링크 고치기", LINK_PAUSE: "링크 멈춤", LINK_RESUME: "링크 다시 켜기",
  READING_RETRY: "결과지 다시 시도",
  PRODUCT_UPDATE: "상품 고치기", COUPON_CREATE: "쿠폰 만들기", COUPON_ISSUE: "쿠폰 주기", COUPON_STATUS: "쿠폰 상태",
  REVIEW_HIDE: "후기 숨기기", REVIEW_SHOW: "후기 보이기",
  CONFIG_UPDATE: "설정 바꾸기", ADMIN_CREATE: "관리자 추가", ADMIN_UPDATE: "관리자 고치기", ADMIN_RESET_PASSWORD: "비밀번호 초기화",
};

const TYPE_LABEL: Record<string, string> = { USER: "회원", ORDER: "주문", LINK: "링크", SHARE: "공유", READING: "결과지", ADMIN: "관리자", COUPON: "쿠폰", PRODUCT: "상품", REVIEW: "후기", CONFIG: "설정" };

/** 대상 종류 → 열 수 있는 서랍(대소문자 무시) */
function drawerKind(t?: string): DrawerKind | null {
  const k = (t ?? "").toLowerCase();
  if (k.startsWith("user") || k === "member") return "user";
  if (k.startsWith("order") || k === "payment") return "order";
  if (k.startsWith("link") || k === "campaign_link") return "link";
  if (k.startsWith("share")) return "share";
  if (k.startsWith("reading")) return "reading";
  return null;
}

const detailText = (d: AuditRow["detail"], memo?: string) => {
  if (d == null || d === "") return memo ?? "";
  return typeof d === "string" ? d : JSON.stringify(d);
};

/** 10절 관리자 활동 기록 - 누가 언제 무엇을 했는지 */
export default function AuditPage() {
  const [p] = usePeriod();
  const [action, setAction] = useState("");
  const [adminIdx, setAdminIdx] = useState("");
  const [targetType, setTargetType] = useState("");
  const da = useDebounced(action.trim());
  const dadmin = useDebounced(adminIdx.trim());
  const list = useAdminList<AuditRow>("/audit", { action: da, adminIdx: /^\d+$/.test(dadmin) ? dadmin : "", targetType, from: p.from, to: p.to, size: 30 }, [da, dadmin, targetType, p.from, p.to]);

  const columns: Column<AuditRow>[] = [
    { key: "at", header: "때", width: 150, cell: (r) => <span className="tnum">{fmtDateTime(r.regDate ?? r.at)}</span> },
    { key: "admin", header: "관리자", cell: (r) => <div><div>{r.adminName ?? r.adminLoginId ?? r.loginId ?? (r.adminIdx ? `#${r.adminIdx}` : "-")}</div>{r.adminName && (r.adminLoginId ?? r.loginId) && <div className="text-[11px] text-muted-foreground">{r.adminLoginId ?? r.loginId}</div>}</div> },
    { key: "action", header: "행동", cell: (r) => <StatusBadge tone={r.action?.includes("FAIL") ? "danger" : r.action === "LOGIN" ? "neutral" : "primary"}>{ACTION_LABEL[r.action] ?? r.action}</StatusBadge> },
    { key: "type", header: "대상 종류", cell: (r) => TYPE_LABEL[String(r.targetType ?? "").toUpperCase()] ?? r.targetType ?? "-" },
    {
      key: "target", header: "대상", cell: (r) => {
        if (r.targetId == null || r.targetId === "") return "-";
        const k = drawerKind(r.targetType);
        return k ? <LinkText onClick={() => openDrawer(k, String(r.targetId), { fresh: true })}>{String(r.targetId)}</LinkText> : String(r.targetId);
      },
    },
    { key: "ip", header: "IP", hideBelow: "md", cell: (r) => <span className="font-mono text-[12px] text-muted-foreground">{r.ip ?? "-"}</span> },
    { key: "detail", header: "내용", cell: (r) => { const t = detailText(r.detail, r.memo); return <span className="line-clamp-2 max-w-[360px] break-all text-[12.5px] text-muted-foreground" title={t}>{t || "-"}</span>; } },
  ];

  return (
    <AdminLayout activeTab="audit">
      <PageHeader title="관리자 활동 기록" count={list.total} description="누가 언제 로그인하고 무엇을 바꿨는지 남아 있어요." actions={<PeriodBar onReload={list.reload} loading={list.loading} />} />
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <SearchInput value={action} onChange={setAction} placeholder="행동 (예: REFUND, LOGIN)" className="w-60" />
        <SearchInput value={adminIdx} onChange={setAdminIdx} placeholder="관리자 번호" className="w-40" />
        <select className={selectCls} value={targetType} onChange={(e) => setTargetType(e.target.value)}>
          <option value="">대상 전체</option>
          <option value="USER">회원</option>
          <option value="ORDER">주문</option>
          <option value="LINK">링크</option>
          <option value="SHARE">공유</option>
          <option value="READING">결과지</option>
          <option value="ADMIN">관리자</option>
        </select>
      </div>
      <DataTable columns={columns} rows={list.items} rowKey={(r) => String(r.auditIdx ?? r.id ?? `${r.regDate}-${r.action}-${r.targetId}`)} loading={list.loading} error={list.error} empty="이 기간에 기록이 없어요." dense page={list.page} totalPages={list.totalPages} total={list.total} onPage={list.setPage} />
    </AdminLayout>
  );
}
