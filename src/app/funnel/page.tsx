import { useEffect, useMemo, useState } from "react";
import { DoorOpen, ExternalLink, X } from "lucide-react";
import AdminLayout from "@/components/admin/AdminLayout";
import { EmptyBox, ErrorBox, FilterChips, PageHeader, Panel, selectCls } from "@/components/admin/kit";
import { FunnelBars, PeriodBar, StepCell, worstDrop } from "@/components/admin/track-kit";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { cn } from "@/components/ui/utils";
import { useApi } from "@/hooks/use-api";
import { openDrawer } from "@/lib/drawer-store";
import { fmtNum, fmtWon, num, pct, qs } from "@/lib/format";
import { navigate } from "@/lib/nav";
import { periodLabel, usePeriod } from "@/lib/period";
import { FUNNEL_BY, STEP_LABEL, groupName, type FunnelBy, type FunnelResp, type FunnelRow } from "@/services/track";

const param = (k: string) => new URLSearchParams(window.location.search).get(k) ?? "";
type Filters = { slug: string; source: string; campaign: string; link: string; device: string };
const FILTER_LABEL: Record<keyof Filters, string> = { slug: "상품", source: "유입처", campaign: "캠페인", link: "링크", device: "기기" };
type SortKey = "visit" | "paid" | "conv" | "revenue";

/**
 * 단계 퍼널(3-1) - 사람들이 어디까지 와서 결제까지 가는지 구분별로.
 * 숫자 아래 작은 % 는 앞 단계 대비 남은 비율, 빨간 칸은 그 줄에서 가장 많이 빠지는 단계.
 * 주소: /app/funnel?by=source&source=instagram (대시보드, 유입 경로 화면에서 넘어온다)
 */
