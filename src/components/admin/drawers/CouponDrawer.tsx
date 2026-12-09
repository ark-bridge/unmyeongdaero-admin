import { useState } from "react";
import { DrawerFrame, LinkText, MiniTable, SubTitle } from "@/components/admin/drawer-host";
import { EmptyBox, ErrorBox, FilterChips, MiniStats, ProductName, StatusBadge } from "@/components/admin/kit";
import { useApi } from "@/hooks/use-api";
import { openDrawer } from "@/lib/drawer-store";
import { fmtDate, fmtDateTime, fmtNum, fmtWon, num, pct, qs } from "@/lib/format";
import { ORDER_STATUS } from "@/services/common";
import type { Coupon } from "@/services/catalog";

const STATUS: Record<string, { label: string; tone: "success" | "neutral" | "warning" | "danger" }> = {
  ACTIVE: { label: "쓰는 중", tone: "success" }, HIDDEN: { label: "멈춤", tone: "warning" }, CLOSED: { label: "끝남", tone: "neutral" }, EXPIRED: { label: "끝남", tone: "neutral" }, DELETED: { label: "지움", tone: "danger" },
};
const ISSUE: Record<string, { label: string; tone: "success" | "neutral" | "primary" | "danger" }> = {
  AVAILABLE: { label: "쓸 수 있음", tone: "success" }, USED: { label: "씀", tone: "primary" }, EXPIRED: { label: "기간 끝", tone: "neutral" }, REVOKED: { label: "회수", tone: "danger" }, CANCELED: { label: "취소", tone: "danger" },
};
const REASON: Record<string, string> = { SIGNUP: "가입 선물", REVIEW: "후기 선물", ADMIN: "관리자가 줌", INVITE: "초대", CODE: "코드 입력", EVENT: "이벤트", "": "기록 없음" };

interface Issue {
  id: string; userIdx?: number; userName?: string; status: string; reason?: string;
  issuedAt?: string; expiresAt?: string | null; usedAt?: string | null; expiredNow?: number;
  orderNo?: string | null; payAmount?: number; couponDiscount?: number; orderStatus?: string | null;
}
interface Detail {
  coupon: Coupon & { updtDate?: string };
  stats: { issued: number; used: number; available: number; expired: number; people: number; discountGiven: number; usedRevenue: number };
  reasons: { reason: string; count: number; used: number }[];
  issues: Issue[];
}
type F = "" | "AVAILABLE" | "USED" | "EXPIRED";

const discountText = (c: Coupon) => {
  const v = num(c.discountValue);
  if (c.discountType === "FREE_ITEM") return "상품 무료";
  return c.discountType === "RATE" ? `${v}% 할인${c.maxDiscount ? ` (최대 ${fmtWon(c.maxDiscount)})` : ""}` : `${fmtWon(v)} 할인`;
};
const validText = (c: Coupon) => {
  if (c.validFrom || c.validTo) return `${fmtDate(c.validFrom)} ~ ${fmtDate(c.validTo)}`;
  if (c.validDays) return `받은 날부터 ${c.validDays}일`;
  return "제한 없음";
};
const slugList = (s: Coupon["targetSlugs"]) => (Array.isArray(s) ? s : typeof s === "string" && s ? s.split(",").map((x) => x.trim()) : []);

