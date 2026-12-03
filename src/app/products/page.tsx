import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import AdminLayout from "@/components/admin/AdminLayout";
import { DataTable, ErrorBox, PageHeader, SearchInput, StatusBadge, selectCls, type Column } from "@/components/admin/kit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useApi, errorText } from "@/hooks/use-api";
import { fmtWon, num, truthy } from "@/lib/format";
import { asList, catalogApi, type Product, type ProductForm } from "@/services/catalog";

const STATUS_LABEL: Record<string, { label: string; tone: "success" | "neutral" | "warning" | "danger" }> = {
  ON_SALE: { label: "판매 중", tone: "success" }, ACTIVE: { label: "판매 중", tone: "success" }, SALE: { label: "판매 중", tone: "success" },
  HIDDEN: { label: "숨김", tone: "neutral" }, INACTIVE: { label: "숨김", tone: "neutral" },
  SOLD_OUT: { label: "품절", tone: "warning" }, STOPPED: { label: "판매 중지", tone: "danger" }, COMING: { label: "준비 중", tone: "warning" },
};
const KNOWN_STATUS = ["ON_SALE", "HIDDEN", "SOLD_OUT"];

/** 9절 상품 - 가격, 정가, 배지, 새것, 상태, 순서 */
export default function ProductsPage() {
  const { data, loading, error, reload } = useApi<unknown>("/products");
  const [q, setQ] = useState("");
  const [edit, setEdit] = useState<Product | null>(null);
  const rows = useMemo(() => {
    const all = asList<Product>(data).slice().sort((a, b) => num(a.sort) - num(b.sort));
    const k = q.trim().toLowerCase();
    return k ? all.filter((p) => `${p.slug} ${p.name ?? ""} ${p.title ?? ""}`.toLowerCase().includes(k)) : all;
  }, [data, q]);
  const statuses = useMemo(() => Array.from(new Set([...KNOWN_STATUS, ...asList<Product>(data).map((p) => p.status).filter(Boolean) as string[]])), [data]);

  const columns: Column<Product>[] = [
    { key: "sort", header: "순서", width: 60, align: "right", cell: (p) => <span className="tnum">{p.sort ?? "-"}</span> },
    { key: "slug", header: "코드", cell: (p) => <span className="font-mono text-[12px] text-muted-foreground">{p.slug}</span> },
    { key: "name", header: "이름", cell: (p) => <span className="font-medium">{p.name ?? p.title ?? "-"}</span> },
    { key: "price", header: "가격", align: "right", cell: (p) => <b className="tnum">{fmtWon(p.price)}</b> },
    { key: "list", header: "정가", align: "right", cell: (p) => (p.listPrice ? <span className="tnum text-muted-foreground line-through">{fmtWon(p.listPrice)}</span> : "-") },
    { key: "badge", header: "배지", cell: (p) => (p.badge ? <StatusBadge tone="primary">{p.badge}</StatusBadge> : "-") },
    { key: "new", header: "새것", align: "center", cell: (p) => (truthy(p.isNew) ? <StatusBadge tone="info">NEW</StatusBadge> : "-") },
    { key: "status", header: "상태", cell: (p) => { const s = STATUS_LABEL[String(p.status)]; return s ? <StatusBadge tone={s.tone}>{s.label}</StatusBadge> : p.status ?? "-"; } },
  ];

  return (
    <AdminLayout activeTab="products">
      <PageHeader title="상품" count={rows.length} description="줄을 누르면 가격, 배지, 상태, 순서를 고칠 수 있어요. 바꾸면 바로 사이트에 보여요." />
      <ErrorBox error={error} onRetry={reload} />
      <div className="mb-3"><SearchInput value={q} onChange={setQ} placeholder="이름, 코드로 찾기" className="w-64" /></div>
      <DataTable columns={columns} rows={rows} rowKey={(p) => p.slug} loading={loading} error={error ? "상품을 불러오지 못했어요." : null} empty="상품이 없어요." onRowClick={setEdit} />
      <EditDialog product={edit} statuses={statuses} onClose={() => setEdit(null)} onSaved={reload} />
    </AdminLayout>
  );
}

function EditDialog({ product, statuses, onClose, onSaved }: { product: Product | null; statuses: string[]; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState<ProductForm>({ price: 0, listPrice: 0, badge: "", isNew: false, status: "ON_SALE", sort: 0 });
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (product) setF({ price: num(product.price), listPrice: num(product.listPrice), badge: product.badge ?? "", isNew: truthy(product.isNew), status: product.status ?? "ON_SALE", sort: num(product.sort) });
  }, [product]);
  const set = <K extends keyof ProductForm>(k: K, v: ProductForm[K]) => setF((p) => ({ ...p, [k]: v }));
  const save = async () => {
    if (!product) return;
    setBusy(true);
    try {
      await catalogApi.updateProduct(product.slug, f);
      toast.success("상품을 고쳤어요");
      onSaved();
      onClose();
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setBusy(false);
    }
  };
  const label = "mb-1 block text-[12px] font-medium text-muted-foreground";
  const opts = statuses.includes(f.status) ? statuses : [f.status, ...statuses];
  return (
    <Dialog open={!!product} onOpenChange={(o: boolean) => !o && !busy && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{product?.name ?? product?.title ?? product?.slug} 고치기</DialogTitle>
          <DialogDescription>코드 {product?.slug}</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3">
          <div><label className={label}>가격(원)</label><Input type="number" min={0} value={f.price} onChange={(e) => set("price", Number(e.target.value))} /></div>
          <div><label className={label}>정가(원, 줄 그어 보임)</label><Input type="number" min={0} value={f.listPrice} onChange={(e) => set("listPrice", Number(e.target.value))} /></div>
          <div><label className={label}>배지 글자</label><Input value={f.badge} onChange={(e) => set("badge", e.target.value)} placeholder="예: 인기" /></div>
          <div><label className={label}>순서(작을수록 앞)</label><Input type="number" value={f.sort} onChange={(e) => set("sort", Number(e.target.value))} /></div>
          <div>
            <label className={label}>상태</label>
            <select className={`${selectCls} w-full`} value={f.status} onChange={(e) => set("status", e.target.value)}>
              {opts.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]?.label ?? s} ({s})</option>)}
            </select>
          </div>
          <label className="mt-5 flex items-center gap-2 text-[13px]">
            <input type="checkbox" checked={f.isNew} onChange={(e) => set("isNew", e.target.checked)} className="accent-[var(--primary)]" />
            새것 표시
          </label>
        </div>
        {f.listPrice > 0 && f.listPrice < f.price && <p className="text-[12px] text-warning">정가가 가격보다 낮아요. 확인해 주세요.</p>}
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={busy}>취소</Button>
          <Button onClick={save} disabled={busy || f.price < 0}>{busy ? "저장 중…" : "저장"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
