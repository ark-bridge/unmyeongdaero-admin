import type { ReactElement } from "react";
import { CreditCard, Eye, ShoppingBag, UserPlus, Wallet } from "lucide-react";
import AdminLayout from "@/components/admin/AdminLayout";
import { Delta, ErrorBox, PageHeader, Panel, StatTile } from "@/components/admin/kit";
import { BarTrend, HBarList, SERIES } from "@/components/admin/charts";
import { FunnelBars, PeriodBar } from "@/components/admin/track-kit";
import { useApi } from "@/hooks/use-api";
import { fmtNum, fmtWon, num, pct } from "@/lib/format";
import { navigate } from "@/lib/nav";
import { periodLabel, usePeriod } from "@/lib/period";
import { dashboardApi, type Dashboard, type DayNums } from "@/services/dashboard";
import { groupName } from "@/services/track";

type Tone = "primary" | "warning" | "success" | "danger" | "default";
const TODAY: { key: keyof DayNums; label: string; icon: ReactElement; tone: Tone; fmt: (v: number) => string; rate?: (d: DayNums) => string }[] = [
  { key: "visitors", label: "방문한 사람", icon: <Eye className="h-5 w-5" />, tone: "primary", fmt: (v) => `${fmtNum(v)}명` },
  { key: "signups", label: "가입", icon: <UserPlus className="h-5 w-5" />, tone: "primary", fmt: (v) => `${fmtNum(v)}명`, rate: (d) => `방문의 ${pct(d.signups, d.visitors)}` },
  { key: "orders", label: "주문", icon: <ShoppingBag className="h-5 w-5" />, tone: "warning", fmt: (v) => `${fmtNum(v)}건` },
  { key: "payers", label: "결제한 사람", icon: <CreditCard className="h-5 w-5" />, tone: "success", fmt: (v) => `${fmtNum(v)}명`, rate: (d) => `방문의 ${pct(d.payers, d.visitors, 2)}` },
  { key: "revenue", label: "매출", icon: <Wallet className="h-5 w-5" />, tone: "success", fmt: fmtWon, rate: (d) => (d.payers ? `1명당 ${fmtWon(Math.round(d.revenue / d.payers))}` : "") },
];

