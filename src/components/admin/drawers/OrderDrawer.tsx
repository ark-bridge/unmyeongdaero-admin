import { useMemo, useState } from "react";
import { AlertTriangle, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { DrawerFrame, LinkText, MiniTable, SubTitle } from "@/components/admin/drawer-host";
import { ConfirmDialog, CopyButton, EmptyBox, ErrorBox, Field, StatusBadge, ProductName } from "@/components/admin/kit";
import { AttrBlock } from "@/components/admin/track-kit";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/components/ui/utils";
import { useApi, errorText } from "@/hooks/use-api";
import { notifyChanged, openDrawer } from "@/lib/drawer-store";
import { fmtDateTime, fmtWon, num, truthy } from "@/lib/format";
import { navigate } from "@/lib/nav";
import { ORDER_STATUS, PAY_METHOD, fmtKst, isRealPay, kstToDate } from "@/services/common";
import { EVENT_STATUS, eventAt, eventError, eventId, eventStatus } from "@/services/m2net";
import { ordersApi, type OrderDetail, type OrderItem } from "@/services/orders";
import { openCustomerView } from "@/lib/customer-view";
import { READING_STATUS } from "@/services/readings";

/** 엠투넷이 알려 주는 결제 수단 이름 */
const PG_METHOD: Record<string, string> = { CARD: "신용카드", card: "신용카드", BANK: "계좌이체", VBANK: "가상계좌", PHONE: "휴대폰", MOBILE: "휴대폰" };
const PROVIDER: Record<string, string> = { M2NET: "엠투넷(KCP)", MOCK: "가짜 결제", FREE_COUPON: "무료 쿠폰" };

const itemPrice = (i: OrderItem) => i.paidPrice ?? i.price ?? i.amount;
const itemName = (i: OrderItem) => i.title ?? i.name ?? i.productName ?? i.slug ?? "-";
const itemRefunded = (i: OrderItem) => ["REFUNDED", "CANCELED", "CANCELLED"].includes(String(i.status ?? "").toUpperCase());

type Step = "form" | "confirm";

/** 주문 서랍 - GET /orders/{orderNo}. 환불은 전액 또는 상품 골라서, 사유, 마지막 확인 두 단계 */
export default function OrderDrawer({ orderNo }: { orderNo: string }) {
  const { data, loading, error, reload } = useApi<OrderDetail>(`/orders/${encodeURIComponent(orderNo)}`);
  const [refundOpen, setRefundOpen] = useState(false);
  const [step, setStep] = useState<Step>("form");
  const [mode, setMode] = useState<"all" | "items">("all");
  const [picked, setPicked] = useState<number[]>([]);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [refundErr, setRefundErr] = useState<string | null>(null);

  const o = (data?.order ?? (data as OrderDetail["order"])) || undefined;
  const pay = data?.payment ?? null;
  const st = ORDER_STATUS[String(o?.status ?? "")];
  const userIdx = o?.userIdx ?? data?.user?.userIdx;
  const userName = o?.userName ?? data?.user?.name ?? data?.user?.nickname;
  const first = data?.attribution?.first ?? data?.attrFirst;
  const last = data?.attribution?.last ?? data?.attrLast;
  const canRefund = o?.status === "PAID" || o?.status === "PARTIAL_REFUNDED";
  const isPg = isRealPay(o?.method, pay?.provider);
  const items: OrderItem[] = data?.items ?? (o?.items ?? []).map((s) => ({ slug: s }));
  const readingRows = data?.readings ?? items.filter((i) => i.readingId != null).map((i) => ({ id: i.readingId, slug: i.slug, status: i.readingStatus, chapterDone: i.chapterDone, chapterTotal: i.chapterTotal }));
  const discount = num(o?.couponDiscount ?? o?.discountAmount ?? o?.couponAmount);
  const bundle = num(o?.bundleDiscount);

  // 환불 금액과 취소 가능 기한(엠투넷은 결제일 7일 안만 취소)
  const refundedSoFar = num(pay?.refundAmount ?? o?.refundAmount);
  const refundedAt = pay?.refundedAt ?? o?.refundedAt;
  const remaining = Math.max(0, num(o?.payAmount) - refundedSoFar);
  const until = useMemo(() => {
    const u = kstToDate(pay?.cancelableUntil);
    if (u) return u;
    const p = kstToDate(o?.paidAt);
    return p ? new Date(p.getTime() + 7 * 24 * 3600 * 1000) : null;
  }, [pay?.cancelableUntil, o?.paidAt]);
  const pgExpired = isPg && !!until && Date.now() > until.getTime();
  const daysLeft = until ? Math.ceil((until.getTime() - Date.now()) / (24 * 3600 * 1000)) : null;

  const pickable = items.filter((i) => i.itemIdx != null && !itemRefunded(i));
  const pickedSum = pickable.filter((i) => picked.includes(i.itemIdx!)).reduce((a, i) => a + num(itemPrice(i)), 0);
  const amount = mode === "all" ? remaining : pickedSum;
  const formOk = reason.trim().length >= 2 && (mode === "all" ? remaining > 0 : picked.length > 0);

  const openRefund = () => {
    setStep("form");
    setMode("all");
    setPicked([]);
    setReason("");
    setRefundErr(null);
    setRefundOpen(true);
  };
  const togglePick = (id: number) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  const refund = async () => {
    setBusy(true);
    setRefundErr(null);
    try {
      const res = await ordersApi.refund(orderNo, mode === "all" ? { reason: reason.trim() } : { reason: reason.trim(), itemIds: picked });
      const done = res?.refundAmount ?? res?.amount ?? amount;
      toast.success(`${fmtWon(done)} 환불했어요${isPg ? ". 엠투넷 카드 취소도 끝났어요" : ""}`);
      setRefundOpen(false);
      reload();
      notifyChanged();
    } catch (e) {
      const msg = errorText(e);
      setRefundErr(msg);
      setStep("form");
      toast.error(msg);
      // 서버가 일부라도 바꿨을 수 있으니 상세는 다시 읽는다
      reload();
    } finally {
      setBusy(false);
    }
  };

  const events = pay?.events ?? [];

  return (
    <DrawerFrame
      title={<span className="flex items-center gap-2">주문 {orderNo}{st && <StatusBadge tone={st.tone}>{st.label}</StatusBadge>}</span>}
      description={o ? `${fmtWon(o.payAmount)}, ${PAY_METHOD[String(o.method)] ?? o.method ?? "-"}, ${fmtDateTime(o.paidAt ?? o.regDate)}` : undefined}
      footer={canRefund ? (
        <>
          {pgExpired && <span className="mr-auto text-[12px] text-muted-foreground">결제한 지 7일이 지나 여기서는 카드 취소를 못 해요</span>}
          <Button variant="outline" size="sm" className="text-destructive" disabled={pgExpired} onClick={openRefund}><Undo2 className="mr-1 h-4 w-4" />환불</Button>
        </>
      ) : undefined}
    >
      <ErrorBox error={error} onRetry={reload} />
      {!data && !error && <EmptyBox loading={loading} />}
      {data && (
        <>
          <div className="rounded-lg border bg-card px-4 py-1">
            <Field label="회원">{userIdx ? <LinkText onClick={() => openDrawer("user", userIdx)}>{userName ?? "이름 없음"} #{userIdx}</LinkText> : "-"}</Field>
            <Field label="결제 금액">
              <b className="tnum">{fmtWon(o?.payAmount)}</b>
              {num(o?.listAmount) > 0 && num(o?.listAmount) !== num(o?.payAmount) && <span className="ml-2 tnum text-muted-foreground">정가 {fmtWon(o?.listAmount)}</span>}
            </Field>
            {bundle > 0 && <Field label="묶음 할인">{fmtWon(bundle)}</Field>}
            {discount > 0 && <Field label="쿠폰 할인">{fmtWon(discount)}</Field>}
            <Field label="결제 방법">{PAY_METHOD[String(o?.method)] ?? o?.method ?? "-"}</Field>
            <Field label="주문한 때">{fmtDateTime(o?.regDate)}</Field>
            <Field label="결제한 때">{fmtDateTime(o?.paidAt)}</Field>
            {o?.canceledAt && <Field label="취소">{fmtDateTime(String(o.canceledAt))}</Field>}
            {(refundedAt || refundedSoFar > 0) && (
              <Field label="환불">
                <span className="tnum">{refundedSoFar > 0 ? fmtWon(refundedSoFar) : ""}</span>
                {refundedAt && <span className="ml-1.5 text-muted-foreground">{fmtDateTime(refundedAt)}</span>}
                {o?.refundReason && <div className="text-[12px] text-muted-foreground">사유: {o.refundReason}</div>}
              </Field>
            )}
          </div>

          <SubTitle>결제사</SubTitle>
          {isPg ? (
            <div className="rounded-lg border bg-card px-4 py-1">
              <Field label="결제사">{PROVIDER[String(pay?.provider ?? "M2NET").toUpperCase()] ?? pay?.provider}</Field>
              <Field label="거래번호(TID)">
                {pay?.pgTid
                  ? <span className="flex items-center gap-2"><span className="break-all font-mono text-[12px]">{pay.pgTid}</span><CopyButton text={pay.pgTid} /></span>
                  : <span className="text-muted-foreground">아직 없어요(결제 알림 전)</span>}
              </Field>
              <Field label="엠투넷 주문번호"><span className="font-mono text-[12px]">{orderNo}</span></Field>
              <Field label="결제 방법">{pay?.method ? PG_METHOD[pay.method] ?? pay.method : "-"}</Field>
              <Field label="결제 시각">{fmtDateTime(o?.paidAt)}</Field>
              <Field label="환불 금액">{refundedSoFar > 0 ? <span className="tnum text-destructive">{fmtWon(refundedSoFar)}</span> : "없음"}</Field>
              {pay?.refundedAt && <Field label="환불 시각">{fmtDateTime(pay.refundedAt)}</Field>}
              <Field label="취소 가능 기한">
                {until ? <span className="tnum">{fmtKst(until)}</span> : "-"}
                {until && (pgExpired
                  ? <span className="ml-1.5"><StatusBadge tone="neutral">7일 지남</StatusBadge></span>
                  : <span className="ml-1.5"><StatusBadge tone="success">{daysLeft != null && daysLeft <= 1 ? "하루 안 남음" : `${daysLeft}일 남음`}</StatusBadge></span>)}
              </Field>
            </div>
          ) : (
            <div className="rounded-lg border bg-card px-4 py-1">
              <Field label="결제사">{o?.method === "FREE_COUPON" ? "없음(무료 쿠폰)" : "없음(가짜 결제)"}</Field>
              <Field label="환불">돈이 오가지 않은 주문이라 환불하면 상태만 바뀌어요.</Field>
            </div>
          )}
          {isPg && pgExpired && canRefund && (
            <div className="mt-2 flex items-start gap-2 rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-[12.5px]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
              <span>결제한 지 7일이 지나 엠투넷 카드 취소를 여기서 할 수 없어요. 엠투넷에 직접 취소를 요청해 주세요(거래번호와 주문번호를 알려 주면 돼요).</span>
            </div>
          )}

          {isPg && (
            <>
              <SubTitle right={<LinkText onClick={() => navigate("/app/m2net/events")}><span className="text-[12px]">결제 알림 전체</span></LinkText>}>엠투넷 알림</SubTitle>
              <MiniTable rows={events} empty="이 주문으로 받은 알림이 없어요." cols={[
                { h: "받은 때", c: (e) => <span className="tnum">{fmtDateTime(eventAt(e))}</span> },
                { h: "번호", c: (e) => <span className="tnum text-muted-foreground">#{eventId(e) ?? "-"}</span> },
                { h: "처리", c: (e) => { const s = EVENT_STATUS[eventStatus(e)]; return s ? <StatusBadge tone={s.tone}>{s.label}</StatusBadge> : eventStatus(e) || "-"; } },
                { h: "메모", c: (e) => <span className="line-clamp-1 text-[12px] text-muted-foreground">{eventError(e) ?? "-"}</span> },
              ]} />
            </>
          )}

          <SubTitle>담은 상품</SubTitle>
          <MiniTable rows={items} empty="상품 정보가 없어요." cols={[
            { h: "상품", c: (i) => (
              <div>
                <div className="flex flex-wrap items-center gap-1">{itemName(i)}
                  {truthy(i.needsRefund) && <StatusBadge tone="danger">환불 필요</StatusBadge>}
                  {itemRefunded(i) && <StatusBadge tone="neutral">환불됨</StatusBadge>}
                </div>
                {i.sub && <div className="text-[11px] text-muted-foreground">{i.sub}</div>}
              </div>
            ) },
            { h: "결과", c: (i) => (i.readCompleteAt ? <StatusBadge tone="success">끝까지 읽음</StatusBadge> : i.firstOpenedAt ? <StatusBadge tone="info">열어 봄</StatusBadge> : i.deliveryStatus ? <span className="text-[12px] text-muted-foreground">{i.deliveryStatus}</span> : "-") },
            { h: "금액", right: true, c: (i) => itemPrice(i) != null ? fmtWon(itemPrice(i)) : "-" },
          ]} />

          {data.coupon && (
            <>
              <SubTitle>쓴 쿠폰</SubTitle>
              <div className="rounded-lg border bg-card px-4 py-1">
                <Field label="쿠폰">{data.coupon.title ?? data.coupon.name ?? data.coupon.couponKey ?? data.coupon.code ?? "-"}</Field>
                <Field label="할인">{data.coupon.discountType === "PERCENT" ? `${data.coupon.discountValue}%` : fmtWon(data.coupon.discountValue ?? data.coupon.discount ?? data.coupon.amount ?? discount)}</Field>
              </div>
            </>
          )}

          <SubTitle>이 주문이 들어온 길</SubTitle>
          <AttrBlock first={first} last={last} />

          <SubTitle>결과지</SubTitle>
          <MiniTable rows={readingRows} empty="결과지가 아직 없어요." onRow={(r) => openDrawer("reading", String(r.id))} cols={[
            { h: "번호", c: (r) => String(r.id ?? "-") },
            { h: "상품", c: (r) => <ProductName slug={r.slug} /> },
            { h: "상태", c: (r) => { const s = READING_STATUS[String(r.status)]; return s ? <StatusBadge tone={s.tone}>{s.label}</StatusBadge> : r.status ?? "-"; } },
            { h: "장", right: true, c: (r) => (r.chapterTotal != null ? `${num(r.chapterDone)}/${r.chapterTotal}` : "-") },
            {
              h: "", right: true, c: (r) => r.id != null ? (
                <button type="button" className="text-[12px] font-semibold text-primary hover:underline" onClick={(e) => { e.stopPropagation(); openCustomerView(r.id!); }}>손님 화면</button>
              ) : null,
            },
          ]} />

          {!!data.adminLogs?.length && (
            <>
              <SubTitle>관리 기록</SubTitle>
              <MiniTable rows={data.adminLogs} cols={[
                { h: "때", c: (l) => fmtDateTime(l.at) },
                { h: "관리자", c: (l) => l.adminLoginId ?? "-" },
                { h: "한 일", c: (l) => l.action ?? "-" },
              ]} />
            </>
          )}
        </>
      )}

      <ConfirmDialog
        open={refundOpen}
        onClose={() => setRefundOpen(false)}
        title={step === "form" ? "이 주문을 환불할까요?" : `${fmtWon(amount)} 환불할까요?`}
        description={step === "form"
          ? (isPg
            ? "엠투넷 카드 결제예요. 환불하면 엠투넷 카드 취소로 처리돼요(결제일부터 7일 안만)."
            : "가짜 결제, 무료 쿠폰 주문은 돈이 오가지 않아 상태만 환불로 바뀌어요. 환불한 상품의 결과지는 더 못 봐요.")
          : "마지막 확인이에요. 되돌릴 수 없어요."}
        confirmText={step === "form" ? "다음" : "환불하기"}
        danger={step === "confirm"}
        busy={busy}
        confirmDisabled={!formOk}
        onConfirm={step === "form" ? () => { setRefundErr(null); setStep("confirm"); } : refund}
      >
        {refundErr && (
          <div className="mb-2 flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/5 px-3 py-2 text-[12.5px] text-destructive">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span><b>환불하지 못했어요.</b> {refundErr}</span>
          </div>
        )}
        {step === "form" ? (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              {(["all", "items"] as const).map((m) => (
                <button key={m} type="button" onClick={() => setMode(m)} disabled={m === "items" && pickable.length === 0}
                  className={cn("rounded-md border px-3 py-2 text-left text-[13px] disabled:opacity-50", mode === m ? "border-primary bg-primary/10 font-semibold" : "bg-card hover:bg-accent")}>
                  {m === "all" ? "전액 환불" : "상품 골라 환불"}
                  <div className="text-[11.5px] font-normal text-muted-foreground">{m === "all" ? `남은 금액 ${fmtWon(remaining)}` : `${pickable.length}개 중 고르기`}</div>
                </button>
              ))}
            </div>
            {mode === "items" && (
              <div className="rounded-md border">
                {pickable.map((i) => (
                  <label key={i.itemIdx} className="flex cursor-pointer items-center gap-2 border-b px-3 py-2 text-[13px] last:border-b-0 hover:bg-accent/50">
                    <input type="checkbox" className="h-4 w-4 accent-[var(--primary)]" checked={picked.includes(i.itemIdx!)} onChange={() => togglePick(i.itemIdx!)} />
                    <span className="min-w-0 flex-1">
                      <span className="line-clamp-1">{itemName(i)}</span>
                      {truthy(i.needsRefund) && <StatusBadge tone="danger">환불 필요</StatusBadge>}
                    </span>
                    <span className="tnum">{itemPrice(i) != null ? fmtWon(itemPrice(i)) : "-"}</span>
                  </label>
                ))}
                <div className="flex items-center justify-between bg-muted/50 px-3 py-2 text-[13px]">
                  <span className="text-muted-foreground">고른 {picked.length}개 합</span>
                  <b className="tnum">{fmtWon(pickedSum)}</b>
                </div>
              </div>
            )}
            {mode === "items" && (discount > 0 || bundle > 0) && (
              <p className="text-[12px] text-muted-foreground">할인이 있는 주문이라 실제 환불 금액은 서버가 다시 나눠 계산할 수 있어요.</p>
            )}
            <Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="환불 사유 (2자 이상, 꼭 적어 주세요)" rows={3} />
          </div>
        ) : (
          <div className="space-y-2 text-[13px]">
            <div className="rounded-md bg-muted px-3 py-2">
              <div className="flex justify-between"><span className="text-muted-foreground">주문</span><span className="font-mono text-[12px]">{orderNo}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">환불 범위</span><span>{mode === "all" ? "전액" : `상품 ${picked.length}개`}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">환불 금액</span><b className="tnum text-destructive">{fmtWon(amount)}</b></div>
              <div className="flex justify-between gap-3"><span className="shrink-0 text-muted-foreground">사유</span><span className="text-right">{reason.trim()}</span></div>
            </div>
            {isPg
              ? <p className="rounded-md border border-destructive/40 bg-destructive/5 px-3 py-2 font-semibold text-destructive">엠투넷 카드 취소가 바로 진행돼요.</p>
              : <p className="text-muted-foreground">돈이 오가지 않은 주문이라 상태만 바뀌어요.</p>}
            <button type="button" className="text-[12px] text-muted-foreground hover:underline" onClick={() => setStep("form")} disabled={busy}>고치러 돌아가기</button>
          </div>
        )}
      </ConfirmDialog>
    </DrawerFrame>
  );
}
