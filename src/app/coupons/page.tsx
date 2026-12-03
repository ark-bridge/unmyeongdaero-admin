import { useMemo, useState } from "react";
import { Gift, Plus } from "lucide-react";
import { toast } from "sonner";
import AdminLayout from "@/components/admin/AdminLayout";
import { ConfirmDialog, DataTable, ErrorBox, FilterChips, PageHeader, StatusBadge, selectCls, type Column } from "@/components/admin/kit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useApi, errorText } from "@/hooks/use-api";
import { addDays, fmtDate, fmtNum, fmtWon, num, todayKST } from "@/lib/format";
import { asList, catalogApi, couponId, type Coupon, type CouponForm } from "@/services/catalog";

const STATUS: Record<string, { label: string; tone: "success" | "neutral" | "warning" | "danger" }> = {
  ACTIVE: { label: "쓰는 중", tone: "success" }, PAUSED: { label: "멈춤", tone: "warning" }, ENDED: { label: "끝남", tone: "neutral" }, EXPIRED: { label: "끝남", tone: "neutral" }, DELETED: { label: "지움", tone: "danger" },
};
type Filter = "" | "ACTIVE" | "PAUSED" | "ENDED";

const discountText = (c: Coupon) => {
  const v = num(c.discountValue ?? c.discount);
  return c.discountType === "PERCENT" ? `${v}%` : fmtWon(v);
};

