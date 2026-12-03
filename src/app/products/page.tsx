import { useEffect, useMemo, useState } from "react";
import { Info } from "lucide-react";
import { toast } from "sonner";
import AdminLayout from "@/components/admin/AdminLayout";
import { DataTable, ErrorBox, PageHeader, SearchInput, StatusBadge, selectCls, type Column } from "@/components/admin/kit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useApi, errorText } from "@/hooks/use-api";
import { fmtNum, fmtWon, num } from "@/lib/format";
import { asList, catalogApi, type Product, type ProductForm } from "@/services/catalog";

const STATUS: Record<string, { label: string; tone: "success" | "neutral" | "warning" }> = {
  active: { label: "판매 중", tone: "success" },
  testing: { label: "시험 중", tone: "warning" },
  hidden: { label: "숨김", tone: "neutral" },
};
const statusOf = (s?: string) => STATUS[String(s ?? "").toLowerCase()];

/** 9절 상품 - 이름, 가격, 상태, 순서만 여기서 바꾼다 */
export default function ProductsPage() {
  const { data, loading, error, reload } = useApi<unknown>("/products");
  const [q, setQ] = useState("");
  const [edit, setEdit] = useState<Product | null>(null);
  const rows = useMemo(() => {
    const all = asList<Product>(data).slice().sort((a, b) => num(a.sort) - num(b.sort));
    const k = q.trim().toLowerCase();
    return k ? all.filter((p) => `${p.slug} ${p.name ?? ""}`.toLowerCase().includes(k)) : all;
  }, [data, q]);

  const columns: Column<Product>[] = [
    { key: "sort", header: "순서", width: 60, align: "right", cell: (p) => <span className="tnum">{p.sort ?? "-"}</span> },
    { key: "name", header: "이름", cell: (p) => <div><div className="font-medium">{p.name ?? "-"}</div><div className="font-mono text-[11.5px] text-muted-foreground">{p.slug}</div></div> },
    { key: "price", header: "가격", align: "right", cell: (p) => <b className="tnum">{fmtWon(p.price)}</b> },
    { key: "status", header: "상태", cell: (p) => { const s = statusOf(p.status); return s ? <StatusBadge tone={s.tone}>{s.label}</StatusBadge> : p.status ?? "-"; } },
    { key: "o30", header: "최근 30일 주문", align: "right", cell: (p) => <span className="tnum">{fmtNum(p.orders30)}건</span> },
    { key: "r30", header: "최근 30일 매출", align: "right", cell: (p) => <span className="tnum">{fmtWon(p.revenue30)}</span> },
    { key: "kind", header: "종류", hideBelow: "lg", cell: (p) => <span className="text-[12px] text-muted-foreground">{[p.orderKind, p.deliveryKind].filter(Boolean).join(", ") || "-"}</span> },
  ];

  return (
    <AdminLayout activeTab="products">
      <PageHeader title="상품" count={rows.length} description="줄을 누르면 이름, 가격, 상태, 순서를 고칠 수 있어요." />
      <div className="mb-3 flex items-center gap-2 rounded-lg border bg-muted/50 px-4 py-2.5 text-[12.5px] text-muted-foreground">
        <Info className="h-4 w-4 shrink-0" />정가, 배지, 새것 표시는 여기서 못 바꿔요. 앱의 products.live.json 에서 바꿔요.
      </div>
      <ErrorBox error={error} onRetry={reload} />
      <div className="mb-3"><SearchInput value={q} onChange={setQ} placeholder="이름, 코드로 찾기" className="w-64" /></div>
      <DataTable columns={columns} rows={rows} rowKey={(p) => p.slug} loading={loading} error={error ? "상품을 불러오지 못했어요." : null} empty="상품이 없어요." onRowClick={setEdit} />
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
