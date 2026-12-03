import { useState } from "react";
import { Undo2 } from "lucide-react";
import { toast } from "sonner";
import { DrawerFrame, LinkText, MiniTable, SubTitle } from "@/components/admin/drawer-host";
import { ConfirmDialog, EmptyBox, ErrorBox, Field, StatusBadge } from "@/components/admin/kit";
import { AttrBlock } from "@/components/admin/track-kit";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useApi, errorText } from "@/hooks/use-api";
import { notifyChanged, openDrawer } from "@/lib/drawer-store";
import { fmtDateTime, fmtWon, num } from "@/lib/format";
import { ORDER_STATUS, PAY_METHOD } from "@/services/common";
import { ordersApi, type OrderDetail, type OrderItem } from "@/services/orders";
import { READING_STATUS } from "@/services/readings";

/** 주문 서랍 - GET /orders/{orderNo}, 환불은 확인 창 */
export default function OrderDrawer({ orderNo }: { orderNo: string }) {
  const { data, loading, error, reload } = useApi<OrderDetail>(`/orders/${encodeURIComponent(orderNo)}`);
  const [refundOpen, setRefundOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  const o = (data?.order ?? (data as OrderDetail["order"])) || undefined;
  const st = ORDER_STATUS[String(o?.status ?? "")];
  const userIdx = o?.userIdx ?? data?.user?.userIdx;
  const userName = o?.userName ?? data?.user?.name ?? data?.user?.nickname;
  const first = data?.attribution?.first ?? data?.attrFirst;
  const last = data?.attribution?.last ?? data?.attrLast;
  const canRefund = o?.status === "PAID" || o?.status === "PARTIAL_REFUNDED";
  const isPg = o?.method && !["MOCK", "FREE_COUPON"].includes(String(o.method));
  const items: OrderItem[] = data?.items ?? (o?.items ?? []).map((s) => ({ slug: s }));
  const readingRows = data?.readings ?? items.filter((i) => i.readingId != null).map((i) => ({ id: i.readingId, slug: i.slug, status: i.readingStatus, chapterDone: i.chapterDone, chapterTotal: i.chapterTotal }));
  const discount = num(o?.couponDiscount ?? o?.discountAmount ?? o?.couponAmount);
  const bundle = num(o?.bundleDiscount);

  const refund = async () => {
    setBusy(true);
    try {
      await ordersApi.refund(orderNo, reason.trim());
      toast.success("환불 처리했어요");
      setRefundOpen(false);
      setReason("");
      reload();
      notifyChanged();
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <DrawerFrame
      title={<span className="flex items-center gap-2">주문 {orderNo}{st && <StatusBadge tone={st.tone}>{st.label}</StatusBadge>}</span>}
      description={o ? `${fmtWon(o.payAmount)}, ${PAY_METHOD[String(o.method)] ?? o.method ?? "-"}, ${fmtDateTime(o.paidAt ?? o.regDate)}` : undefined}
      footer={canRefund ? <Button variant="outline" size="sm" className="text-destructive" onClick={() => setRefundOpen(true)}><Undo2 className="mr-1 h-4 w-4" />환불</Button> : undefined}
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
            {o?.refundedAt && <Field label="환불">{fmtDateTime(o.refundedAt)}{o.refundAmount ? ` ${fmtWon(o.refundAmount)}` : ""}{o.refundReason ? `, 사유: ${o.refundReason}` : ""}</Field>}
          </div>

          <SubTitle>담은 상품</SubTitle>
          <MiniTable rows={items} empty="상품 정보가 없어요." cols={[
            { h: "상품", c: (i) => <div><div>{i.title ?? i.name ?? i.productName ?? i.slug ?? "-"}</div>{i.sub && <div className="text-[11px] text-muted-foreground">{i.sub}</div>}</div> },
            { h: "코드", c: (i) => <span className="text-muted-foreground">{i.slug ?? "-"}</span> },
            { h: "결과", c: (i) => (i.readCompleteAt ? <StatusBadge tone="success">끝까지 읽음</StatusBadge> : i.firstOpenedAt ? <StatusBadge tone="info">열어 봄</StatusBadge> : i.deliveryStatus ? <span className="text-[12px] text-muted-foreground">{i.deliveryStatus}</span> : "-") },
            { h: "금액", right: true, c: (i) => (i.paidPrice ?? i.price ?? i.amount) != null ? fmtWon(i.paidPrice ?? i.price ?? i.amount) : "-" },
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
            { h: "상품", c: (r) => r.slug ?? "-" },
            { h: "상태", c: (r) => { const s = READING_STATUS[String(r.status)]; return s ? <StatusBadge tone={s.tone}>{s.label}</StatusBadge> : r.status ?? "-"; } },
            { h: "장", right: true, c: (r) => (r.chapterTotal != null ? `${num(r.chapterDone)}/${r.chapterTotal}` : "-") },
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
        title="이 주문을 환불할까요?"
        description={isPg
          ? "카드 결제 환불은 아직 서버에 붙지 않았어요. 서버가 거절하면 결제사 관리 화면에서 먼저 취소해 주세요."
          : "시험 결제, 무료 쿠폰 주문은 상태만 환불로 바뀌어요. 결과지는 더 못 봐요."}
        confirmText="환불하기"
        danger
        busy={busy}
        confirmDisabled={reason.trim().length < 2}
        onConfirm={refund}
      >
        <div className="mb-2 rounded-md bg-muted px-3 py-2 text-[12.5px]">{orderNo}, <b className="tnum">{fmtWon(o?.payAmount)}</b></div>
        <Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="환불 사유 (2자 이상)" rows={3} />
      </ConfirmDialog>
    </DrawerFrame>
  );
}
