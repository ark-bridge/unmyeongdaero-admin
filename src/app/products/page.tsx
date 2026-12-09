import { useEffect, useMemo, useState } from "react";
import { Info } from "lucide-react";
import { toast } from "sonner";
import AdminLayout from "@/components/admin/AdminLayout";
import { ErrorBox, PageHeader, SearchInput, StatusBadge, selectCls } from "@/components/admin/kit";
import { cn } from "@/components/ui/utils";
import { productThumb } from "@/lib/labels";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useApi, errorText } from "@/hooks/use-api";
import { fmtDate, fmtNum, fmtWon, num, truthy } from "@/lib/format";
import { asList, catalogApi, type Product, type ProductForm } from "@/services/catalog";

const STATUS: Record<string, { label: string; tone: "success" | "neutral" | "warning" }> = {
  active: { label: "판매 중", tone: "success" },
  testing: { label: "시험 중", tone: "warning" },
  hidden: { label: "숨김", tone: "neutral" },
};
const statusOf = (s?: string) => STATUS[String(s ?? "").toLowerCase()];
/** 받는 것(deliveryKind) */
const DELIVERY: Record<string, string> = { REPORT: "결과지", CLIENT: "화면에서 바로", IMAGE: "그림", PHOTO: "사진" };

/** 9절 상품 - 이름, 가격, 상태, 순서만 여기서 바꾼다 */
export default function ProductsPage() {
  const { data, loading, error, reload } = useApi<unknown>("/products");
  const [q, setQ] = useState("");
  // 기본은 파는 것만. 숨긴 상품(사이트에서 뺀 것)은 [숨긴 상품도 보기] 를 켜야 보인다
  const [showHidden, setShowHidden] = useState(false);
  const [edit, setEdit] = useState<Product | null>(null);
  const rows = useMemo(() => {
    const all = asList<Product>(data).slice().sort((a, b) => num(a.sort) - num(b.sort))
      .filter((p) => showHidden || String(p.status).toLowerCase() !== "hidden");
    const k = q.trim().toLowerCase();
    return k ? all.filter((p) => `${p.slug} ${p.name ?? ""}`.toLowerCase().includes(k)) : all;
  }, [data, q, showHidden]);
  const hiddenCount = asList<Product>(data).filter((p) => String(p.status).toLowerCase() === "hidden").length;

  const tot = rows.reduce((t, x) => ({ o: t.o + num(x.orders30), r: t.r + num(x.revenue30) }), { o: 0, r: 0 });

  return (
    <AdminLayout activeTab="products">
      <PageHeader title="상품" count={rows.length} description="카드를 누르면 이름, 가격, 상태, 순서를 바꿀 수 있어요. 바꾸면 바로 사이트에 보여요." />
      <div className="mb-3 flex items-center gap-2 rounded-lg border bg-muted/50 px-4 py-2.5 text-[12.5px] text-muted-foreground">
        <Info className="h-4 w-4 shrink-0" />정가, 배지, 새것 표시는 여기서 못 바꿔요. 앱의 products.live.json 에서 바꿔요.
      </div>
      <ErrorBox error={error} onRetry={reload} />
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <SearchInput value={q} onChange={setQ} placeholder="이름, 코드로 찾기" className="w-64" />
        {hiddenCount > 0 && (
          <label className="flex h-9 cursor-pointer items-center gap-1.5 rounded-md border bg-card px-2.5 text-[12.5px] text-muted-foreground">
            <input type="checkbox" checked={showHidden} onChange={(e) => setShowHidden(e.target.checked)} className="accent-[var(--primary)]" />
            숨긴 상품도 보기 ({fmtNum(hiddenCount)}개)
          </label>
        )}
      </div>
      <div className="mb-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-[13px] text-muted-foreground">
        <span>최근 30일 주문 <b className="tnum text-foreground">{fmtNum(tot.o)}건</b></span>
        <span>최근 30일 매출 <b className="tnum text-foreground">{fmtWon(tot.r)}</b></span>
      </div>
      {loading && !data ? <div className="rounded-xl border bg-card py-16 text-center text-[13px] text-muted-foreground">불러오는 중…</div>
        : rows.length === 0 ? <div className="rounded-xl border bg-card py-16 text-center text-[13px] text-muted-foreground">상품이 없어요.</div> : (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {rows.map((p) => {
            const s = statusOf(p.status);
            const opts = (Array.isArray(p.options) ? p.options : []) as { id?: string; label?: string; price?: number }[];
            const thumb = productThumb(p.slug);
            const hidden = String(p.status).toLowerCase() === "hidden";
            return (
              <button key={p.slug} type="button" onClick={() => setEdit(p)}
                className={cn("group flex flex-col overflow-hidden rounded-xl border bg-card text-left transition hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md", hidden && "opacity-60")}>
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-muted">
                  {thumb
                    ? <img src={thumb} alt="" loading="lazy" className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]" />
                    : <div className="grid h-full place-items-center text-[12px] text-muted-foreground">그림 없음</div>}
                  {s && <span className="absolute left-2 top-2 rounded-md bg-white/95 shadow-sm"><StatusBadge tone={s.tone}>{s.label}</StatusBadge></span>}
                  <span className="tnum absolute right-2 top-2 rounded-md bg-black/55 px-1.5 py-0.5 text-[11px] text-white">순서 {p.sort ?? "-"}</span>
                </div>
                <div className="flex flex-1 flex-col gap-2 p-4">
                  <div>
                    <div className="text-[15px] font-bold leading-snug">{p.name ?? "-"}</div>
                    <div className="font-mono text-[11.5px] text-muted-foreground">{p.slug}</div>
                  </div>
                  <div className="tnum text-[18px] font-bold text-primary">{fmtWon(p.price)}</div>
                  {opts.length > 0 && (
                    <div className="space-y-0.5 rounded-md bg-muted/60 px-2.5 py-1.5 text-[12px]">
                      {opts.map((o, i) => <div key={o.id ?? i} className="flex justify-between gap-2"><span className="text-muted-foreground">{o.label ?? o.id}</span><span className="tnum font-medium">{fmtWon(o.price)}</span></div>)}
                    </div>
                  )}
                  <div className="flex flex-wrap gap-1.5 text-[11.5px]">
                    <span className="rounded-full border px-2 py-0.5 text-muted-foreground">{DELIVERY[String(p.deliveryKind)] ?? p.deliveryKind ?? "-"}</span>
                    {truthy(p.needsPartner) && <span className="rounded-full border px-2 py-0.5 text-muted-foreground">상대 정보 필요</span>}
                  </div>
                  <div className="mt-auto grid grid-cols-2 gap-2 border-t pt-3">
                    <div><div className="text-[11.5px] text-muted-foreground">30일 주문</div><div className="tnum text-[14px] font-semibold">{fmtNum(p.orders30)}건</div></div>
                    <div className="text-right"><div className="text-[11.5px] text-muted-foreground">30일 매출</div><div className="tnum text-[14px] font-semibold">{fmtWon(p.revenue30)}</div></div>
                  </div>
                  <div className="flex items-center justify-between text-[11.5px] text-muted-foreground">
                    <span>고친 때 {fmtDate(p.updtDate)}</span>
                    <span className="font-medium text-primary opacity-0 transition group-hover:opacity-100">고치기 →</span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}
      <EditDialog product={edit} onClose={() => setEdit(null)} onSaved={reload} />
    </AdminLayout>
  );
}

function EditDialog({ product, onClose, onSaved }: { product: Product | null; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState<ProductForm>({ name: "", price: 0, status: "active", sort: 0 });
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (product) setF({ name: product.name ?? "", price: num(product.price), status: String(product.status ?? "active").toLowerCase(), sort: num(product.sort) });
  }, [product]);
  const set = <K extends keyof ProductForm>(k: K, v: ProductForm[K]) => setF((p) => ({ ...p, [k]: v }));
  const save = async () => {
    if (!product) return;
    setBusy(true);
    try {
      const r = await catalogApi.updateProduct(product.slug, { ...f, name: f.name.trim() });
      toast.success(r?.ignored?.length ? `고쳤어요. 이 값은 반영 안 됐어요: ${r.ignored.join(", ")}` : "상품을 고쳤어요");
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
    <Dialog open={!!product} onOpenChange={(o: boolean) => !o && !busy && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{product?.name ?? product?.slug} 고치기</DialogTitle>
          <DialogDescription>코드 {product?.slug}. 바꾸면 바로 사이트에 보여요.</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3">
          <div className="col-span-2"><label className={label}>이름</label><Input value={f.name} onChange={(e) => set("name", e.target.value)} /></div>
          <div><label className={label}>가격(원)</label><Input type="number" min={0} value={f.price} onChange={(e) => set("price", Number(e.target.value))} /></div>
          <div><label className={label}>순서(작을수록 앞)</label><Input type="number" value={f.sort} onChange={(e) => set("sort", Number(e.target.value))} /></div>
          <div className="col-span-2">
            <label className={label}>상태</label>
            <select className={`${selectCls} w-full`} value={f.status} onChange={(e) => set("status", e.target.value)}>
              <option value="active">판매 중</option>
              <option value="testing">시험 중 (관리자, 시험 계정만 보여요)</option>
              <option value="hidden">숨김</option>
            </select>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={busy}>취소</Button>
          <Button onClick={save} disabled={busy || f.price < 0 || !f.name.trim()}>{busy ? "저장 중…" : "저장"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
