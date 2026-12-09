import { useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, RotateCcw } from "lucide-react";
import AdminLayout from "@/components/admin/AdminLayout";
import { LinkText } from "@/components/admin/drawer-host";
import { ConfirmDialog, DataTable, DetailDrawer, Field, FilterChips, PageHeader, Section, StatusBadge, type Column } from "@/components/admin/kit";
import { M2netModeBanner, useM2netStatus } from "@/components/admin/m2net-kit";
import { Button } from "@/components/ui/button";
import { useAdminList } from "@/hooks/use-admin-list";
import { errorText } from "@/hooks/use-api";
import { openDrawer } from "@/lib/drawer-store";
import { fmtDateTime } from "@/lib/format";
import {
  EVENT_STATUS, eventAt, eventError, eventId, eventOrder, eventStatus, m2netApi, prettyJson, type M2netEvent,
} from "@/services/m2net";

type Chip = "" | "ERROR" | "PENDING" | "OK" | "DUP" | "IGNORED";

/**
 * 엠투넷 결제 알림 - GET /m2net/events?status&page&size, POST /m2net/events/{id}/reprocess.
 * 엠투넷이 결제 끝에 보내는 알림 원문이에요. 엠투넷은 같은 알림을 다시 보내지 않아 이 원문이 근거예요.
 * 실패한 알림은 원인을 고친 뒤 [다시 처리]로 같은 원문을 한 번 더 돌린다(결제 반영은 두 번 되지 않는다).
 */
