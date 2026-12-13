import { useEffect, useState } from "react";
import AdminLayout from "@/components/admin/AdminLayout";
import { DataTable, FilterChips, PageHeader, SearchInput, StatusBadge, useDebounced, type Column } from "@/components/admin/kit";
import { PeriodBar } from "@/components/admin/track-kit";
import { Input } from "@/components/ui/input";
import { useAdminList } from "@/hooks/use-admin-list";
import { DRAWER_CHANGED, openDrawer } from "@/lib/drawer-store";
import { fmtAgo, fmtDateTime, fmtNum, fmtWon } from "@/lib/format";
import { usePeriod } from "@/lib/period";
import { SOCIAL, USER_STATUS } from "@/services/common";
import { groupName } from "@/services/track";
import { anyLabel, referrerName } from "@/lib/labels";
import type { UserRow } from "@/services/users";

type Status = "" | "ACTIVE" | "SUSPENDED" | "WITHDRAWN";

const fmtPhone = (p?: string | null) => {
  const d = String(p ?? "").replace(/\D/g, "");
  if (d.length === 11) return `${d.slice(0, 3)}-${d.slice(3, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}`;
  return p ?? "";
};
const genderLabel = (g?: string | null) => { const v = String(g ?? "").toUpperCase(); return v === "FEMALE" || v === "F" ? "여" : v === "MALE" || v === "M" ? "남" : ""; };
/** 카카오 출생 연도(YYYY) + 생일(MMDD) */
const birthLabel = (y?: string | number | null, md?: string | null) => {
  const m = String(md ?? "").replace(/\D/g, "");
  const tail = m.length === 4 ? `${Number(m.slice(0, 2))}월 ${Number(m.slice(2))}일` : "";
  if (y && tail) return `${y}년 ${tail}`;
  if (y) return `${y}년생`;
  return tail;
};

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
    {
      key: "name", header: "이름", cell: (r) => (
        <div className="leading-tight">
          <div className="font-medium">{r.realName || r.name || r.nickname || "-"}{Number(r.isTest) === 1 ? <span className="ml-1.5 rounded bg-muted px-1 text-[10.5px] text-muted-foreground">테스트</span> : null}</div>
          {r.nickname && r.nickname !== (r.realName || r.name) ? <div className="text-[11.5px] text-muted-foreground">{r.nickname}</div> : null}
        </div>
      ),
    },
    {
      key: "contact", header: "연락처", cell: (r) => (
        <div className="leading-tight text-[12.5px]">
          <div className="tnum">{fmtPhone(r.phone) || "-"}</div>
          <div className="text-muted-foreground break-all">{r.email || "-"}</div>
        </div>
      ),
    },
    {
      key: "person", header: "성별, 생일", hideBelow: "md", cell: (r) => (
        <div className="leading-tight text-[12.5px]">
          <div>{[genderLabel(r.gender), birthLabel(r.birthYear, r.birthday)].filter(Boolean).join(", ") || "-"}</div>
          {r.sajuBirth ? <div className="text-muted-foreground">사주 {r.sajuBirth.trim()}</div> : null}
        </div>
      ),
    },
    { key: "social", header: "가입 방법", cell: (r) => (
      <div className="leading-tight text-[12.5px]">
        <div>{SOCIAL[String(r.socialType)] ?? r.socialType ?? "-"}</div>
        <div className="text-muted-foreground">{Number(r.marketingAgreed) === 1 ? "광고 동의" : "광고 미동의"}{Number(r.channelAdded) === 1 ? ", 채널 추가" : ""}</div>
      </div>
    ) },
    { key: "status", header: "상태", cell: (r) => { const s = USER_STATUS[String(r.status)]; return s ? <StatusBadge tone={s.tone}>{s.label}</StatusBadge> : r.status ?? "-"; } },
    { key: "source", header: "처음 들어온 길", cell: (r) => {
      // 꼬리표(utm)가 없어도 이전 사이트가 있으면 '직접 방문' 대신 그 사이트로(12/13 블로그 본문 맨주소 링크로 온 사람이 직접 방문으로 보이던 것)
      const ref = !r.firstSource && r.firstReferrer && !/unmyeongdaero/i.test(r.firstReferrer) ? referrerName(r.firstReferrer) : null;
      return <span className="text-[12.5px]">{ref ?? groupName(r.firstSource)}{ref ? <span className="text-muted-foreground">, 꼬리표 없는 링크</span> : r.firstCampaign ? <span className="text-muted-foreground">, {anyLabel(r.firstCampaign)}</span> : null}</span>;
    } },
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
