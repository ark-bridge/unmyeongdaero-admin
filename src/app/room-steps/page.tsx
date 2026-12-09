import { useEffect, useMemo, useState } from "react";
import AdminLayout from "@/components/admin/AdminLayout";
import { EmptyBox, ErrorBox, FilterChips, PageHeader, Panel, selectCls } from "@/components/admin/kit";
import { FunnelBars, PeriodBar, StepCell, worstDrop } from "@/components/admin/track-kit";
import { productName, stepName, useProductNames } from "@/lib/labels";
import { cn } from "@/components/ui/utils";
import { useApi } from "@/hooks/use-api";
import { fmtNum, num, pct, qs } from "@/lib/format";
import { navigate } from "@/lib/nav";
import { periodLabel, usePeriod } from "@/lib/period";
import { groupName, type RoomStepsResp } from "@/services/track";

const param = (k: string) => new URLSearchParams(window.location.search).get(k) ?? "";
type By = "" | "source" | "campaign" | "link" | "device";
const BY: { value: By; label: string }[] = [
  { value: "", label: "나누지 않음" },
  { value: "source", label: "유입처" },
  { value: "campaign", label: "캠페인" },
  { value: "link", label: "뿌린 링크" },
  { value: "device", label: "기기" },
];

/** 방 안 단계(3-2) - 방을 고르면 방 안 단계마다 남은 사람과 거기서 나간 사람 */
export default function RoomStepsPage() {
  const [p] = usePeriod();
  const [slug, setSlug] = useState(param("slug"));
  const [typed, setTyped] = useState(param("slug"));
  const [by, setBy] = useState<By>("");

  useEffect(() => {
    const next = `/app/room-steps${qs({ slug })}`;
    if (window.location.pathname + window.location.search !== next) window.history.replaceState({}, "", next);
  }, [slug]);

  // 방 목록: 서버가 slug 없이 부르면 기간 안에 방 단계 기록이 있는 방(rooms)을 준다. 이름은 상품 목록에서 붙인다.
  const roomList = useApi<{ rooms?: { slug: string; visitors?: number }[] }>(`/track/room-steps${qs({ from: p.from, to: p.to, includeTest: p.test })}`);
  const names = useProductNames();
  // 기간 안에 기록이 있는 방만, 사람 많은 순. 이름은 상품 이름표에서
  const rooms = useMemo(() => (roomList.data?.rooms ?? [])
    .map((r) => ({ slug: r.slug, name: productName(r.slug), visitors: r.visitors }))
    .sort((a, b) => num(b.visitors) - num(a.visitors)),
  // eslint-disable-next-line react-hooks/exhaustive-deps
  [roomList.data, names]);
  // 방 목록이 온 뒤에 가장 많이 들어온 방을 고른다(목록이 오기 전에 아무 방이나 고르지 않게)
  useEffect(() => { if (!slug && rooms.length) { setSlug(rooms[0].slug); setTyped(rooms[0].slug); } }, [rooms, slug]);

  const { data, loading, error, reload } = useApi<RoomStepsResp>(slug ? `/track/room-steps${qs({ slug, from: p.from, to: p.to, includeTest: p.test, by })}` : null);
  // 서버 순서는 방마다 뒤섞여 있어(다시 찾아옴, 뒤로 등) 닿은 사람 많은 순으로 세운다 - 어디까지 갔는지가 한눈에
  const steps = useMemo(() => [...(data?.steps ?? [])]
    .map((s, i) => ({ ...s, label: !s.label || s.label === s.step ? stepName(s.step) : s.label, i }))
    .sort((a, b) => num(b.reached) - num(a.reached) || a.i - b.i), [data]);
  const first = num(steps[0]?.reached);
  const reached = steps.map((s) => num(s.reached));
  const worst = worstDrop(reached);

  return (
    <AdminLayout activeTab="room-steps">
      <PageHeader
        title="방 안 단계"
        description="방에 들어온 사람이 방 안 어느 단계에서 나가는지 봐요. 빨간 줄이 가장 많이 빠지는 곳이에요."
        actions={<PeriodBar onReload={reload} loading={loading} />}
      />

      <div className="mb-4 flex flex-wrap items-center gap-2 rounded-xl border bg-card p-4">
        <span className="text-[12.5px] font-semibold text-muted-foreground">방</span>
        <select className={selectCls} value={rooms.some((r) => r.slug === slug) ? slug : ""} onChange={(e) => { setSlug(e.target.value); setTyped(e.target.value); }}>
          <option value="">{rooms.length ? "방 고르기" : "이 기간에 방 기록이 없어요"}</option>
          {rooms.map((r) => <option key={r.slug} value={r.slug}>{r.name}{r.visitors != null ? `, ${r.visitors}명` : ""}</option>)}
        </select>

        <span className="ml-3 text-[12.5px] font-semibold text-muted-foreground">나눠 보기</span>
        <FilterChips value={by} onChange={setBy} options={BY} />
      </div>

      <ErrorBox error={error} onRetry={reload} />
      {!slug && <EmptyBox>방을 골라 주세요.</EmptyBox>}

      {slug && (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-5">
          <Panel className="xl:col-span-3" title={productName(slug)} sub={periodLabel(p)}
            right={<button type="button" className="text-[12.5px] text-gold hover:underline" onClick={() => navigate(`/app/funnel?by=source&slug=${encodeURIComponent(slug)}`)}>이 방의 결제 퍼널</button>}>
            {data ? <FunnelBars steps={steps.map((s) => ({ key: s.step, label: s.label, count: num(s.reached) }))} /> : <EmptyBox loading={loading}>{error ? "불러오지 못했어요." : undefined}</EmptyBox>}
          </Panel>
          <Panel className="xl:col-span-2" title="단계마다 나간 사람">
            {steps.length === 0 ? <EmptyBox loading={loading}>{data ? "이 방의 단계 기록이 없어요." : undefined}</EmptyBox> : (
              <table className="w-full text-[13px]">
                <thead className="text-[12px] text-muted-foreground">
                  <tr className="border-b">
                    <th className="py-2 text-left font-semibold">단계</th>
                    <th className="py-2 text-right font-semibold">닿음</th>
                    <th className="py-2 text-right font-semibold">처음 대비</th>
                    <th className="py-2 text-right font-semibold">여기서 나감</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {steps.map((s, i) => (
                    <tr key={s.step} className={cn(i === worst && "bg-destructive/[0.06]")}>
                      <td className="py-1.5 pr-2" title={s.step}><span className="mr-1.5 text-[11px] text-muted-foreground tnum">{i + 1}</span>{s.label}</td>
                      <td className="py-1.5 text-right tnum font-semibold">{fmtNum(s.reached)}</td>
                      <td className="py-1.5 text-right tnum text-muted-foreground">{i === 0 ? "100%" : pct(s.reached, first)}</td>
                      <td className={cn("py-1.5 text-right tnum", i === worst ? "font-semibold text-destructive" : "")}>
                        {fmtNum(s.leftHere)} <span className="text-[11px] text-muted-foreground">{pct(s.leftHere, s.reached)}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Panel>

          {by && data?.rows && (
            <Panel className="xl:col-span-5" title={`${BY.find((b) => b.value === by)?.label}별`} sub="작은 % 는 앞 단계 대비 남은 비율">
              {data.rows.length === 0 ? <EmptyBox>기록이 없어요.</EmptyBox> : (
                <div className="-mx-4 overflow-x-auto">
                  <table className="w-full min-w-[720px] text-[13px]">
                    <thead className="bg-muted/50 text-[12px] text-muted-foreground">
                      <tr>
                        <th className="px-4 py-2.5 text-left font-semibold">구분</th>
                        {steps.map((s) => <th key={s.step} className="whitespace-nowrap px-2.5 py-2.5 text-right font-semibold">{s.label || s.step}</th>)}
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {[...data.rows].sort((a, b) => num(b.reached[steps[0]?.i ?? 0]) - num(a.reached[steps[0]?.i ?? 0])).map((r) => {
                        const c = steps.map((s) => num(r.reached[s.i]));
                        const w = worstDrop(c);
                        return (
                          <tr key={r.group ?? "null"}>
                            <td className="max-w-[240px] truncate px-4 py-2 font-medium">{groupName(r.group, r.label)}</td>
                            {c.map((v, i) => <td key={i} className="px-2.5 py-2 text-right"><StepCell value={v} prev={i > 0 ? c[i - 1] : null} worst={i === w && c[i - 1] > v} /></td>)}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </Panel>
          )}
        </div>
      )}
    </AdminLayout>
  );
}
