import { useMemo, useState } from "react";
import AdminLayout from "@/components/admin/AdminLayout";
import { DataTable, ErrorBox, FilterChips, PageHeader, Panel, StatTile, type Column, type SortState } from "@/components/admin/kit";
import { HBarList, SERIES } from "@/components/admin/charts";
import { PeriodBar } from "@/components/admin/track-kit";
import { useApi } from "@/hooks/use-api";
import { openDrawer } from "@/lib/drawer-store";
import { fmtNum, fmtRate, fmtWon, num, pct, qs } from "@/lib/format";
import { navigate } from "@/lib/nav";
import { usePeriod } from "@/lib/period";
import { SOURCE_BY, groupName, type SourceBy, type SourceRow } from "@/services/track";

/** 유입 경로 성과(3-3) - 어디서 온 사람이 얼마나 가입하고 결제하는지 */
export default function SourcesPage() {
  const [p] = usePeriod();
  const [by, setBy] = useState<SourceBy>("source");
  const [touch, setTouch] = useState<"FIRST" | "LAST" | "ANY">("FIRST");
  const [sort, setSort] = useState<SortState>({ key: "visitors", dir: "desc" });
  const { data, loading, error, reload } = useApi<{ items: SourceRow[] } | SourceRow[]>(`/track/sources${qs({ from: p.from, to: p.to, includeTest: p.test, by, touch })}`);

  const items = useMemo(() => {
    const arr = Array.isArray(data) ? data : data?.items ?? [];
    const val = (r: SourceRow) => {
      if (sort.key === "conv") return r.visitors ? num(r.payers) / num(r.visitors) : 0;
      if (sort.key === "arpu") return r.visitors ? num(r.revenue) / num(r.visitors) : 0;
      return num((r as unknown as Record<string, unknown>)[sort.key]);
    };
    return [...arr].sort((a, b) => (sort.dir === "desc" ? val(b) - val(a) : val(a) - val(b)));
  }, [data, sort]);

  const tot = items.reduce((a, r) => ({ visitors: a.visitors + num(r.visitors), signups: a.signups + num(r.signups), payers: a.payers + num(r.payers), orders: a.orders + num(r.orders), revenue: a.revenue + num(r.revenue) }), { visitors: 0, signups: 0, payers: 0, orders: 0, revenue: 0 });

  const open = (r: SourceRow) => {
    if (by === "link") return r.key && !r.key.startsWith("(") ? openDrawer("link", r.key) : undefined;
    if (by === "share") return r.key && !r.key.startsWith("(") ? openDrawer("share", r.key) : undefined;
    if (by === "source" || by === "campaign") return navigate(`/app/funnel?by=slug&${by}=${encodeURIComponent(r.key ?? "")}${touch !== "FIRST" ? `&touch=${touch}` : ""}`);
    if (by === "medium" || by === "landing" || by === "device" || by === "content" || by === "referrer") return navigate(`/app/funnel?by=${by}${touch !== "FIRST" ? `&touch=${touch}` : ""}`);
  };

  const cols: Column<SourceRow>[] = [
    { key: "key", header: SOURCE_BY.find((b) => b.value === by)?.label ?? "구분", cell: (r) => <span className="font-medium">{groupName(r.key, r.label)}</span>, width: 220 },
    { key: "visitors", header: "방문한 사람", align: "right", sortKey: "visitors", cell: (r) => <span className="tnum font-semibold">{fmtNum(r.visitors)}</span> },
    { key: "signups", header: "가입", align: "right", sortKey: "signups", cell: (r) => <Two a={fmtNum(r.signups)} b={pct(r.signups, r.visitors)} /> },
    { key: "payers", header: "결제한 사람", align: "right", sortKey: "payers", cell: (r) => <Two a={fmtNum(r.payers)} b={pct(r.payers, r.visitors, 2)} strong /> },
    { key: "orders", header: "주문", align: "right", sortKey: "orders", cell: (r) => <span className="tnum">{fmtNum(r.orders)}</span>, hideBelow: "md" },
    { key: "revenue", header: "매출", align: "right", sortKey: "revenue", cell: (r) => <span className="tnum font-semibold">{fmtWon(r.revenue)}</span> },
    { key: "conv", header: "결제 전환율", align: "right", sortKey: "conv", cell: (r) => <span className="tnum font-semibold text-gold">{r.convRate != null ? fmtRate(r.convRate) : pct(r.payers, r.visitors, 2)}</span> },
    { key: "arpu", header: "방문 1명당", align: "right", sortKey: "arpu", cell: (r) => <span className="tnum text-muted-foreground">{fmtWon(r.arpu ?? (r.visitors ? Math.round(num(r.revenue) / num(r.visitors)) : 0))}</span>, hideBelow: "md" },
  ];

  return (
    <AdminLayout activeTab="sources">
      <PageHeader
        title="유입 경로"
        description="어디서 들어온 사람이 얼마나 가입하고 결제하는지 봐요. 줄을 누르면 그 경로의 퍼널로 가요."
        actions={<PeriodBar onReload={reload} loading={loading} />}
      />
      <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border bg-card p-4">
        <FilterChips value={by} onChange={setBy} options={SOURCE_BY} />
        <span className="mx-1 h-5 w-px bg-border" />
        <FilterChips value={touch} onChange={setTouch} options={[{ value: "FIRST", label: "처음 들어온 길" }, { value: "LAST", label: "마지막 들어온 길" }, { value: "ANY", label: "둘 중 하나라도" }]} />
      </div>
      <ErrorBox error={error} onRetry={reload} />

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-5">
        <StatTile label="방문한 사람" value={data ? fmtNum(tot.visitors) : "–"} />
        <StatTile label="가입" value={data ? fmtNum(tot.signups) : "–"} sub={data ? `방문의 ${pct(tot.signups, tot.visitors)}` : undefined} />
        <StatTile label="결제한 사람" value={data ? fmtNum(tot.payers) : "–"} sub={data ? `방문의 ${pct(tot.payers, tot.visitors, 2)}` : undefined} tone="success" />
        <StatTile label="매출" value={data ? fmtWon(tot.revenue) : "–"} tone="success" />
        <StatTile label="방문 1명당 매출" value={data ? fmtWon(tot.visitors ? Math.round(tot.revenue / tot.visitors) : 0) : "–"} />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <DataTable columns={cols} rows={items} rowKey={(r) => r.key ?? "null"} loading={loading} error={error ? "불러오지 못했어요." : null}
            empty="이 기간에 들어온 기록이 없어요." onRowClick={open} sort={sort} onSort={setSort} />
        </div>
        <div className="space-y-4">
          <Panel title="매출 순">
            <HBarList rows={[...items].sort((a, b) => num(b.revenue) - num(a.revenue)).slice(0, 10)} label={(r) => groupName(r.key, r.label)} value={(r) => num(r.revenue)} fmt={fmtWon}
              sub={(r) => `결제 ${fmtNum(r.payers)}명`} onClick={open} empty={loading ? "불러오는 중…" : "데이터가 없어요."} />
          </Panel>
          <Panel title="결제 전환율 순" sub="방문 30명 넘는 곳만">
            <HBarList rows={items.filter((r) => num(r.visitors) >= 30).sort((a, b) => num(b.payers) / num(b.visitors) - num(a.payers) / num(a.visitors)).slice(0, 10)}
              label={(r) => groupName(r.key, r.label)} value={(r) => (num(r.visitors) ? (num(r.payers) / num(r.visitors)) * 100 : 0)} fmt={(v) => `${v.toFixed(2)}%`}
              sub={(r) => `방문 ${fmtNum(r.visitors)}명`} onClick={open} color={SERIES[1]} empty={loading ? "불러오는 중…" : "방문 30명 넘는 곳이 없어요."} />
          </Panel>
        </div>
      </div>
    </AdminLayout>
  );
}

function Two({ a, b, strong }: { a: string; b: string; strong?: boolean }) {
  return (
    <span className="tnum">
      <span className={strong ? "font-semibold" : ""}>{a}</span>
      <span className="ml-1.5 text-[11.5px] text-muted-foreground">{b}</span>
    </span>
  );
}
