import { useEffect, useState } from "react";
import AdminLayout from "@/components/admin/AdminLayout";
import { LinkText } from "@/components/admin/drawer-host";
import { DataTable, FilterChips, PageHeader, ProductName, SearchInput, StatTile, StatusBadge, selectCls, useDebounced, type Column } from "@/components/admin/kit";
import { ProductSelect } from "@/components/admin/ProductSelect";
import { attrValue, sourceName } from "@/lib/labels";
import { PeriodBar } from "@/components/admin/track-kit";
import { M2netModeBanner, useM2netStatus } from "@/components/admin/m2net-kit";
import { useAdminList } from "@/hooks/use-admin-list";
import { DRAWER_CHANGED, openDrawer } from "@/lib/drawer-store";
import { fmtDateTime, fmtNum, fmtWon, maskName, num, truthy } from "@/lib/format";
import { usePeriod } from "@/lib/period";
import { ORDER_STATUS, PAY_METHOD, PAY_METHOD_FILTER, isRealPay } from "@/services/common";
import { groupName } from "@/services/track";
import type { OrderRow } from "@/services/orders";

type Status = "" | "PAID" | "PARTIAL_REFUNDED" | "REFUNDED" | "CREATED" | "CANCELED";

type Method = "" | (typeof PAY_METHOD_FILTER)[number];

/** 결제 방법 표시 - 엠투넷(실제 돈)과 가짜 결제를 한눈에 */
function MethodBadge({ method, provider }: { method?: string; provider?: string }) {
  if (isRealPay(method, provider)) return <StatusBadge tone="info">엠투넷</StatusBadge>;
  if (method === "MOCK") return <StatusBadge tone="neutral">가짜 결제</StatusBadge>;
  if (method === "FREE_COUPON") return <StatusBadge tone="primary">무료 쿠폰</StatusBadge>;
  return <span className="text-muted-foreground">{PAY_METHOD[String(method)] ?? method ?? "-"}</span>;
}

