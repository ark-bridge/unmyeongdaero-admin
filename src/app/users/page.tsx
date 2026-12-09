import { useEffect, useState } from "react";
import AdminLayout from "@/components/admin/AdminLayout";
import { DataTable, FilterChips, PageHeader, SearchInput, StatusBadge, useDebounced, type Column } from "@/components/admin/kit";
import { PeriodBar } from "@/components/admin/track-kit";
import { Input } from "@/components/ui/input";
import { useAdminList } from "@/hooks/use-admin-list";
import { DRAWER_CHANGED, openDrawer } from "@/lib/drawer-store";
import { fmtAgo, fmtDateTime, fmtNum, fmtWon, maskName } from "@/lib/format";
import { usePeriod } from "@/lib/period";
import { SOCIAL, USER_STATUS } from "@/services/common";
import { groupName } from "@/services/track";
import { anyLabel } from "@/lib/labels";
import type { UserRow } from "@/services/users";

type Status = "" | "ACTIVE" | "SUSPENDED" | "WITHDRAWN";

/** 회원(6절) - 가입 기간(공통 기간), 상태, 처음 들어온 길로 찾기. 줄을 누르면 회원 서랍 */
export default function UsersPage() {
  const [p] = usePeriod();
  const [allTime, setAllTime] = useState(false);
  const [status, setStatus] = useState<Status>("");
  const [q, setQ] = useState("");
  const [source, setSource] = useState("");
  const dq = useDebounced(q.trim(), 300);
  const ds = useDebounced(source.trim(), 400);
  const from = allTime ? "" : p.from;
  const to = allTime ? "" : p.to;
  const list = useAdminList<UserRow>("/users", { q: dq, status, source: ds, from, to, size: 30 }, [dq, status, ds, from, to]);
  useEffect(() => {
    const on = () => list.reload();
    window.addEventListener(DRAWER_CHANGED, on);
    return () => window.removeEventListener(DRAWER_CHANGED, on);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const cols: Column<UserRow>[] = [
    { key: "idx", header: "번호", width: 70, cell: (r) => <span className="tnum text-muted-foreground">{r.userIdx}</span> },
    { key: "name", header: "이름", cell: (r) => <span className="font-medium">{maskName(r.name ?? r.nickname)}</span> },
    { key: "social", header: "가입 방법", cell: (r) => SOCIAL[String(r.socialType)] ?? r.socialType ?? "-" },
    { key: "status", header: "상태", cell: (r) => { const s = USER_STATUS[String(r.status)]; return s ? <StatusBadge tone={s.tone}>{s.label}</StatusBadge> : r.status ?? "-"; } },
    { key: "source", header: "처음 들어온 길", cell: (r) => <span className="text-[12.5px]">{groupName(r.firstSource)}{r.firstCampaign ? <span className="text-muted-foreground">, {anyLabel(r.firstCampaign)}</span> : null}</span> },
    { key: "orders", header: "결제", align: "right", cell: (r) => <span className="tnum">{fmtNum(r.orders)}건</span> },
    { key: "paid", header: "결제 금액", align: "right", cell: (r) => <span className="tnum font-semibold">{fmtWon(r.paid)}</span> },
    { key: "reg", header: "가입한 때", hideBelow: "md", cell: (r) => <span className="text-muted-foreground">{fmtDateTime(r.regDate)}</span> },
    { key: "login", header: "마지막 로그인", hideBelow: "lg", cell: (r) => <span className="text-muted-foreground">{fmtAgo(r.lastLoginAt)}</span> },
  ];

  return (
    <AdminLayout activeTab="users">
      <PageHeader
        title="회원"
        count={list.error ? null : list.total}
        description={allTime ? "모든 회원" : "고른 기간에 가입한 회원이에요."}
        actions={<PeriodBar onReload={list.reload} loading={list.loading} extra={
          <label className="flex h-9 cursor-pointer items-center gap-1.5 rounded-md border bg-card px-3 text-[12.5px] text-muted-foreground">
            <input type="checkbox" checked={allTime} onChange={(e) => setAllTime(e.target.checked)} className="accent-[var(--primary)]" />
            기간 상관없이
          </label>
        } />}
      />
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <FilterChips value={status} onChange={setStatus} options={[{ value: "", label: "전체" }, { value: "ACTIVE", label: "정상" }, { value: "SUSPENDED", label: "정지" }, { value: "WITHDRAWN", label: "탈퇴" }]} />
        <div className="flex gap-2">
          <Input value={source} onChange={(e) => setSource(e.target.value)} placeholder="유입처 (예: instagram)" className="h-9 w-44 bg-card" />
          <SearchInput value={q} onChange={setQ} placeholder="번호, 이름, 전화, 이메일" className="w-64" />
        </div>
      </div>
      <DataTable columns={cols} rows={list.items} rowKey={(r) => r.userIdx} loading={list.loading} error={list.error}
        empty="조건에 맞는 회원이 없어요." onRowClick={(r) => openDrawer("user", r.userIdx, { fresh: true })}
        page={list.page} totalPages={list.totalPages} total={list.total} onPage={list.setPage} />
    </AdminLayout>
  );
}
