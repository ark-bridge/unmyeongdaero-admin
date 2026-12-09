import { useState } from "react";
import { Pencil } from "lucide-react";
import { DrawerFrame, LinkText, MiniTable, SubTitle } from "@/components/admin/drawer-host";
import { EmptyBox, ErrorBox, MiniStats, StatusBadge } from "@/components/admin/kit";
import { BarTrend } from "@/components/admin/charts";
import { FunnelBars, PeriodBar } from "@/components/admin/track-kit";
import ProductEditDialog from "@/components/admin/ProductEditDialog";
import { Button } from "@/components/ui/button";
import { useApi } from "@/hooks/use-api";
import { notifyChanged, openDrawer } from "@/lib/drawer-store";
import { fmtDate, fmtDateTime, fmtNum, fmtWon, num, pct, qs } from "@/lib/format";
import { attrValue, productThumb } from "@/lib/labels";
import { usePeriod } from "@/lib/period";
import { ORDER_STATUS } from "@/services/common";
import { READING_STATUS } from "@/services/readings";
import type { Product } from "@/services/catalog";

const STATUS: Record<string, { label: string; tone: "success" | "neutral" | "warning" }> = {
  active: { label: "판매 중", tone: "success" },
  testing: { label: "시험 중", tone: "warning" },
  hidden: { label: "숨김", tone: "neutral" },
};
const DELIVERY: Record<string, string> = { REPORT: "결과지", CLIENT: "화면에서 바로", IMAGE: "그림", PHOTO: "사진", ONELINE: "화면에서 바로" };

type Opt = { id?: string; label?: string; price?: number };
interface Detail {
  product: Product & { options?: Opt[] | null; regDate?: string; deliveryKind?: string; needsPartner?: unknown };
  period: { from: string; to: string };
  summary: { orders: number; buyers: number; revenue: number; refunds: number; refundAmount: number; couponOrders: number; avgPaid: number };
  total: { orders: number; revenue: number };
  tiers: { tier: string; orders: number; revenue: number }[];
  days: { date: string; orders: number; revenue: number }[];
  funnel: { key: string; label: string; people: number }[];
  sources: { from: string; section: string; orders: number; revenue: number }[];
  readings: { status: string; count: number }[];
  reviews: { count: number; avg: number; latest: { id: string; rating: number; body: string; displayName?: string; nickname?: string; userIdx?: number; hidden?: unknown; at: string }[] };
  recent: { orderNo: string; status: string; userIdx?: number; nickname?: string; tier?: string | null; paidPrice: number; payAmount: number; couponDiscount: number; paidAt?: string | null; at: string; refundedAt?: string | null }[];
}