/** 결제(7절) - 주문 목록, 줄을 누르면 주문 서랍(환불은 거기서) */
export default function OrdersPage() {
  const [p] = usePeriod();
  const [status, setStatus] = useState<Status>("PAID");
  const [method, setMethod] = useState<Method>("");
  const m2 = useM2netStatus();
  const [slug, setSlug] = useState("");
  const [q, setQ] = useState("");
  const dq = useDebounced(q.trim(), 300);
  const dslug = useDebounced(slug.trim(), 400);
  const list = useAdminList<OrderRow>("/orders", { status, method, slug: dslug, q: dq, from: p.from, to: p.to, size: 30 }, [status, method, dslug, dq, p.from, p.to]);
  useEffect(() => {
    const on = () => list.reload();
    window.addEventListener(DRAWER_CHANGED, on);
    return () => window.removeEventListener(DRAWER_CHANGED, on);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pageSum = list.items.reduce((a, o) => a + num(o.payAmount), 0);
  const loaded = !list.loading && !list.error;

  const cols: Column<OrderRow>[] = [
    { key: "no", header: "주문번호", cell: (r) => <span className="font-mono text-[12px]">{r.orderNo}</span> },
    { key: "user", header: "회원", cell: (r) => (r.userIdx ? <LinkText onClick={() => openDrawer("user", r.userIdx!, { fresh: true })}>{maskName(r.userName)} #{r.userIdx}</LinkText> : "-") },
    { key: "items", header: "상품", cell: (r) => <ProductName slugs={r.items} className="max-w-[220px]" /> },
    {
      key: "amount", header: "금액", align: "right", cell: (r) => {
        const cd = num(r.couponDiscount), bd = num(r.bundleDiscount), ra = num(r.refundAmount);
        return (
          <div className="leading-tight">
            <div className="tnum font-semibold">{fmtWon(r.payAmount)}</div>
            {(cd > 0 || bd > 0) && <div className="tnum text-[11px] text-muted-foreground"><s>{fmtWon(r.listAmount)}</s>{cd > 0 && <span className="ml-1 text-primary">쿠폰 -{fmtNum(cd)}</span>}{bd > 0 && <span className="ml-1">묶음 -{fmtNum(bd)}</span>}</div>}
            {ra > 0 && <div className="tnum text-[11px] text-destructive">환불 {fmtWon(ra)}</div>}
          </div>
        );
      },
    },
    {
      key: "status", header: "상태",
      cell: (r) => {
        const s = ORDER_STATUS[String(r.status)];
        return (
          <span className="inline-flex flex-wrap items-center gap-1">
            {s ? <StatusBadge tone={s.tone}>{s.label}</StatusBadge> : r.status}
            {truthy(r.needsRefund) || num(r.needsRefund) > 0 ? <StatusBadge tone="danger" dot>환불 필요</StatusBadge> : null}
          </span>
        );
      },
    },
    { key: "method", header: "방법", hideBelow: "md", cell: (r) => <MethodBadge method={r.method} provider={r.provider} /> },
    {
      key: "src", header: "들어온 길", hideBelow: "md",
      cell: (r) => (
        <div className="text-[12.5px] leading-tight">
          <div>{r.source ? sourceName(r.source) : groupName(r.source)}{r.campaign ? <span className="text-muted-foreground">, {attrValue("campaign", r.campaign)}</span> : null}</div>
          {r.link && <LinkText onClick={() => openDrawer("link", r.link!, { fresh: true })}><span className="text-[11.5px]">링크 {r.link}</span></LinkText>}
          {r.shareId && <LinkText onClick={() => openDrawer("share", r.shareId!, { fresh: true })}><span className="ml-1 text-[11.5px]">공유 {r.shareId}</span></LinkText>}
        </div>
      ),
    },
    { key: "at", header: "결제한 때", cell: (r) => <span className="text-muted-foreground">{fmtDateTime(r.paidAt ?? r.regDate)}</span> },
  ];

  return (
    <AdminLayout activeTab="orders">
      <PageHeader title="결제" count={list.error ? null : list.total} description="줄을 누르면 주문 상세와 들어온 길, 결과지 상태가 보여요. 환불도 거기서 해요."
        actions={<PeriodBar onReload={list.reload} loading={list.loading} />} />
      <M2netModeBanner status={m2.status} />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-3">
        <StatTile label="이 조건의 주문" value={loaded ? `${fmtNum(list.total)}건` : "–"} />
        <StatTile label="이 쪽 금액 합" value={loaded ? fmtWon(pageSum) : "–"} sub="지금 보이는 줄만 더한 값" />
        <StatTile label="주문 1건당" value={loaded && list.items.length ? fmtWon(Math.round(pageSum / list.items.length)) : "–"} />
      </div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <FilterChips value={status} onChange={setStatus} options={[
          { value: "", label: "전체" }, { value: "PAID", label: "결제 완료" }, { value: "PARTIAL_REFUNDED", label: "부분 환불" },
          { value: "REFUNDED", label: "환불" }, { value: "CREATED", label: "결제 전" }, { value: "CANCELED", label: "취소" },
        ]} />
        <div className="flex flex-wrap gap-2">
          <select className={selectCls} value={method} onChange={(e) => setMethod(e.target.value as Method)} aria-label="결제 방법">
            <option value="">결제 방법 전체</option>
            {PAY_METHOD_FILTER.map((k) => <option key={k} value={k}>{k === "PG" ? "엠투넷(실제 결제)" : PAY_METHOD[k]}</option>)}
          </select>
          <ProductSelect value={slug} onChange={setSlug} />
          <SearchInput value={q} onChange={setQ} placeholder="주문번호, 회원" className="w-56" />
        </div>
      </div>
      <DataTable columns={cols} rows={list.items} rowKey={(r) => r.orderNo} loading={list.loading} error={list.error}
        empty="조건에 맞는 주문이 없어요."
        rowClassName={(r) => (truthy(r.needsRefund) || num(r.needsRefund) > 0 ? "bg-destructive/5" : undefined)}
        onRowClick={(r) => openDrawer("order", r.orderNo, { fresh: true })}
        page={list.page} totalPages={list.totalPages} total={list.total} onPage={list.setPage} />
    </AdminLayout>
  );
}