/** 대시보드(2절) - 오늘 숫자(어제와 비교), 기간 흐름, 퍼널, 많이 팔린 상품, 유입 경로 */
export default function DashboardPage() {
  const [p] = usePeriod();
  const { data, loading, error, reload } = useApi<Dashboard>(dashboardApi.path(p.from, p.to, p.test));
  const daily = data?.daily ?? [];
  const sum = (k: "visitors" | "signups" | "orders" | "revenue") => daily.reduce((a, d) => a + num(d[k]), 0);

  return (
    <AdminLayout activeTab="dashboard">
      <PageHeader
        title="대시보드"
        description="오늘 숫자는 어제와 비교해요. 아래는 고른 기간의 흐름이에요."
        actions={<PeriodBar onReload={reload} loading={loading} />}
      />
      <ErrorBox error={error} onRetry={reload} />

      <section className="mb-6">
        <h2 className="mb-2.5 text-[15px] font-bold">오늘 <span className="text-[12.5px] font-normal text-muted-foreground">어제와 비교</span></h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-5">
          {TODAY.map((k) => {
            const now = num(data?.today?.[k.key]);
            const prev = num(data?.prev?.[k.key]);
            return (
              <StatTile key={k.key} label={k.label} icon={k.icon} tone={k.tone}
                value={data ? k.fmt(now) : "–"}
                sub={data ? (
                  <span className="flex flex-wrap items-center gap-x-1.5">
                    <Delta now={now} prev={prev} />
                    <span className="opacity-80">어제 {k.fmt(prev)}</span>
                    {k.rate && data.today && <span className="font-semibold text-foreground/80">{k.rate(data.today)}</span>}
                  </span>
                ) : undefined}
              />
            );
          })}
        </div>
      </section>

      <section className="mb-6">
        <h2 className="mb-2.5 text-[15px] font-bold">기간 보기 <span className="text-[12.5px] font-normal text-muted-foreground">{periodLabel(p)}</span></h2>
        <div className="mb-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatTile label="방문한 사람(날짜별 합)" value={data ? fmtNum(sum("visitors")) : "–"} />
          <StatTile label="가입" value={data ? fmtNum(sum("signups")) : "–"} sub={data ? `방문의 ${pct(sum("signups"), sum("visitors"))}` : undefined} />
          <StatTile label="주문" value={data ? `${fmtNum(sum("orders"))}건` : "–"} sub={data ? `방문의 ${pct(sum("orders"), sum("visitors"), 2)}` : undefined} />
          <StatTile label="매출" value={data ? fmtWon(sum("revenue")) : "–"} sub={data && sum("orders") ? `주문 1건당 ${fmtWon(Math.round(sum("revenue") / sum("orders")))}` : undefined} />
        </div>
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {[
            { title: "방문한 사람", k: "visitors" as const, color: SERIES[0], fmt: (v: number) => `${fmtNum(v)}명` },
            { title: "매출", k: "revenue" as const, color: SERIES[1], fmt: fmtWon },
            { title: "가입", k: "signups" as const, color: SERIES[0], fmt: (v: number) => `${fmtNum(v)}명` },
            { title: "주문", k: "orders" as const, color: SERIES[1], fmt: (v: number) => `${fmtNum(v)}건` },
          ].map((c) => (
            <Panel key={c.k} title={c.title} right={<span className="tnum text-[12.5px] text-muted-foreground">합계 {c.fmt(sum(c.k))}</span>}>
              {daily.length > 0
                ? <BarTrend data={daily.map((d) => ({ date: d.date, value: num(d[c.k]) }))} color={c.color} height={140} label={c.title} fmt={c.fmt} />
                : <p className="py-10 text-center text-[13px] text-muted-foreground">{loading ? "불러오는 중…" : "데이터가 없어요."}</p>}
            </Panel>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-5">
        <Panel className="xl:col-span-3" title="방문부터 결제까지" sub="고른 기간, 구분 없이"
          right={<button type="button" className="text-[12.5px] text-gold hover:underline" onClick={() => navigate("/app/funnel")}>구분별로 보기</button>}>
          <FunnelBars steps={data?.funnel ?? []} revenue={data ? sum("revenue") : undefined} />
        </Panel>
        <div className="space-y-4 xl:col-span-2">
          <Panel title="많이 팔린 상품">
            <HBarList rows={data?.topProducts ?? []} label={(r) => r.name || r.slug} value={(r) => num(r.revenue)} fmt={fmtWon} sub={(r) => `${fmtNum(r.orders)}건`}
              onClick={(r) => navigate(`/app/funnel?by=slug&slug=${encodeURIComponent(r.slug)}`)} empty={loading ? "불러오는 중…" : "이 기간에 팔린 상품이 없어요."} />
          </Panel>
          <Panel title="들어온 길" right={<button type="button" className="text-[12.5px] text-gold hover:underline" onClick={() => navigate("/app/sources")}>자세히</button>}>
            <HBarList rows={data?.topSources ?? []} label={(r) => groupName(r.source)} value={(r) => num(r.visitors)} fmt={(v) => `${fmtNum(v)}명`}
              sub={(r) => `결제 ${fmtNum(r.payers)}명 (${pct(r.payers, r.visitors, 2)}), ${fmtWon(r.revenue)}`}
              onClick={(r) => navigate(`/app/funnel?by=source&source=${encodeURIComponent(r.source ?? "")}`)} empty={loading ? "불러오는 중…" : "기록이 없어요."} />
          </Panel>
        </div>
      </div>
    </AdminLayout>
  );
}
