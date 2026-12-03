import { useMemo } from "react";
import { CreditCard, Gift, LogIn } from "lucide-react";
import AdminLayout from "@/components/admin/AdminLayout";
import { DataTable, ErrorBox, PageHeader, Panel, StatTile, type Column } from "@/components/admin/kit";
import { HBarList } from "@/components/admin/charts";
import { PeriodBar } from "@/components/admin/track-kit";
import { useApi } from "@/hooks/use-api";
import { fmtNum, fmtWon, num, pct, qs } from "@/lib/format";
import { usePeriod } from "@/lib/period";
import { asList, type FreeRoomStat } from "@/services/catalog";

const uses = (r: FreeRoomStat) => num(r.uses ?? r.visitors ?? r.users);
const logins = (r: FreeRoomStat) => num(r.logins ?? r.loginUsers);
const payers = (r: FreeRoomStat) => num(r.payers ?? r.paid);
const roomName = (r: FreeRoomStat) => r.name ?? r.label ?? r.room ?? r.slug ?? r.key ?? "-";

/** 9절 무료 방 통계 - 이용 수, 로그인 전환, 거기서 유료 결제로 간 수 */
export default function FreeRoomsPage() {
  const [p] = usePeriod();
  const { data, loading, error, reload } = useApi<unknown>(`/free-rooms/stats${qs({ from: p.from, to: p.to })}`);
  const rows = useMemo(() => asList<FreeRoomStat>(data).slice().sort((a, b) => uses(b) - uses(a)), [data]);
  const hasRevenue = rows.some((r) => r.revenue != null);
  const t = rows.reduce<{ uses: number; logins: number; payers: number; revenue: number }>((a, r) => ({ uses: a.uses + uses(r), logins: a.logins + logins(r), payers: a.payers + payers(r), revenue: a.revenue + num(r.revenue) }), { uses: 0, logins: 0, payers: 0, revenue: 0 });

  const columns: Column<FreeRoomStat>[] = [
    { key: "name", header: "방", cell: (r) => <div><div className="font-medium">{roomName(r)}</div>{r.slug && r.name && <div className="text-[11.5px] text-muted-foreground">{r.slug}</div>}</div> },
    { key: "uses", header: "이용", align: "right", cell: (r) => <b className="tnum">{fmtNum(uses(r))}</b> },
    { key: "logins", header: "로그인", align: "right", cell: (r) => <span className="tnum">{fmtNum(logins(r))}<span className="ml-1.5 text-[11.5px] text-muted-foreground">{pct(logins(r), uses(r))}</span></span> },
    { key: "payers", header: "유료 결제로 감", align: "right", cell: (r) => <span className="tnum">{fmtNum(payers(r))}<span className="ml-1.5 text-[11.5px] text-muted-foreground">{pct(payers(r), uses(r), 2)}</span></span> },
    { key: "login2pay", header: "로그인 중 결제", align: "right", cell: (r) => <span className="tnum text-muted-foreground">{pct(payers(r), logins(r))}</span> },
    ...(hasRevenue ? [{ key: "rev", header: "매출", align: "right" as const, cell: (r: FreeRoomStat) => <span className="tnum">{fmtWon(r.revenue)}</span> }] : []),
  ];

  return (
    <AdminLayout activeTab="free-rooms">
      <PageHeader title="무료 방 통계" description="무료 방(오늘의 운세, 타로, 로또, 만세력 등)을 쓴 사람이 로그인하고 유료 결제까지 가는지 봐요." actions={<PeriodBar onReload={reload} loading={loading} />} />
      <ErrorBox error={error} onRetry={reload} />
      <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatTile label="무료 방 이용" value={fmtNum(t.uses)} icon={<Gift className="h-5 w-5" />} tone="primary" />
        <StatTile label="로그인" value={fmtNum(t.logins)} sub={`이용의 ${pct(t.logins, t.uses)}`} icon={<LogIn className="h-5 w-5" />} />
        <StatTile label="유료 결제로 감" value={fmtNum(t.payers)} sub={`이용의 ${pct(t.payers, t.uses, 2)}${hasRevenue ? `, ${fmtWon(t.revenue)}` : ""}`} icon={<CreditCard className="h-5 w-5" />} tone="success" />
      </div>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <DataTable columns={columns} rows={rows} rowKey={(r) => String(r.slug ?? r.key ?? roomName(r))} loading={loading} error={error ? "통계를 불러오지 못했어요." : null} empty="이 기간에 무료 방 이용이 없어요." />
        </div>
        <Panel title="이용 순위">
          <HBarList rows={rows} label={roomName} value={uses} sub={(r) => `결제 ${fmtNum(payers(r))}명`} fmt={(v) => `${fmtNum(v)}번`} empty={loading ? "불러오는 중…" : "데이터가 없어요."} />
        </Panel>
      </div>
    </AdminLayout>
  );
}
