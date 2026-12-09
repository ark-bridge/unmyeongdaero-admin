import { useMemo } from "react";
import { CreditCard, Gift, LogIn, UserPlus } from "lucide-react";
import AdminLayout from "@/components/admin/AdminLayout";
import { DataTable, ErrorBox, PageHeader, Panel, StatTile, type Column } from "@/components/admin/kit";
import { HBarList } from "@/components/admin/charts";
import { PeriodBar } from "@/components/admin/track-kit";
import { useApi } from "@/hooks/use-api";
import { fmtNum, fmtWon, num, pct, qs } from "@/lib/format";
import { usePeriod } from "@/lib/period";
import { asList, type FreeRoomStat } from "@/services/catalog";
import { openDrawer } from "@/lib/drawer-store";

type Key = "visitors" | "entered" | "played" | "results" | "shares" | "logins" | "signups" | "payers" | "orders" | "revenue";
const KEYS: Key[] = ["visitors", "entered", "played", "results", "shares", "logins", "signups", "payers", "orders", "revenue"];
const roomName = (r: FreeRoomStat) => r.label ?? r.play ?? "-";

/** 숫자 + 방문 대비 % */
function NumPct({ v, base, digits = 1 }: { v: number; base: number; digits?: number }) {
  return (
    <div className="leading-tight">
      <div className="tnum font-semibold">{fmtNum(v)}</div>
      <div className="tnum text-[11px] text-muted-foreground">{pct(v, base, digits)}</div>
    </div>
  );
}

/** 9절 무료 방 통계 - 방문, 들어감, 놀이, 결과, 공유, 로그인, 가입, 결제까지 (결제와 로그인은 그 방을 처음 쓴 뒤 지금까지) */
export default function FreeRoomsPage() {
  const [p] = usePeriod();
  const { data, loading, error, reload } = useApi<unknown>(`/free-rooms/stats${qs({ from: p.from, to: p.to, includeTest: p.test })}`);
  const rows = useMemo(() => asList<FreeRoomStat>(data).slice().sort((a, b) => num(b.visitors) - num(a.visitors)), [data]);
  const t = useMemo(() => {
    const o = Object.fromEntries(KEYS.map((k) => [k, 0])) as Record<Key, number>;
    rows.forEach((r) => KEYS.forEach((k) => { o[k] += num(r[k]); }));
    return o;
  }, [rows]);

  const col = (key: Key, header: string, digits = 1): Column<FreeRoomStat> => ({
    key, header, align: "right", cell: (r) => <NumPct v={num(r[key])} base={num(r.visitors)} digits={digits} />,
  });
  const columns: Column<FreeRoomStat>[] = [
    { key: "name", header: "방", cell: (r) => <div><div className="font-medium">{roomName(r)}</div><div className="text-[11.5px] text-muted-foreground">{r.play}</div></div> },
    { key: "visitors", header: "방문", align: "right", cell: (r) => <b className="tnum">{fmtNum(r.visitors)}</b> },
    col("entered", "들어감"),
    col("played", "놀이"),
    col("results", "결과"),
    col("shares", "공유"),
    col("logins", "로그인"),
    col("signups", "가입"),
    col("payers", "결제한 사람", 2),
    { key: "revenue", header: "매출", align: "right", cell: (r) => <div className="leading-tight"><div className="tnum">{fmtWon(r.revenue)}</div><div className="tnum text-[11px] text-muted-foreground">{fmtNum(r.orders)}건</div></div> },
  ];

  return (
    <AdminLayout activeTab="free-rooms">
      <PageHeader title="무료 방 통계" description="무료 방(오늘의 운세, 타로, 로또, 만세력 등)에 온 사람이 놀고, 로그인하고, 유료 결제까지 가는지 봐요. 작은 숫자는 방문 대비 비율이에요. 방을 누르면 날짜별 숫자와 최근 결과가 나와요." actions={<PeriodBar onReload={reload} loading={loading} />} />
      <ErrorBox error={error} onRetry={reload} />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="무료 방 방문" value={fmtNum(t.visitors)} sub={`놀이 ${fmtNum(t.played)} (${pct(t.played, t.visitors)})`} icon={<Gift className="h-5 w-5" />} tone="primary" />
        <StatTile label="로그인" value={fmtNum(t.logins)} sub={`방문의 ${pct(t.logins, t.visitors)}`} icon={<LogIn className="h-5 w-5" />} />
        <StatTile label="가입" value={fmtNum(t.signups)} sub={`방문의 ${pct(t.signups, t.visitors)}`} icon={<UserPlus className="h-5 w-5" />} />
        <StatTile label="유료 결제한 사람" value={fmtNum(t.payers)} sub={`방문의 ${pct(t.payers, t.visitors, 2)}, ${fmtWon(t.revenue)}`} icon={<CreditCard className="h-5 w-5" />} tone="success" />
      </div>
      <div className="mb-4">
        <DataTable columns={columns} rows={rows} rowKey={(r) => r.play} onRowClick={(r) => openDrawer("freeroom", r.play, { fresh: true })} loading={loading} error={error ? "통계를 불러오지 못했어요." : null} empty="이 기간에 무료 방 방문이 없어요." />
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Panel title="방문 순위">
          <HBarList rows={rows} label={roomName} value={(r) => num(r.visitors)} sub={(r) => `놀이 ${pct(r.played, r.visitors)}`} fmt={(v) => `${fmtNum(v)}명`} empty={loading ? "불러오는 중…" : "데이터가 없어요."} />
        </Panel>
        <Panel title="결제로 이어진 순위">
          <HBarList rows={rows.slice().sort((a, b) => num(b.payers) - num(a.payers))} label={roomName} value={(r) => num(r.payers)} sub={(r) => fmtWon(r.revenue)} fmt={(v) => `${fmtNum(v)}명`} empty={loading ? "불러오는 중…" : "데이터가 없어요."} />
        </Panel>
      </div>
    </AdminLayout>
  );
}
