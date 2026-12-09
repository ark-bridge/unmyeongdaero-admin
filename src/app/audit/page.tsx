import { useState } from "react";
import AdminLayout from "@/components/admin/AdminLayout";
import { DataTable, PageHeader, SearchInput, StatusBadge, selectCls, useDebounced, type Column } from "@/components/admin/kit";
import { PeriodBar } from "@/components/admin/track-kit";
import { LinkText } from "@/components/admin/drawer-host";
import { useAdminList } from "@/hooks/use-admin-list";
import { openDrawer } from "@/lib/drawer-store";
import { ACTION_LABEL, TYPE_LABEL, actionTone, auditDetailText as detailText, auditDrawer as drawerKind } from "@/lib/audit-labels";
import { fmtDateTime } from "@/lib/format";
import { usePeriod } from "@/lib/period";
import type { AuditRow } from "@/services/settings";

/** 10절 관리자 활동 기록 - 누가 언제 무엇을 했는지 */
export default function AuditPage() {
  const [p] = usePeriod();
  const [action, setAction] = useState("");
  const [adminIdx, setAdminIdx] = useState("");
  const [targetType, setTargetType] = useState("");
  const [targetId, setTargetId] = useState("");
  const dtid = useDebounced(targetId.trim());
  const da = useDebounced(action.trim());
  const dadmin = useDebounced(adminIdx.trim());
  const list = useAdminList<AuditRow>("/audit", { action: da, adminIdx: /^\d+$/.test(dadmin) ? dadmin : "", targetType, targetId: dtid, from: p.from, to: p.to, size: 30 }, [da, dadmin, targetType, dtid, p.from, p.to]);

  const columns: Column<AuditRow>[] = [
    { key: "at", header: "때", width: 150, cell: (r) => <span className="tnum">{fmtDateTime(r.regDate ?? r.at)}</span> },
    { key: "admin", header: "관리자", cell: (r) => <div><div>{r.adminIdx ? <LinkText onClick={() => openDrawer("admin", r.adminIdx!, { fresh: true })}>{r.adminName ?? r.adminLoginId ?? r.loginId ?? `#${r.adminIdx}`}</LinkText> : r.adminName ?? r.adminLoginId ?? r.loginId ?? "-"}</div>{r.adminName && (r.adminLoginId ?? r.loginId) && <div className="text-[11px] text-muted-foreground">{r.adminLoginId ?? r.loginId}</div>}</div> },
    { key: "action", header: "행동", cell: (r) => <StatusBadge tone={actionTone(r.action)}>{ACTION_LABEL[r.action] ?? r.action}</StatusBadge> },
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
        <SearchInput value={targetId} onChange={setTargetId} placeholder="대상 번호 (주문번호, 회원번호)" className="w-60" />
        <select className={selectCls} value={targetType} onChange={(e) => setTargetType(e.target.value)}>
          <option value="">대상 전체</option>
          <option value="USER">회원</option>
          <option value="ORDER">주문</option>
          <option value="LINK">링크</option>
          <option value="SHARE">공유</option>
          <option value="READING">결과지</option>
          <option value="ADMIN">관리자</option>
          <option value="PRODUCT">상품</option>
          <option value="COUPON">쿠폰</option>
          <option value="REVIEW">후기</option>
          <option value="INQUIRY">문의</option>
          <option value="CONFIG">설정</option>
        </select>
      </div>
      <DataTable columns={columns} rows={list.items} rowKey={(r) => String(r.auditIdx ?? r.id ?? `${r.regDate}-${r.action}-${r.targetId}`)} loading={list.loading} error={list.error} empty="이 기간에 기록이 없어요." dense page={list.page} totalPages={list.totalPages} total={list.total} onPage={list.setPage} />
    </AdminLayout>
  );
}
