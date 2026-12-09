import { useEffect, useState } from "react";
import { toast } from "sonner";
import { selectCls } from "@/components/admin/kit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { errorText } from "@/hooks/use-api";
import { num } from "@/lib/format";
import { catalogApi, type Product, type ProductForm } from "@/services/catalog";

/** 상품 이름, 가격, 상태, 순서 고치기(상품 목록 카드, 상품 서랍에서 같이 쓴다) */
export default function ProductEditDialog({ product, onClose, onSaved }: { product: Product | null; onClose: () => void; onSaved: () => void }) {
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