export default function M2netEventsPage() {
  const m2 = useM2netStatus();
  const [chip, setChip] = useState<Chip>("");
  const [open, setOpen] = useState<M2netEvent | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const list = useAdminList<M2netEvent>("/m2net/events", { status: chip, size: 30 }, [chip]);

  const reprocess = async () => {
    const id = open ? eventId(open) : null;
    if (id == null) return;
    setBusy(true);
    setErr(null);
    try {
      const after = await m2netApi.reprocess(id);
      if (after && typeof after === "object") setOpen({ ...open, ...after });
      const s = after ? EVENT_STATUS[eventStatus(after)] : undefined;
      toast.success(s ? `다시 처리했어요. 결과: ${s.label}` : "다시 처리했어요.");
      setConfirm(false);
      list.reload();
    } catch (e) {
      const msg = errorText(e);
      setErr(msg);
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  };

  const statusBadge = (e: M2netEvent) => {
    const k = eventStatus(e);
    const s = EVENT_STATUS[k];
    return <StatusBadge tone={s?.tone} dot={s?.tone === "danger"}>{s?.label ?? (k || "-")}</StatusBadge>;
  };
  const failed = (e: M2netEvent) => EVENT_STATUS[eventStatus(e)]?.tone === "danger";

  const cols: Column<M2netEvent>[] = [
    { key: "at", header: "받은 때", width: 150, cell: (r) => <span className="whitespace-nowrap tnum text-muted-foreground">{fmtDateTime(eventAt(r))}</span> },
    { key: "id", header: "번호", width: 80, cell: (r) => <span className="tnum text-muted-foreground">#{eventId(r) ?? "-"}</span> },
    {
      key: "oid", header: "주문번호",
      cell: (r) => { const no = eventOrder(r); return no ? <LinkText onClick={() => openDrawer("order", no, { fresh: true })}><span className="font-mono text-[12px]">{no}</span></LinkText> : "-"; },
    },
    { key: "st", header: "처리", width: 100, cell: statusBadge },
    { key: "err", header: "메모", hideBelow: "md", cell: (r) => <span className="line-clamp-1 text-[12px] text-muted-foreground" title={eventError(r) ?? undefined}>{eventError(r) ?? "-"}</span> },
  ];

  const oid = open ? eventOrder(open) : null;

  return (
    <AdminLayout activeTab="m2net-events">
      <PageHeader title="엠투넷 결제 알림" count={list.error ? null : list.total}
        description="엠투넷이 결제 끝에 보낸 알림 원문이에요. 엠투넷은 같은 알림을 다시 보내지 않으니, 실패한 알림은 원인을 고친 뒤 [다시 처리]해 주세요."
        actions={<Button variant="outline" size="sm" className="h-9" onClick={list.reload} disabled={list.loading}>새로고침</Button>} />
      <M2netModeBanner status={m2.status} />

      <div className="mb-3">
        <FilterChips<Chip> value={chip} onChange={setChip} options={[
          { value: "", label: "전체" }, { value: "ERROR", label: "실패" }, { value: "PENDING", label: "처리 전" },
          { value: "OK", label: "반영됨" }, { value: "DUP", label: "이미 반영" }, { value: "IGNORED", label: "무시" },
        ]} />
      </div>

      <DataTable columns={cols} rows={list.items} rowKey={(r) => eventId(r) ?? `${eventAt(r)}-${eventOrder(r)}`}
        loading={list.loading} error={list.error} dense
        empty={chip === "ERROR" ? "실패한 알림이 없어요." : "받은 알림이 아직 없어요."}
        onRowClick={(r) => { setErr(null); setOpen(r); }}
        selectedKey={open ? eventId(open) : null}
        rowClassName={(r) => (failed(r) ? "bg-destructive/5" : undefined)}
        page={list.page} totalPages={list.totalPages} total={list.total} onPage={list.setPage} />

      <DetailDrawer open={!!open} onClose={() => setOpen(null)} width={600}
        title={<span className="flex items-center gap-2">엠투넷 알림 <span className="text-[13px] font-normal text-muted-foreground tnum">#{open ? eventId(open) : ""}</span></span>}
        footer={open ? (
          <>
            {oid && <Button size="sm" variant="outline" onClick={() => { setOpen(null); openDrawer("order", oid, { fresh: true }); }}>주문 열기</Button>}
            <Button size="sm" disabled={eventId(open) == null} onClick={() => { setErr(null); setConfirm(true); }}><RotateCcw className="mr-1 h-4 w-4" />다시 처리</Button>
          </>
        ) : undefined}>
        {open && (
          <>
            {failed(open) && (
              <div className="mb-3 flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/5 px-3 py-2 text-[13px]">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
                <span><b>처리에 실패한 알림</b>이에요. 원인을 고친 뒤 [다시 처리]를 누르세요. 이미 반영된 결제는 두 번 반영되지 않아요.</span>
              </div>
            )}
            <Section title="알림">
              <Field label="받은 때"><span className="tnum">{eventAt(open) ?? "-"}</span></Field>
              {open.processedAt && <Field label="처리한 때"><span className="tnum">{open.processedAt}</span></Field>}
              <Field label="처리">{statusBadge(open)}{eventError(open) && <div className="mt-1 text-[12.5px] text-muted-foreground">{eventError(open)}</div>}</Field>
              <Field label="주문번호">{oid ? <span className="break-all font-mono text-[12px]">{oid}</span> : "-"}</Field>
              {open.kind && <Field label="종류">{open.kind}</Field>}
              {open.remoteIp && <Field label="보낸 IP"><span className="tnum text-muted-foreground">{open.remoteIp}</span></Field>}
            </Section>
            <Section title="원문">
              <pre className="my-2 max-h-[50vh] overflow-auto whitespace-pre-wrap break-all rounded-md bg-muted p-3 text-[11.5px] leading-relaxed">{prettyJson(open.payload)}</pre>
            </Section>
          </>
        )}
      </DetailDrawer>

      <ConfirmDialog open={confirm} onClose={() => setConfirm(false)} busy={busy} confirmText="다시 처리"
        title="이 알림을 다시 처리할까요?"
        description="저장된 원문으로 결제 확인을 한 번 더 해요(엠투넷에 다시 물어 금액, 회원, 주문번호를 맞춰 봐요). 이미 반영된 결제는 다시 반영되지 않아요. 관리자 활동 기록에 남아요."
        onConfirm={reprocess}>
        {err && <p className="rounded-md border border-destructive/40 bg-destructive/5 px-3 py-2 text-[12.5px] text-destructive">{err}</p>}
      </ConfirmDialog>
    </AdminLayout>
  );
}
