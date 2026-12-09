import { useState } from "react";
import { Eye, EyeOff, Star } from "lucide-react";
import { toast } from "sonner";
import { DrawerFrame, LinkText, MiniTable, SubTitle } from "@/components/admin/drawer-host";
import { ConfirmDialog, EmptyBox, ErrorBox, ProductName, StatusBadge } from "@/components/admin/kit";
import { Button } from "@/components/ui/button";
import { errorText, useApi } from "@/hooks/use-api";
import { notifyChanged, openDrawer } from "@/lib/drawer-store";
import { fmtDateTime, fmtWon, num, truthy } from "@/lib/format";
import { ORDER_STATUS } from "@/services/common";
import { catalogApi } from "@/services/catalog";

interface Detail {
  id: number; publicId?: string; userIdx?: number; userName?: string; displayName?: string; slug?: string; kind?: string;
  rating?: number; body?: string; hidden?: unknown; regDate?: string;
  itemPublicId?: string; itemTitle?: string; itemSub?: string; tier?: string | null; paidPrice?: number;
  firstOpenedAt?: string | null; readCompleteAt?: string | null;
  orderNo?: string | null; orderStatus?: string | null; payAmount?: number; paidAt?: string | null;
  rewardCouponId?: string | null;
  history?: { action: string; detail?: unknown; adminName?: string; at: string }[];
}
const ACTION: Record<string, string> = { REVIEW_HIDE: "숨김", REVIEW_SHOW: "다시 보이게 함" };

function Stars({ n }: { n: number }) {
  return (
    <span className="inline-flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((i) => <Star key={i} className={`h-5 w-5 ${i <= n ? "fill-current text-warning" : "text-muted-foreground/30"}`} />)}
    </span>
  );
}

/** 후기 서랍 - GET /reviews/{id}/detail. 글, 별점, 쓴 회원, 산 상품과 주문, 읽은 때, 후기 선물 쿠폰, 숨김 기록 */
export default function ReviewDrawer({ id }: { id: number }) {
  const d = useApi<Detail>(`/reviews/${id}/detail`);
  const [ask, setAsk] = useState(false);
  const [busy, setBusy] = useState(false);
  const r = d.data;
  const hidden = truthy(r?.hidden);

  const act = async () => {
    setBusy(true);
    try {
      if (hidden) await catalogApi.showReview(id);
      else await catalogApi.hideReview(id);
      toast.success(hidden ? "다시 보이게 했어요" : "숨겼어요");
      setAsk(false);
      d.reload();
      notifyChanged();
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <DrawerFrame
      title={<span className="flex items-center gap-2">후기 #{id}{r && (hidden ? <StatusBadge>숨김</StatusBadge> : <StatusBadge tone="success">사이트에 보임</StatusBadge>)}</span>}
      description={r ? `${fmtDateTime(r.regDate)}에 씀${r.publicId ? `, ${r.publicId}` : ""}` : undefined}
      footer={r ? (
        <Button variant={hidden ? "outline" : "destructive"} size="sm" onClick={() => setAsk(true)}>
          {hidden ? <><Eye className="mr-1 h-4 w-4" />다시 보이게</> : <><EyeOff className="mr-1 h-4 w-4" />이 후기 숨기기</>}
        </Button>
      ) : undefined}
    >
      <ErrorBox error={d.error} onRetry={d.reload} />
      {!r ? !d.error && <EmptyBox loading={d.loading} /> : (
        <>
          <div className={`mb-4 rounded-lg border bg-card p-4 ${hidden ? "opacity-60" : ""}`}>
            <div className="mb-2 flex items-center justify-between gap-2">
              <Stars n={num(r.rating)} />
              <span className="text-[12px] text-muted-foreground">보이는 이름 <b className="text-foreground">{r.displayName ?? "-"}</b></span>
            </div>
            <p className="whitespace-pre-line text-[14.5px] leading-relaxed">{r.body || <span className="text-muted-foreground">(글 없음)</span>}</p>
          </div>

          <SubTitle>누가, 무엇을 사고 썼나</SubTitle>
          <div className="rounded-lg border bg-card px-4 py-1 text-[13px]">
            <Row k="회원">{r.userIdx ? <LinkText onClick={() => openDrawer("user", r.userIdx!)}>{r.userName ?? `#${r.userIdx}`}</LinkText> : "-"}</Row>
            <Row k="상품">{r.slug ? <LinkText onClick={() => openDrawer("product", r.slug!)}><ProductName slug={r.slug} /></LinkText> : "-"}</Row>
            {(r.itemTitle || r.itemSub) && <Row k="산 것">{r.itemTitle}{r.itemSub ? <span className="ml-1 text-muted-foreground">{r.itemSub}</span> : null}{r.tier ? <span className="ml-1 text-muted-foreground">({r.tier})</span> : null}</Row>}
            <Row k="상품 값">{r.paidPrice != null ? fmtWon(r.paidPrice) : "-"}</Row>
            <Row k="주문">
              {r.orderNo ? (
                <span className="flex flex-wrap items-center gap-2">
                  <LinkText onClick={() => openDrawer("order", r.orderNo!)}>{r.orderNo}</LinkText>
                  {r.orderStatus && (ORDER_STATUS[r.orderStatus] ? <StatusBadge tone={ORDER_STATUS[r.orderStatus].tone}>{ORDER_STATUS[r.orderStatus].label}</StatusBadge> : r.orderStatus)}
                  <span className="tnum text-muted-foreground">{fmtWon(r.payAmount)}, {fmtDateTime(r.paidAt)}</span>
                </span>
              ) : "-"}
            </Row>
            <Row k="산 것 번호"><span className="font-mono text-[12px]">{r.itemPublicId ?? "-"}</span></Row>
            <Row k="처음 연 때">{fmtDateTime(r.firstOpenedAt) || "-"}</Row>
            <Row k="다 읽은 때">{fmtDateTime(r.readCompleteAt) || "-"}</Row>
            <Row k="후기 선물">{r.rewardCouponId ? <span className="font-mono text-[12px]">쿠폰 {r.rewardCouponId}</span> : "안 줌"}</Row>
          </div>

          <SubTitle>숨김 기록</SubTitle>
          <MiniTable rows={r.history} empty="숨기거나 다시 보이게 한 적이 없어요." cols={[
            { h: "때", c: (h) => <span className="tnum">{fmtDateTime(h.at)}</span> },
            { h: "관리자", c: (h) => h.adminName ?? "-" },
            { h: "한 일", c: (h) => ACTION[h.action] ?? h.action },
          ]} />
        </>
      )}
      <ConfirmDialog
        open={ask}
        onClose={() => setAsk(false)}
        title={hidden ? "이 후기를 다시 보이게 할까요?" : "이 후기를 숨길까요?"}
        description={r?.body ? <span className="line-clamp-3">{r.body}</span> : undefined}
        confirmText={hidden ? "보이기" : "숨기기"}
        danger={!hidden}
        busy={busy}
        onConfirm={act}
      />
    </DrawerFrame>
  );
}

function Row({ k, children }: { k: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[88px_1fr] items-start gap-3 border-b py-2 last:border-b-0">
      <div className="text-muted-foreground">{k}</div>
      <div className="min-w-0 break-all">{children}</div>
    </div>
  );
}
