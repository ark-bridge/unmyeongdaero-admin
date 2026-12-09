import { useState } from "react";
import { RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { DrawerFrame, LinkText, MiniTable, SubTitle } from "@/components/admin/drawer-host";
import { EmptyBox, ErrorBox, Field, StatusBadge, ProductName } from "@/components/admin/kit";
import { productName } from "@/lib/labels";
import { Button } from "@/components/ui/button";
import { useApi, errorText } from "@/hooks/use-api";
import { notifyChanged, openDrawer } from "@/lib/drawer-store";
import { fmtDateTime, fmtDuration, fmtNum, num } from "@/lib/format";
import { READING_STATUS, readingsApi, type ReadingDetail } from "@/services/readings";

/** 결과지 서랍 - GET /readings/{id}: 장 목록과 상태, 실패면 다시 시도 */
export default function ReadingDrawer({ id }: { id: string }) {
  const { data, loading, error, reload } = useApi<ReadingDetail>(`/readings/${encodeURIComponent(id)}`);
  const [busy, setBusy] = useState(false);
  const r = data?.reading ?? (data as ReadingDetail["reading"]);
  const st = READING_STATUS[String(r?.status ?? "")];
  const failed = r?.status === "FAILED" || r?.status === "PARTIAL";

  const retry = async () => {
    setBusy(true);
    try {
      await readingsApi.retry(id);
      toast.success("다시 줄 세웠어요. 워커가 곧 집어 가요.");
      reload();
      notifyChanged();
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <DrawerFrame
      title={<span className="flex items-center gap-2">결과지 {id}{st && <StatusBadge tone={st.tone}>{st.label}</StatusBadge>}</span>}
      description={r ? `${r.slug ? productName(r.slug) : r.productName ?? "-"}, 줄 선 때 ${fmtDateTime(r.queuedAt ?? r.createdAt)}` : undefined}
      footer={failed ? <Button size="sm" disabled={busy} onClick={retry}><RotateCcw className="mr-1 h-4 w-4" />다시 시도</Button> : undefined}
    >
      <ErrorBox error={error} onRetry={reload} />
      {!data && !error && <EmptyBox loading={loading} />}
      {data && (
        <>
          <div className="rounded-lg border bg-card px-4 py-1">
            <Field label="회원">{r?.userIdx ? <LinkText onClick={() => openDrawer("user", r.userIdx!)}>{r.userName ?? `#${r.userIdx}`}</LinkText> : "-"}</Field>
            <Field label="주문">{r?.orderNo ? <LinkText onClick={() => openDrawer("order", r.orderNo!)}>{r.orderNo}</LinkText> : "-"}</Field>
            <Field label="시작">{fmtDateTime(r?.startedAt)}</Field>
            <Field label="끝남">{fmtDateTime(r?.finishedAt ?? r?.doneAt)}</Field>
            {r?.chapterTotal != null && <Field label="장">{fmtNum(r.chapterDone)} / {fmtNum(r.chapterTotal)} 끝남</Field>}
            {r?.model && <Field label="모델">{String(r.model)}</Field>}
            <Field label="걸린 시간">{r?.elapsedSec ?? r?.seconds ? fmtDuration(r?.elapsedSec ?? r?.seconds) : "-"}</Field>
            {(r?.attempts ?? r?.tries) != null && <Field label="시도">{fmtNum(r?.attempts ?? r?.tries)}번</Field>}
            {(r?.lastError ?? r?.error ?? r?.errorMessage) && <Field label="오류"><span className="break-all text-destructive">{r?.lastError ?? r?.error ?? r?.errorMessage}</span></Field>}
          </div>
          <SubTitle>장 목록</SubTitle>
          <MiniTable rows={data.chapters} empty="장 정보가 없어요." cols={[
            { h: "#", c: (c) => String(c.no ?? c.seq ?? "-") },
            { h: "장", c: (c) => c.title ?? c.key ?? "-" },
            { h: "상태", c: (c) => { const s = READING_STATUS[String(c.status)]; return s ? <StatusBadge tone={s.tone}>{s.label}</StatusBadge> : c.status ?? "-"; } },
            { h: "무료", c: (c) => (c.isFree ? "무료" : "") },
            { h: "시도", right: true, c: (c) => (c.attempts != null ? fmtNum(c.attempts) : "-") },
            { h: "걸림", right: true, c: (c) => (c.latencyMs != null ? fmtDuration(num(c.latencyMs) / 1000) : "-") },
            { h: "오류", c: (c) => <span className="text-destructive">{c.error ?? c.stopReason ?? (Array.isArray(c.validatorErrors) && c.validatorErrors.length ? `검사 ${c.validatorErrors.length}건` : "")}</span> },
          ]} />
        </>
      )}
    </DrawerFrame>
  );
}
