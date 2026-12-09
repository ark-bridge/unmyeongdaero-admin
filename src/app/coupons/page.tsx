import { useMemo, useState } from "react";
import { Gift, Plus } from "lucide-react";
import { toast } from "sonner";
import AdminLayout from "@/components/admin/AdminLayout";
import { ConfirmDialog, CopyButton, DataTable, ErrorBox, FilterChips, PageHeader, StatusBadge, selectCls, type Column } from "@/components/admin/kit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useApi, errorText } from "@/hooks/use-api";
import { fmtDate, fmtDateTime, fmtNum, fmtWon, num } from "@/lib/format";
import { openDrawer } from "@/lib/drawer-store";
import { asList, catalogApi, type Coupon, type CouponForm } from "@/services/catalog";

const STATUS: Record<string, { label: string; tone: "success" | "neutral" | "warning" | "danger" }> = {
  ACTIVE: { label: "쓰는 중", tone: "success" }, HIDDEN: { label: "멈춤", tone: "warning" }, CLOSED: { label: "끝남", tone: "neutral" }, EXPIRED: { label: "끝남", tone: "neutral" }, DELETED: { label: "지움", tone: "danger" },
};
const st = (s?: string) => String(s ?? "").toUpperCase();
type Filter = "" | "ACTIVE" | "HIDDEN" | "CLOSED";