/** 쿠폰 서랍 - GET /coupons/{id}/detail. 조건, 준 것과 쓴 것, 왜 줬나, 받은 회원 목록(쓴 주문까지) */
export default function CouponDrawer({ id }: { id: number }) {
  const [f, setF] = useState<F>("");
  const d = useApi<Detail>(`/coupons/${id}/detail${qs({ status: f })}`);
  const x = d.data;
  const c = x?.coupon;
  const s = c ? STATUS[String(c.status).toUpperCase()] : null;
  const st = x?.stats;
  const slugs = slugList(c?.targetSlugs);
  const issueTone = (i: Issue) => (i.status === "AVAILABLE" && num(i.expiredNow) ? ISSUE.EXPIRED : ISSUE[i.status]);

  return (
    <DrawerFrame
      title={<span className="flex items-center gap-2">{c?.title ?? `쿠폰 ${id}`}{s && <StatusBadge tone={s.tone}>{s.label}</StatusBadge>}</span>}
      description={c ? `키 ${c.couponKey ?? "-"}${c.code ? `, 입력 코드 ${c.code}` : ""}, 만든 때 ${fmtDate(c.regDate)}` : `쿠폰 #${id}`}
    >
      <ErrorBox error={d.error} onRetry={d.reload} />
      {!x || !c ? !d.error && <EmptyBox loading={d.loading} /> : (
        <>
          <div className="mb-4 rounded-lg border-2 border-dashed border-primary/40 bg-primary/[0.04] p-4">
            <div className="tnum text-[22px] font-bold text-primary">{discountText(c)}</div>
            <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1.5 text-[12.5px]">
              <div><span className="text-muted-foreground">최소 결제 </span><b className="tnum">{c.minPrice ? fmtWon(c.minPrice) : "없음"}</b></div>
              <div><span className="text-muted-foreground">쓸 수 있는 기간 </span><b>{validText(c)}</b></div>
              <div><span className="text-muted-foreground">한 사람당 </span><b className="tnum">{c.perUserLimit ? `${fmtNum(c.perUserLimit)}장` : "제한 없음"}</b></div>
              <div><span className="text-muted-foreground">전체 최대 </span><b className="tnum">{c.issueLimit ? `${fmtNum(c.issueLimit)}장` : "제한 없음"}</b></div>
              <div className="col-span-2"><span className="text-muted-foreground">상품 </span>{slugs.length ? <ProductName slugs={slugs} /> : <b>모든 상품</b>}</div>
            </div>
          </div>

          <MiniStats items={[
            { label: "준 쿠폰", value: `${fmtNum(st!.issued)}장`, sub: `받은 사람 ${fmtNum(st!.people)}명` },
            { label: "쓴 쿠폰", value: `${fmtNum(st!.used)}장`, sub: `준 것의 ${pct(st!.used, st!.issued)}` },
            { label: "아직 쓸 수 있음", value: `${fmtNum(st!.available)}장`, sub: `기간 끝 ${fmtNum(st!.expired)}장` },
            { label: "깎아 준 돈", value: fmtWon(st!.discountGiven), sub: "쓴 주문 합계" },
            { label: "쿠폰으로 생긴 매출", value: fmtWon(st!.usedRevenue), sub: "쿠폰 쓴 주문의 결제액" },
          ]} />

          <SubTitle>왜 줬나</SubTitle>
          <MiniTable rows={x.reasons} empty="아직 준 쿠폰이 없어요." cols={[
            { h: "이유", c: (r) => REASON[r.reason] ?? r.reason },
            { h: "준 수", right: true, c: (r) => `${fmtNum(r.count)}장` },
            { h: "쓴 수", right: true, c: (r) => `${fmtNum(r.used)}장` },
            { h: "쓴 비율", right: true, c: (r) => pct(r.used, r.count) },
          ]} />

          <SubTitle right={<FilterChips value={f} onChange={setF} options={[{ value: "", label: "전체" }, { value: "AVAILABLE", label: "쓸 수 있음" }, { value: "USED", label: "씀" }, { value: "EXPIRED", label: "기간 끝" }]} />}>
            받은 회원 (최근 {fmtNum(x.issues.length)}장)
          </SubTitle>
          <MiniTable rows={x.issues} empty="해당하는 쿠폰이 없어요." cols={[
            { h: "회원", c: (i) => (i.userIdx ? <LinkText onClick={() => openDrawer("user", i.userIdx!)}>{i.userName ?? `#${i.userIdx}`}</LinkText> : "-") },
            { h: "상태", c: (i) => { const t = issueTone(i); return t ? <StatusBadge tone={t.tone}>{t.label}</StatusBadge> : i.status; } },
            { h: "이유", c: (i) => REASON[i.reason ?? ""] ?? i.reason },
            { h: "받은 때", c: (i) => <span className="tnum">{fmtDateTime(i.issuedAt)}</span> },
            { h: "끝나는 때", c: (i) => <span className="tnum">{i.expiresAt ? fmtDate(i.expiresAt) : "-"}</span> },
            {
              h: "쓴 주문", c: (i) => (i.orderNo ? (
                <div className="leading-tight">
                  <LinkText onClick={() => openDrawer("order", i.orderNo!)}>{i.orderNo}</LinkText>
                  <div className="text-[11px] text-muted-foreground">
                    {fmtWon(i.payAmount)} 결제, -{fmtNum(i.couponDiscount)}원{i.orderStatus ? `, ${ORDER_STATUS[i.orderStatus]?.label ?? i.orderStatus}` : ""}
                  </div>
                  {i.usedAt && <div className="tnum text-[11px] text-muted-foreground">{fmtDateTime(i.usedAt)}</div>}
                </div>
              ) : "-"),
            },
          ]} />
        </>
      )}
    </DrawerFrame>
  );
}