/** 9절 쿠폰 - 만들기, 회원에게 주기, 멈추기/다시 켜기 */
export default function CouponsPage() {
  const { data, loading, error, reload } = useApi<unknown>("/coupons");
  const [filter, setFilter] = useState<Filter>("");
  const [createOpen, setCreateOpen] = useState(false);
  const [issue, setIssue] = useState<Coupon | null>(null);
  const [toggle, setToggle] = useState<Coupon | null>(null);
  const [busy, setBusy] = useState(false);
  const all = asList<Coupon>(data);
  const rows = useMemo(() => (filter ? all.filter((c) => (filter === "ENDED" ? c.status === "ENDED" || c.status === "EXPIRED" : c.status === filter)) : all), [all, filter]);

  const doToggle = async () => {
    if (!toggle) return;
    setBusy(true);
    try {
      const next = toggle.status === "ACTIVE" ? "PAUSED" : "ACTIVE";
      await catalogApi.couponStatus(couponId(toggle), next);
      toast.success(next === "ACTIVE" ? "다시 켰어요" : "멈췄어요");
      setToggle(null);
      reload();
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const columns: Column<Coupon>[] = [
    { key: "name", header: "쿠폰", cell: (c) => <div><div className="font-medium">{c.name}</div>{c.code && <div className="font-mono text-[11.5px] text-muted-foreground">{c.code}</div>}</div> },
    { key: "disc", header: "할인", align: "right", cell: (c) => <b className="tnum">{discountText(c)}</b> },
    { key: "min", header: "최소 금액", align: "right", cell: (c) => (c.minAmount ? fmtWon(c.minAmount) : "-") },
    { key: "period", header: "기간", cell: (c) => <span className="tnum text-[12.5px]">{fmtDate(c.startAt)} ~ {fmtDate(c.endAt)}</span> },
    { key: "qty", header: "준 수 / 쓴 수", align: "right", cell: (c) => <span className="tnum">{fmtNum(c.issuedQty ?? c.issued)} / {fmtNum(c.usedQty ?? c.used)}{c.totalQty ? <span className="text-muted-foreground"> (최대 {fmtNum(c.totalQty)})</span> : null}</span> },
    { key: "status", header: "상태", cell: (c) => { const s = STATUS[String(c.status)]; return s ? <StatusBadge tone={s.tone}>{s.label}</StatusBadge> : c.status ?? "-"; } },
    {
      key: "act", header: "", align: "right", cell: (c) => (
        <div className="flex justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
          <Button size="sm" variant="outline" className="h-7" onClick={() => setIssue(c)}><Gift className="mr-1 h-3.5 w-3.5" />회원에게 주기</Button>
          {(c.status === "ACTIVE" || c.status === "PAUSED") && (
            <Button size="sm" variant="ghost" className="h-7" onClick={() => setToggle(c)}>{c.status === "ACTIVE" ? "멈추기" : "다시 켜기"}</Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <AdminLayout activeTab="coupons">
      <PageHeader title="쿠폰" count={all.length} description="쿠폰을 만들고, 회원에게 바로 줄 수 있어요." actions={<Button onClick={() => setCreateOpen(true)}><Plus className="mr-1 h-4 w-4" />쿠폰 만들기</Button>} />
      <ErrorBox error={error} onRetry={reload} />
      <div className="mb-3"><FilterChips value={filter} onChange={setFilter} options={[{ value: "", label: "전체" }, { value: "ACTIVE", label: "쓰는 중" }, { value: "PAUSED", label: "멈춤" }, { value: "ENDED", label: "끝남" }]} /></div>
      <DataTable columns={columns} rows={rows} rowKey={(c) => couponId(c) || c.name} loading={loading} error={error ? "쿠폰을 불러오지 못했어요." : null} empty="쿠폰이 없어요." />
      <CreateDialog open={createOpen} onClose={() => setCreateOpen(false)} onSaved={reload} />
      <IssueDialog coupon={issue} onClose={() => setIssue(null)} onSaved={reload} />
      <ConfirmDialog
        open={!!toggle}
        onClose={() => setToggle(null)}
        title={toggle?.status === "ACTIVE" ? "이 쿠폰을 멈출까요?" : "이 쿠폰을 다시 켤까요?"}
        description={toggle?.status === "ACTIVE" ? "멈추면 받은 사람도 쓸 수 없어요." : "다시 쓸 수 있게 돼요."}
        confirmText={toggle?.status === "ACTIVE" ? "멈추기" : "다시 켜기"}
        danger={toggle?.status === "ACTIVE"}
        busy={busy}
        onConfirm={doToggle}
      />
    </AdminLayout>
  );
}

function CreateDialog({ open, onClose, onSaved }: { open: boolean; onClose: () => void; onSaved: () => void }) {
  const today = todayKST();
  const empty: CouponForm = { name: "", code: "", discountType: "AMOUNT", discountValue: 3000, minAmount: 9900, startAt: today, endAt: addDays(today, 30), totalQty: null, memo: "" };
  const [f, setF] = useState<CouponForm>(empty);
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof CouponForm>(k: K, v: CouponForm[K]) => setF((p) => ({ ...p, [k]: v }));
  const ok = f.name.trim() && f.discountValue > 0 && (f.discountType === "AMOUNT" || f.discountValue <= 100) && f.startAt <= f.endAt;
  const save = async () => {
    setBusy(true);
    try {
      await catalogApi.createCoupon({ ...f, name: f.name.trim() });
      toast.success("쿠폰을 만들었어요");
      setF(empty);
      onSaved();
      onClose();
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setBusy(false);
    }
  };
  const label = "mb-1 block text-[12px] font-medium text-muted-foreground";
  return (
    <Dialog open={open} onOpenChange={(o: boolean) => !o && !busy && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>쿠폰 만들기</DialogTitle>
          <DialogDescription>코드를 비우면 회원에게 직접 주는 쿠폰이 돼요.</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3">
          <div className="col-span-2"><label className={label}>이름 *</label><Input value={f.name} onChange={(e) => set("name", e.target.value)} placeholder="예: 첫 결제 3천원 할인" /></div>
          <div><label className={label}>입력 코드 (선택)</label><Input value={f.code} onChange={(e) => set("code", e.target.value.toUpperCase())} placeholder="예: WELCOME3000" /></div>
          <div>
            <label className={label}>할인 방식</label>
            <select className={`${selectCls} w-full`} value={f.discountType} onChange={(e) => set("discountType", e.target.value as CouponForm["discountType"])}>
              <option value="AMOUNT">금액(원)</option>
              <option value="PERCENT">비율(%)</option>
            </select>
          </div>
          <div><label className={label}>할인 {f.discountType === "PERCENT" ? "(%)" : "(원)"}</label><Input type="number" min={0} value={f.discountValue} onChange={(e) => set("discountValue", Number(e.target.value))} /></div>
          <div><label className={label}>최소 결제 금액(원)</label><Input type="number" min={0} value={f.minAmount} onChange={(e) => set("minAmount", Number(e.target.value))} /></div>
          <div><label className={label}>시작일</label><Input type="date" value={f.startAt} onChange={(e) => set("startAt", e.target.value)} /></div>
          <div><label className={label}>끝나는 날</label><Input type="date" value={f.endAt} min={f.startAt} onChange={(e) => set("endAt", e.target.value)} /></div>
          <div><label className={label}>최대 수량 (비우면 제한 없음)</label><Input type="number" min={0} value={f.totalQty ?? ""} onChange={(e) => set("totalQty", e.target.value ? Number(e.target.value) : null)} /></div>
          <div className="col-span-2"><label className={label}>메모</label><Textarea rows={2} value={f.memo} onChange={(e) => set("memo", e.target.value)} /></div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={busy}>취소</Button>
          <Button onClick={save} disabled={!ok || busy}>{busy ? "만드는 중…" : "만들기"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function IssueDialog({ coupon, onClose, onSaved }: { coupon: Coupon | null; onClose: () => void; onSaved: () => void }) {
  const [userIdx, setUserIdx] = useState("");
  const [busy, setBusy] = useState(false);
  const ok = /^\d+$/.test(userIdx.trim());
  const save = async () => {
    if (!coupon) return;
    setBusy(true);
    try {
      await catalogApi.issueCoupon(couponId(coupon), Number(userIdx.trim()));
      toast.success(`회원 #${userIdx.trim()} 에게 줬어요`);
      setUserIdx("");
      onSaved();
      onClose();
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog open={!!coupon} onOpenChange={(o: boolean) => !o && !busy && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>회원에게 쿠폰 주기</DialogTitle>
          <DialogDescription>{coupon?.name}, {coupon ? discountText(coupon) : ""} 할인</DialogDescription>
        </DialogHeader>
        <Input value={userIdx} onChange={(e) => setUserIdx(e.target.value)} placeholder="회원번호 (예: 123)" inputMode="numeric" />
        <p className="text-[12px] text-muted-foreground">회원번호는 회원 화면에서 확인할 수 있어요.</p>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={busy}>취소</Button>
          <Button onClick={save} disabled={!ok || busy}>{busy ? "주는 중…" : "주기"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