const discountText = (c: Coupon) => {
  const v = num(c.discountValue);
  if (c.discountType === "FREE_ITEM") return "상품 무료";
  return c.discountType === "RATE" ? `${v}%${c.maxDiscount ? ` (최대 ${fmtWon(c.maxDiscount)})` : ""}` : fmtWon(v);
};
const slugsText = (s: Coupon["targetSlugs"]) => (Array.isArray(s) ? s.join(", ") : s) || "모든 상품";
const validText = (c: Coupon) => {
  if (c.validFrom || c.validTo) return `${fmtDate(c.validFrom)} ~ ${fmtDate(c.validTo)}`;
  if (c.validDays) return `받고 ${c.validDays}일`;
  return "제한 없음";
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
  const rows = useMemo(() => (filter ? all.filter((c) => (filter === "CLOSED" ? st(c.status) === "CLOSED" || st(c.status) === "EXPIRED" : st(c.status) === filter)) : all), [all, filter]);

  const doToggle = async () => {
    if (!toggle) return;
    setBusy(true);
    try {
      const next = st(toggle.status) === "ACTIVE" ? "HIDDEN" : "ACTIVE";
      await catalogApi.couponStatus(toggle.id, next);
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
    { key: "name", header: "쿠폰", cell: (c) => <div><div className="font-medium">{c.title ?? "-"}</div><div className="font-mono text-[11.5px] text-muted-foreground">{c.couponKey}{c.code ? `, 코드 ${c.code}` : ""}</div></div> },
    { key: "disc", header: "할인", align: "right", cell: (c) => <b className="tnum">{discountText(c)}</b> },
    { key: "min", header: "최소 금액", align: "right", cell: (c) => (c.minPrice ? fmtWon(c.minPrice) : "-") },
    { key: "target", header: "상품", hideBelow: "lg", cell: (c) => <span className="line-clamp-1 max-w-[180px] text-[12.5px]">{slugsText(c.targetSlugs)}</span> },
    { key: "valid", header: "쓸 수 있는 기간", cell: (c) => <span className="tnum text-[12.5px]">{validText(c)}</span> },
    {
      key: "qty", header: "준 수 / 쓴 수", align: "right", cell: (c) => (
        <span className="tnum">{fmtNum(c.issuedCount)} / {fmtNum(c.used)}
          {c.issueLimit ? <span className="block text-[11px] text-muted-foreground">최대 {fmtNum(c.issueLimit)}{c.available != null ? `, 남음 ${fmtNum(c.available)}` : ""}</span> : null}
        </span>
      ),
    },
    { key: "status", header: "상태", cell: (c) => { const s = STATUS[st(c.status)]; return s ? <StatusBadge tone={s.tone}>{s.label}</StatusBadge> : c.status ?? "-"; } },
    {
      key: "act", header: "", align: "right", cell: (c) => (
        <div className="flex justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
          <Button size="sm" variant="outline" className="h-7" onClick={() => setIssue(c)}><Gift className="mr-1 h-3.5 w-3.5" />회원에게 주기</Button>
          {(st(c.status) === "ACTIVE" || st(c.status) === "HIDDEN") && (
            <Button size="sm" variant="ghost" className="h-7" onClick={() => setToggle(c)}>{st(c.status) === "ACTIVE" ? "멈추기" : "다시 켜기"}</Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <AdminLayout activeTab="coupons">
      <PageHeader title="쿠폰" count={all.length} description="쿠폰을 만들고, 회원에게 바로 줄 수 있어요. 줄을 누르면 누가 받고 썼는지 나와요." actions={<Button onClick={() => setCreateOpen(true)}><Plus className="mr-1 h-4 w-4" />쿠폰 만들기</Button>} />
      <ErrorBox error={error} onRetry={reload} />
      <div className="mb-3"><FilterChips value={filter} onChange={setFilter} options={[{ value: "", label: "전체" }, { value: "ACTIVE", label: "쓰는 중" }, { value: "HIDDEN", label: "멈춤" }, { value: "CLOSED", label: "끝남" }]} /></div>
      <DataTable columns={columns} rows={rows} rowKey={(c) => c.id} onRowClick={(c) => openDrawer("coupon", c.id, { fresh: true })} loading={loading} error={error ? "쿠폰을 불러오지 못했어요." : null} empty="쿠폰이 없어요." />
      <CreateDialog open={createOpen} onClose={() => setCreateOpen(false)} onSaved={reload} />
      <IssueDialog coupon={issue} onClose={() => setIssue(null)} onSaved={reload} />
      <ConfirmDialog
        open={!!toggle}
        onClose={() => setToggle(null)}
        title={st(toggle?.status) === "ACTIVE" ? "이 쿠폰을 멈출까요?" : "이 쿠폰을 다시 켤까요?"}
        description={st(toggle?.status) === "ACTIVE" ? "멈추면 새로 줄 수 없고, 받은 사람도 쓸 수 없어요." : "다시 쓸 수 있게 돼요."}
        confirmText={st(toggle?.status) === "ACTIVE" ? "멈추기" : "다시 켜기"}
        danger={st(toggle?.status) === "ACTIVE"}
        busy={busy}
        onConfirm={doToggle}
      />
    </AdminLayout>
  );
}

interface Draft {
  couponKey: string; title: string; discountType: "AMOUNT" | "RATE"; discountValue: string; maxDiscount: string; minPrice: string;
  targetSlugs: string; validMode: "days" | "range" | "none"; validDays: string; validFrom: string; validTo: string;
  issueLimit: string; perUserLimit: string; code: string;
}
const EMPTY: Draft = { couponKey: "", title: "", discountType: "AMOUNT", discountValue: "3000", maxDiscount: "", minPrice: "9900", targetSlugs: "", validMode: "days", validDays: "30", validFrom: "", validTo: "", issueLimit: "", perUserLimit: "1", code: "" };
const n = (s: string) => (s.trim() === "" ? undefined : Number(s));

function CreateDialog({ open, onClose, onSaved }: { open: boolean; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState<Draft>(EMPTY);
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setF((p) => ({ ...p, [k]: v }));
  const keyOk = /^[a-z0-9_]{2,40}$/.test(f.couponKey);
  const dv = Number(f.discountValue);
  const ok = keyOk && f.title.trim() && dv > 0 && (f.discountType === "AMOUNT" || dv <= 100)
    && (f.validMode !== "range" || (f.validFrom && f.validTo && f.validFrom <= f.validTo));
  const save = async () => {
    setBusy(true);
    try {
      const body: CouponForm = {
        couponKey: f.couponKey, title: f.title.trim(), discountType: f.discountType, discountValue: dv,
        maxDiscount: f.discountType === "RATE" ? n(f.maxDiscount) : undefined,
        minPrice: n(f.minPrice),
        targetSlugs: f.targetSlugs.split(",").map((s) => s.trim()).filter(Boolean),
        validDays: f.validMode === "days" ? n(f.validDays) : undefined,
        validFrom: f.validMode === "range" ? f.validFrom : undefined,
        validTo: f.validMode === "range" ? f.validTo : undefined,
        issueLimit: n(f.issueLimit), perUserLimit: n(f.perUserLimit), code: f.code.trim() || undefined,
      };
      await catalogApi.createCoupon(body);
      toast.success("쿠폰을 만들었어요");
      setF(EMPTY);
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
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>쿠폰 만들기</DialogTitle>
          <DialogDescription>입력 코드를 비우면 회원에게 직접 주는 쿠폰이 돼요.</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3">
          <div><label className={label}>쿠폰 키 * (소문자 영문, 숫자, _)</label><Input value={f.couponKey} onChange={(e) => set("couponKey", e.target.value.toLowerCase().trim())} placeholder="welcome_3000" />
            {f.couponKey && !keyOk && <p className="mt-1 text-[11.5px] text-destructive">소문자 영문, 숫자, _ 로 2자 이상</p>}</div>
          <div><label className={label}>이름 *</label><Input value={f.title} onChange={(e) => set("title", e.target.value)} placeholder="첫 결제 3천원 할인" /></div>
          <div>
            <label className={label}>할인 방식</label>
            <select className={`${selectCls} w-full`} value={f.discountType} onChange={(e) => set("discountType", e.target.value as Draft["discountType"])}>
              <option value="AMOUNT">금액(원)</option>
              <option value="RATE">비율(%)</option>
            </select>
          </div>
          <div><label className={label}>할인 {f.discountType === "RATE" ? "(%)" : "(원)"}</label><Input type="number" min={0} value={f.discountValue} onChange={(e) => set("discountValue", e.target.value)} /></div>
          {f.discountType === "RATE" && <div><label className={label}>최대 할인(원, 선택)</label><Input type="number" min={0} value={f.maxDiscount} onChange={(e) => set("maxDiscount", e.target.value)} /></div>}
          <div><label className={label}>최소 결제 금액(원)</label><Input type="number" min={0} value={f.minPrice} onChange={(e) => set("minPrice", e.target.value)} /></div>
          <div className="col-span-2"><label className={label}>쓸 수 있는 상품 (코드를 쉼표로, 비우면 모든 상품)</label><Input value={f.targetSlugs} onChange={(e) => set("targetSlugs", e.target.value)} placeholder="love, oneline" /></div>
          <div className="col-span-2">
            <label className={label}>쓸 수 있는 기간</label>
            <div className="flex flex-wrap items-center gap-2">
              <select className={selectCls} value={f.validMode} onChange={(e) => set("validMode", e.target.value as Draft["validMode"])}>
                <option value="days">받은 날부터 며칠</option>
                <option value="range">날짜로 정하기</option>
                <option value="none">제한 없음</option>
              </select>
              {f.validMode === "days" && <><Input type="number" min={1} className="w-24" value={f.validDays} onChange={(e) => set("validDays", e.target.value)} /><span className="text-[12.5px] text-muted-foreground">일</span></>}
              {f.validMode === "range" && <><Input type="date" className="w-40" value={f.validFrom} onChange={(e) => set("validFrom", e.target.value)} /><span>~</span><Input type="date" className="w-40" value={f.validTo} min={f.validFrom} onChange={(e) => set("validTo", e.target.value)} /></>}
            </div>
          </div>
          <div><label className={label}>최대 발급 수 (비우면 제한 없음)</label><Input type="number" min={0} value={f.issueLimit} onChange={(e) => set("issueLimit", e.target.value)} /></div>
          <div><label className={label}>한 사람당 최대</label><Input type="number" min={0} value={f.perUserLimit} onChange={(e) => set("perUserLimit", e.target.value)} /></div>
          <div className="col-span-2"><label className={label}>입력 코드 (선택, 회원이 직접 넣는 코드)</label><Input value={f.code} onChange={(e) => set("code", e.target.value.toUpperCase())} placeholder="WELCOME3000" /></div>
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
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ publicId?: string; expiresAt?: string } | null>(null);
  const ok = /^\d+$/.test(userIdx.trim());
  const close = () => { setDone(null); setUserIdx(""); setReason(""); onClose(); };
  const save = async () => {
    if (!coupon) return;
    setBusy(true);
    try {
      const r = await catalogApi.issueCoupon(coupon.id, Number(userIdx.trim()), reason.trim() || undefined);
      toast.success(`회원 #${userIdx.trim()} 에게 줬어요`);
      setDone(r ?? {});
      onSaved();
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog open={!!coupon} onOpenChange={(o: boolean) => !o && !busy && close()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>회원에게 쿠폰 주기</DialogTitle>
          <DialogDescription>{coupon?.title}, {coupon ? discountText(coupon) : ""} 할인</DialogDescription>
        </DialogHeader>
        {done ? (
          <div className="space-y-2 text-[13px]">
            <p>회원 #{userIdx} 에게 쿠폰을 줬어요.</p>
            {done.publicId && <div className="flex items-center gap-2 rounded-lg border bg-muted/50 p-2.5"><code className="min-w-0 flex-1 break-all">{done.publicId}</code><CopyButton text={done.publicId} /></div>}
            {done.expiresAt && <p className="text-muted-foreground">쓸 수 있는 때: {fmtDateTime(done.expiresAt)} 까지</p>}
            <DialogFooter><Button onClick={close}>닫기</Button></DialogFooter>
          </div>
        ) : (
          <>
            <Input value={userIdx} onChange={(e) => setUserIdx(e.target.value)} placeholder="회원번호 (예: 123)" inputMode="numeric" />
            <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="주는 까닭 (선택, 기록에 남아요)" />
            <p className="text-[12px] text-muted-foreground">회원번호는 회원 화면에서 확인할 수 있어요.</p>
            <DialogFooter>
              <Button variant="outline" onClick={close} disabled={busy}>취소</Button>
              <Button onClick={save} disabled={!ok || busy}>{busy ? "주는 중…" : "주기"}</Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