export default function FunnelPage() {
  const [p] = usePeriod();
  const [by, setBy] = useState<FunnelBy>(() => (FUNNEL_BY.some((b) => b.value === param("by")) ? (param("by") as FunnelBy) : "source"));
  const [touch, setTouch] = useState<"FIRST" | "LAST" | "ANY">(() => (param("touch") === "LAST" || param("touch") === "ANY" ? (param("touch") as "LAST" | "ANY") : "FIRST"));
  const [excludeMock, setExcludeMock] = useState(() => param("excludeMock") === "1");
  const [f, setF] = useState<Filters>(() => ({ slug: param("slug"), source: param("source"), campaign: param("campaign"), link: param("link"), device: param("device") }));
  const [draft, setDraft] = useState<Filters>(f);
  const [sort, setSort] = useState<SortKey>("visit");
  const [sel, setSel] = useState<string | null>(null);

  // 주소에 남겨 둔다(새로고침, 공유)
  useEffect(() => {
    const next = `/app/funnel${qs({ by, touch: touch === "FIRST" ? "" : touch, excludeMock, ...f })}`;
    if (window.location.pathname + window.location.search !== next) window.history.replaceState({}, "", next);
  }, [by, touch, excludeMock, f]);

  const products = useApi<unknown>("/products");
  const productOptions = useMemo(() => {
    const d = products.data as { items?: { slug: string; name?: string }[] } | { slug: string; name?: string }[] | null;
    const arr = Array.isArray(d) ? d : d?.items ?? [];
    return arr.filter((x) => x && x.slug);
  }, [products.data]);

  const path = `/track/funnel${qs({ from: p.from, to: p.to, includeTest: p.test, by, touch, excludeMock, ...f })}`;
  const { data, loading, error, reload } = useApi<FunnelResp>(path);

  const steps = data?.steps ?? [];
  const paidIdx = steps.findIndex((s) => s.key === "paid");
  const totalSteps = steps.map((s, i) => ({ key: s.key, label: s.label, count: num(data?.total?.counts?.[i]) }));

  const rows = useMemo(() => {
    const list = [...(data?.rows ?? [])];
    const v = (r: FunnelRow) => {
      const visit = num(r.counts[0]);
      const paid = paidIdx >= 0 ? num(r.counts[paidIdx]) : 0;
      if (sort === "paid") return paid;
      if (sort === "conv") return visit > 0 ? paid / visit + visit / 1e9 : 0;
      if (sort === "revenue") return num(r.revenue);
      return visit;
    };
    return list.sort((a, b) => v(b) - v(a));
  }, [data, sort, paidIdx]);

  const selRow = rows.find((r) => r.group === sel) ?? null;
  const applyFilters = () => setF({ ...draft });
  const clearFilter = (k: keyof Filters) => { const n = { ...f, [k]: "" }; setF(n); setDraft(n); };
  const active = (Object.keys(f) as (keyof Filters)[]).filter((k) => f[k]);

  const openGroup = (r: FunnelRow) => {
    if (!r.group) return;
    if (by === "link") openDrawer("link", r.group);
    else if (by === "share") openDrawer("share", r.group);
    else if (by === "slug") navigate(`/app/room-steps?slug=${encodeURIComponent(r.group)}`);
  };

  return (
    <AdminLayout activeTab="funnel">
      <PageHeader
        title="단계 퍼널"
        description="방문한 사람이 어디까지 와서 결제했는지 단계별로 봐요. 숫자는 그 단계에 닿은 서로 다른 사람 수예요."
        actions={<PeriodBar onReload={reload} loading={loading} />}
      />

      <div className="mb-4 space-y-3 rounded-xl border bg-card p-4">
        <div className="flex flex-wrap items-center gap-3">
          <span className="w-14 text-[12.5px] font-semibold text-muted-foreground">나눠 보기</span>
          <FilterChips value={by} onChange={(v) => { setBy(v); setSel(null); }} options={FUNNEL_BY} />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <span className="w-14 text-[12.5px] font-semibold text-muted-foreground">유입 기준</span>
          <FilterChips value={touch} onChange={setTouch} options={[{ value: "FIRST", label: "처음 들어온 길" }, { value: "LAST", label: "마지막 들어온 길" }, { value: "ANY", label: "둘 중 하나라도" }]} />
          <label className="ml-1 flex cursor-pointer items-center gap-1.5 text-[12.5px] text-muted-foreground">
            <input type="checkbox" checked={excludeMock} onChange={(e) => setExcludeMock(e.target.checked)} className="accent-[var(--primary)]" />
            시험 결제 빼기
          </label>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="w-14 text-[12.5px] font-semibold text-muted-foreground">좁히기</span>
          <select className={selectCls} value={draft.slug} onChange={(e) => { const n = { ...draft, slug: e.target.value }; setDraft(n); setF(n); }}>
            <option value="">상품 전체</option>
            {productOptions.map((o) => <option key={o.slug} value={o.slug}>{o.name ? `${o.name} (${o.slug})` : o.slug}</option>)}
            {draft.slug && !productOptions.some((o) => o.slug === draft.slug) && <option value={draft.slug}>{draft.slug}</option>}
          </select>
          <Input className="h-9 w-32 bg-card" placeholder="유입처" value={draft.source} onChange={(e) => setDraft({ ...draft, source: e.target.value })} onKeyDown={(e) => e.key === "Enter" && applyFilters()} />
          <Input className="h-9 w-32 bg-card" placeholder="캠페인" value={draft.campaign} onChange={(e) => setDraft({ ...draft, campaign: e.target.value })} onKeyDown={(e) => e.key === "Enter" && applyFilters()} />
          <Input className="h-9 w-28 bg-card" placeholder="링크 코드" value={draft.link} onChange={(e) => setDraft({ ...draft, link: e.target.value })} onKeyDown={(e) => e.key === "Enter" && applyFilters()} />
          <select className={selectCls} value={draft.device} onChange={(e) => { const n = { ...draft, device: e.target.value }; setDraft(n); setF(n); }}>
            <option value="">기기 전체</option>
            <option value="mobile">휴대폰</option>
            <option value="desktop">컴퓨터</option>
            <option value="tablet">태블릿</option>
          </select>
          <Button size="sm" className="h-9" onClick={applyFilters}>적용</Button>
          {active.map((k) => (
            <span key={k} className="inline-flex h-7 items-center gap-1 rounded-full bg-primary/10 pl-2.5 pr-1 text-[12px] text-gold">
              {FILTER_LABEL[k]}: {f[k]}
              <button type="button" onClick={() => clearFilter(k)} className="rounded-full p-0.5 hover:bg-primary/20" aria-label="지우기"><X className="h-3 w-3" /></button>
            </span>
          ))}
        </div>
      </div>

      <ErrorBox error={error} onRetry={reload} />

      <div className="mb-4 grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Panel title="전체" sub={`${periodLabel(p)}${active.length ? ", 좁힌 조건 안에서" : ""}${p.test ? ", 테스트 계정 포함" : ""}`}>
          {data ? <FunnelBars steps={totalSteps} revenue={num(data.total?.revenue)} /> : <EmptyBox loading={loading}>{error ? "불러오지 못했어요." : undefined}</EmptyBox>}
          {data?.total?.ordersCheck && paidIdx >= 0 && num(data.total.ordersCheck.payers) !== num(data.total.counts[paidIdx]) && (
            <p className="mt-2 rounded-md bg-warning/10 px-3 py-2 text-[12px] text-warning">
              주문 표로 바로 세면 결제한 사람 {fmtNum(data.total.ordersCheck.payers)}명, 매출 {fmtWon(data.total.ordersCheck.revenue)}이에요. 추적 기록에 안 잡힌 결제가 있을 수 있어요.
            </p>
          )}
        </Panel>
        <Panel
          title={selRow ? groupName(selRow.group, selRow.label) : "고른 줄"}
          sub={selRow ? FUNNEL_BY.find((b) => b.value === by)?.label : "아래 표에서 줄을 누르면 여기에 보여요"}
          right={selRow && ["link", "share", "slug"].includes(by) ? (
            <Button variant="outline" size="sm" className="h-8" onClick={() => openGroup(selRow)}>
              {by === "slug" ? <><DoorOpen className="mr-1 h-4 w-4" />방 안 단계</> : <><ExternalLink className="mr-1 h-4 w-4" />{by === "link" ? "링크 성과" : "공유 성과"}</>}
            </Button>
          ) : undefined}
        >
          {selRow
            ? <FunnelBars steps={steps.map((s, i) => ({ key: s.key, label: s.label, count: num(selRow.counts[i]) }))} revenue={num(selRow.revenue)} />
            : <EmptyBox>{by === "none" ? "나눠 보기를 고르면 줄별로 비교할 수 있어요." : "표에서 줄을 눌러 보세요."}</EmptyBox>}
        </Panel>
      </div>

      {by !== "none" && (
        <Panel
          title={`${FUNNEL_BY.find((b) => b.value === by)?.label}별`}
          sub={data ? `${fmtNum(rows.length)}줄, 작은 % 는 앞 단계 대비 남은 비율` : undefined}
          right={<FilterChips value={sort} onChange={setSort} options={[{ value: "visit", label: "방문 많은 순" }, { value: "paid", label: "결제 많은 순" }, { value: "conv", label: "전환율 순" }, { value: "revenue", label: "매출 순" }]} />}
        >
          {!data ? <EmptyBox loading={loading}>{error ? "불러오지 못했어요." : undefined}</EmptyBox> : rows.length === 0 ? <EmptyBox>이 기간에 기록이 없어요.</EmptyBox> : (
            <div className="-mx-4 overflow-x-auto">
              <table className="w-full min-w-[900px] text-[13px]">
                <thead className="bg-muted/50 text-[12px] text-muted-foreground">
                  <tr>
                    <th className="sticky left-0 z-[1] min-w-[180px] bg-[color-mix(in_srgb,var(--muted)_50%,var(--card))] px-4 py-2.5 text-left font-semibold">구분</th>
                    {steps.map((s, i) => (
                      <th key={s.key} className={cn("whitespace-nowrap px-2.5 py-2.5 text-right font-semibold", i === paidIdx && "text-gold")}>{s.label || STEP_LABEL[s.key] || s.key}</th>
                    ))}
                    <th className="whitespace-nowrap px-2.5 py-2.5 text-right font-semibold">방문→결제</th>
                    <th className="whitespace-nowrap px-2.5 py-2.5 text-right font-semibold">매출</th>
                    <th className="whitespace-nowrap px-4 py-2.5 text-right font-semibold">방문 1명당</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {data.total && (
                    <tr className="bg-primary/[0.04] font-semibold">
                      <td className="sticky left-0 z-[1] bg-[color-mix(in_srgb,var(--primary)_4%,var(--card))] px-4 py-2">전체</td>
                      {steps.map((s, i) => (
                        <td key={s.key} className="px-2.5 py-2 text-right"><StepCell value={num(data.total.counts[i])} prev={i > 0 ? num(data.total.counts[i - 1]) : null} /></td>
                      ))}
                      <td className="px-2.5 py-2 text-right tnum">{paidIdx >= 0 ? pct(data.total.counts[paidIdx], data.total.counts[0], 2) : "-"}</td>
                      <td className="px-2.5 py-2 text-right tnum">{fmtWon(data.total.revenue)}</td>
                      <td className="px-4 py-2 text-right tnum">{num(data.total.counts[0]) ? fmtWon(Math.round(num(data.total.revenue) / num(data.total.counts[0]))) : "-"}</td>
                    </tr>
                  )}
                  {rows.map((r) => {
                    const counts = r.counts.map(num);
                    const worst = worstDrop(counts);
                    const on = r.group === sel;
                    const small = counts[0] < 30;
                    return (
                      <tr key={r.group ?? "null"} onClick={() => setSel(on ? null : r.group)} className={cn("cursor-pointer transition-colors hover:bg-accent/40", on && "bg-accent/60")}>
                        <td className={cn("sticky left-0 z-[1] px-4 py-2", on ? "bg-[color-mix(in_srgb,var(--accent)_60%,var(--card))]" : "bg-card")}>
                          <div className="max-w-[240px] truncate font-medium" title={r.group}>{groupName(r.group, r.label)}</div>
                          {small && <div className="text-[11px] text-muted-foreground">사람이 적어 비율이 흔들려요</div>}
                        </td>
                        {counts.map((c, i) => (
                          <td key={i} className="px-2.5 py-2 text-right"><StepCell value={c} prev={i > 0 ? counts[i - 1] : null} worst={i === worst && counts[i - 1] > c} /></td>
                        ))}
                        <td className="px-2.5 py-2 text-right tnum font-semibold text-gold">{paidIdx >= 0 ? pct(counts[paidIdx], counts[0], 2) : "-"}</td>
                        <td className="px-2.5 py-2 text-right tnum">{fmtWon(r.revenue)}</td>
                        <td className="px-4 py-2 text-right tnum text-muted-foreground">{counts[0] ? fmtWon(Math.round(num(r.revenue) / counts[0])) : "-"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      )}
    </AdminLayout>
  );
}