/** 상품 서랍 - GET /products/{slug}/detail. 팔린 것, 환불, 들어와서 결제까지, 어디서 왔나, 결과지 상태, 후기, 최근 주문 */
export default function ProductDrawer({ slug }: { slug: string }) {
  const [p] = usePeriod();
  const d = useApi<Detail>(`/products/${encodeURIComponent(slug)}/detail${qs({ from: p.from, to: p.to })}`);
  const [edit, setEdit] = useState(false);
  const x = d.data;
  const prod = x?.product;
  const s = prod ? STATUS[String(prod.status).toLowerCase()] : null;
  const opts = (Array.isArray(prod?.options) ? prod!.options : []) as Opt[];
  const tierName = (id?: string | null) => (!id ? "한 가지" : opts.find((o) => o.id === id)?.label ?? id);
  const thumb = productThumb(slug);
  const sm = x?.summary;

  return (
    <DrawerFrame
      title={<span className="flex items-center gap-2">{prod?.name ?? slug}{s && <StatusBadge tone={s.tone}>{s.label}</StatusBadge>}</span>}
      description={prod ? `코드 ${slug}, ${DELIVERY[String(prod.deliveryKind)] ?? prod.deliveryKind ?? "-"}, 순서 ${prod.sort ?? "-"}, 고친 때 ${fmtDate(prod.updtDate)}` : `상품 ${slug}`}
      footer={prod ? <Button variant="outline" size="sm" onClick={() => setEdit(true)}><Pencil className="mr-1 h-4 w-4" />이름, 가격, 상태 고치기</Button> : undefined}
    >
      {prod && (
        <div className="mb-4 flex gap-3 rounded-lg border bg-card p-3">
          {thumb && <img src={thumb} alt="" className="h-20 w-20 shrink-0 rounded-md object-cover" />}
          <div className="min-w-0 flex-1 text-[12.5px]">
            <div className="tnum text-[18px] font-bold text-primary">{fmtWon(prod.price)}</div>
            {opts.length > 0 && (
              <div className="mt-1 space-y-0.5">
                {opts.map((o, i) => <div key={o.id ?? i} className="flex justify-between gap-2"><span className="text-muted-foreground">{o.label ?? o.id}</span><span className="tnum font-medium">{fmtWon(o.price)}</span></div>)}
              </div>
            )}
            <div className="mt-1.5 text-muted-foreground">
              처음부터 지금까지 <b className="tnum text-foreground">{fmtNum(x?.total.orders)}건</b>, <b className="tnum text-foreground">{fmtWon(x?.total.revenue)}</b>
            </div>
          </div>
        </div>
      )}

      <div className="mb-3 flex justify-end"><PeriodBar /></div>
      <ErrorBox error={d.error} onRetry={d.reload} />
      {!x ? !d.error && <EmptyBox loading={d.loading} /> : (
        <>
          <MiniStats items={[
            { label: "결제 주문", value: `${fmtNum(sm!.orders)}건`, sub: `산 사람 ${fmtNum(sm!.buyers)}명` },
            { label: "매출(환불 뺌)", value: fmtWon(sm!.revenue), sub: `한 건 평균 ${fmtWon(sm!.avgPaid)}` },
            { label: "환불", value: `${fmtNum(sm!.refunds)}건`, sub: fmtWon(sm!.refundAmount) },
            { label: "쿠폰 쓴 주문", value: `${fmtNum(sm!.couponOrders)}건`, sub: `결제의 ${pct(sm!.couponOrders, sm!.orders)}` },
          ]} />

          <SubTitle>들어와서 결제까지 (사람 수)</SubTitle>
          <div className="rounded-lg border bg-card p-3">
            <FunnelBars steps={x.funnel.map((f) => ({ key: f.key, label: f.label, count: num(f.people) }))} revenue={sm!.revenue} />
          </div>

          {x.tiers.length > 0 && (
            <>
              <SubTitle>무엇으로 샀나</SubTitle>
              <MiniTable rows={x.tiers} cols={[
                { h: "종류", c: (t) => tierName(t.tier) },
                { h: "주문", right: true, c: (t) => `${fmtNum(t.orders)}건` },
                { h: "매출", right: true, c: (t) => fmtWon(t.revenue) },
              ]} />
            </>
          )}

          <SubTitle>날짜별 매출</SubTitle>
          {x.days.length > 1 && (
            <div className="mb-2 rounded-lg border bg-card p-3">
              <BarTrend data={x.days.map((r) => ({ date: r.date, value: num(r.revenue) }))} height={120} label="매출" fmt={(v) => fmtWon(v)} />
            </div>
          )}
          <MiniTable rows={[...x.days].reverse()} empty="이 기간에 결제가 없어요." cols={[
            { h: "날짜", c: (r) => r.date },
            { h: "주문", right: true, c: (r) => `${fmtNum(r.orders)}건` },
            { h: "매출", right: true, c: (r) => fmtWon(r.revenue) },
          ]} />

          <SubTitle>산 사람이 들어온 곳 (마지막 유입)</SubTitle>
          <MiniTable rows={x.sources} empty="이 기간에 결제가 없어요." cols={[
            { h: "어디서", c: (r) => (r.from === "direct" ? "바로 들어옴" : attrValue("place_from", r.from) === r.from ? attrValue("source", r.from) : attrValue("place_from", r.from)) },
            { h: "자리", c: (r) => (r.section ? attrValue("place_section", r.section) : "-") },
            { h: "주문", right: true, c: (r) => `${fmtNum(r.orders)}건` },
            { h: "매출", right: true, c: (r) => fmtWon(r.revenue) },
          ]} />

          {x.readings.length > 0 && (
            <>
              <SubTitle>결과지 만들기 상태</SubTitle>
              <div className="flex flex-wrap gap-2">
                {x.readings.map((r) => {
                  const st = READING_STATUS[String(r.status)];
                  return (
                    <button key={r.status} type="button" onClick={() => window.location.assign(`/app/readings?status=${encodeURIComponent(r.status)}`)}
                      className="inline-flex items-center gap-1.5 rounded-lg border bg-card px-3 py-2 text-[12.5px] hover:bg-accent/40">
                      {st ? <StatusBadge tone={st.tone} dot>{st.label}</StatusBadge> : r.status}
                      <b className="tnum">{fmtNum(r.count)}</b>
                    </button>
                  );
                })}
              </div>
            </>
          )}

          <SubTitle>후기 {fmtNum(x.reviews.count)}개{x.reviews.count ? `, 평균 ★ ${Number(x.reviews.avg).toFixed(1)}` : ""}</SubTitle>
          <MiniTable rows={x.reviews.latest} empty="아직 후기가 없어요." cols={[
            { h: "별점", c: (r) => `★ ${r.rating}` },
            { h: "내용", c: (r) => <span className="line-clamp-2">{r.body}</span> },
            { h: "회원", c: (r) => (r.userIdx ? <LinkText onClick={() => openDrawer("user", r.userIdx!)}>{r.nickname ?? r.displayName ?? `#${r.userIdx}`}</LinkText> : r.displayName ?? "-") },
            { h: "때", c: (r) => fmtDate(r.at) },
          ]} />

          <SubTitle>최근 주문</SubTitle>
          <MiniTable rows={x.recent} empty="아직 주문이 없어요." onRow={(o) => openDrawer("order", o.orderNo)} cols={[
            { h: "주문", c: (o) => <LinkText onClick={() => openDrawer("order", o.orderNo)}>{o.orderNo}</LinkText> },
            { h: "회원", c: (o) => (o.userIdx ? <LinkText onClick={() => openDrawer("user", o.userIdx!)}>{o.nickname ?? `#${o.userIdx}`}</LinkText> : "-") },
            { h: "종류", c: (o) => tierName(o.tier) },
            { h: "상태", c: (o) => { const st = ORDER_STATUS[String(o.status)]; return st ? <StatusBadge tone={st.tone}>{st.label}</StatusBadge> : o.status; } },
            { h: "금액", right: true, c: (o) => <>{fmtWon(o.payAmount)}{num(o.couponDiscount) > 0 && <span className="ml-1 text-[11px] text-muted-foreground">쿠폰 -{fmtNum(o.couponDiscount)}</span>}</> },
            { h: "때", c: (o) => fmtDateTime(o.paidAt ?? o.at) },
          ]} />
        </>
      )}

      <ProductEditDialog product={edit ? (prod ?? null) : null} onClose={() => setEdit(false)} onSaved={() => { d.reload(); notifyChanged(); }} />
    </DrawerFrame>
  );
}
