import { useEffect, useMemo, useState } from "react";
import { Lock, Pencil } from "lucide-react";
import { toast } from "sonner";
import AdminLayout from "@/components/admin/AdminLayout";
import { DataTable, ErrorBox, FilterChips, PageHeader, SearchInput, StatusBadge, type Column } from "@/components/admin/kit";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useApi, errorText } from "@/hooks/use-api";
import { fmtDateTime, isSuperAdmin } from "@/lib/format";
import { settingsApi, toConfigList, type ConfigItem } from "@/services/settings";

/** 10절 운영 설정 - 보기는 모두, 고치기는 최고관리자만 */
export default function ConfigPage() {
  const { data, loading, error, reload } = useApi<unknown>("/config");
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("");
  const [edit, setEdit] = useState<ConfigItem | null>(null);
  const superAdmin = isSuperAdmin();
  const rows = useMemo(() => {
    const all = toConfigList(data).filter((c) => !cat || (c.category ?? "기타") === cat).sort((a, b) => (a.category ?? "").localeCompare(b.category ?? "") || a.key.localeCompare(b.key));
    const k = q.trim().toLowerCase();
    return k ? all.filter((c) => `${c.key} ${c.description ?? ""} ${c.value}`.toLowerCase().includes(k)) : all;
  }, [data, q, cat]);
  const cats = useMemo(() => Array.from(new Set(toConfigList(data).map((c) => c.category ?? "기타"))), [data]);

  const columns: Column<ConfigItem>[] = [
    { key: "cat", header: "묶음", cell: (c) => <StatusBadge>{c.category ?? "기타"}</StatusBadge> },
    { key: "key", header: "키", cell: (c) => <div><span className="font-mono text-[12.5px]">{c.key}</span>{c.valueType && <span className="ml-1.5 text-[11px] text-muted-foreground">{c.valueType}</span>}</div> },
    { key: "desc", header: "설명", cell: (c) => <span className="text-muted-foreground">{c.description ?? "-"}</span> },
    { key: "value", header: "값", cell: (c) => <span className="line-clamp-2 max-w-[360px] break-all font-mono text-[12.5px]">{c.value || <span className="text-muted-foreground">(비어 있음)</span>}</span> },
    { key: "at", header: "바꾼 때", cell: (c) => <span className="text-[12.5px]">{fmtDateTime(c.updtDate)}{c.updatedBy ? ` ${c.updatedBy}` : ""}</span> },
    ...(superAdmin ? [{ key: "act", header: "", align: "right" as const, cell: (c: ConfigItem) => <Button size="sm" variant="outline" className="h-7" onClick={(e: React.MouseEvent) => { e.stopPropagation(); setEdit(c); }}><Pencil className="mr-1 h-3.5 w-3.5" />고치기</Button> }] : []),
  ];

  return (
    <AdminLayout activeTab="config">
      <PageHeader title="운영 설정" count={rows.length} description="서비스 운영 값이에요. 바꾸면 활동 기록에 남아요." />
      {!superAdmin && (
        <div className="mb-3 flex items-center gap-2 rounded-lg border bg-muted/50 px-4 py-2.5 text-[13px] text-muted-foreground">
          <Lock className="h-4 w-4" />보기만 할 수 있어요. 값을 바꾸려면 최고관리자에게 부탁해 주세요.
        </div>
      )}
      <ErrorBox error={error} onRetry={reload} />
      <div className="mb-3 flex flex-wrap items-center gap-2">
        {cats.length > 1 && <FilterChips value={cat} onChange={setCat} options={[{ value: "", label: "전체" }, ...cats.map((c) => ({ value: c, label: c }))]} />}
        <SearchInput value={q} onChange={setQ} placeholder="키, 설명으로 찾기" className="w-64" />
      </div>
      <DataTable columns={columns} rows={rows} rowKey={(c) => c.key} loading={loading} error={error ? "설정을 불러오지 못했어요." : null} empty="설정 값이 없어요." onRowClick={superAdmin ? setEdit : undefined} />
      <EditDialog item={edit} onClose={() => setEdit(null)} onSaved={reload} />
    </AdminLayout>
  );
}

function EditDialog({ item, onClose, onSaved }: { item: ConfigItem | null; onClose: () => void; onSaved: () => void }) {
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (item) setValue(item.value); }, [item]);
  const save = async () => {
    if (!item) return;
    setBusy(true);
    try {
      await settingsApi.setConfig(item.key, value);
      toast.success("설정을 바꿨어요");
      onSaved();
      onClose();
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog open={!!item} onOpenChange={(o: boolean) => !o && !busy && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-mono text-[15px]">{item?.key}</DialogTitle>
          <DialogDescription>{item?.description ?? "값을 바꾸면 바로 적용돼요."}</DialogDescription>
        </DialogHeader>
        <Textarea value={value} onChange={(e) => setValue(e.target.value)} rows={4} className="font-mono text-[13px]" />
        {item && value !== item.value && <p className="text-[12px] text-muted-foreground">지금 값: <span className="font-mono">{item.value || "(비어 있음)"}</span></p>}
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={busy}>취소</Button>
          <Button onClick={save} disabled={busy || value === item?.value}>{busy ? "저장 중…" : "저장"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
