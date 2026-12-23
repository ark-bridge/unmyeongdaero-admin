import { useState } from "react";
import { ChevronDown, ExternalLink, Lightbulb, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { DrawerFrame, LinkText, MiniTable, SubTitle } from "@/components/admin/drawer-host";
import { EmptyBox, ErrorBox, Field, StatusBadge } from "@/components/admin/kit";
import { productName } from "@/lib/labels";
import { Button } from "@/components/ui/button";
import { useApi, errorText } from "@/hooks/use-api";
import { notifyChanged, openDrawer } from "@/lib/drawer-store";
import { fmtDateTime, fmtDuration, fmtNum, num } from "@/lib/format";
import { READING_STATUS, readingsApi, type ChapterContent, type ReadingDetail } from "@/services/readings";
import { openCustomerView } from "@/lib/customer-view";

type Chapter = NonNullable<ReadingDetail["chapters"]>[number];
const TIER: Record<string, string> = { free: "무료", part: "일부", full: "전체" };
const GENDER: Record<string, string> = { male: "남자", female: "여자", M: "남자", F: "여자" };

/** 19971206 → 1997.12.06 */
const birthText = (p?: Record<string, unknown> | null) => {
  if (!p) return null;
  const d = String(p.birthDate ?? "");
  const date = d.length === 8 ? `${d.slice(0, 4)}.${d.slice(4, 6)}.${d.slice(6)}` : d || "-";
  const cal = p.calendar === "lunar" ? (p.leapMonth ? "음력(윤달)" : "음력") : "양력";
  const time = p.birthTime ? ` ${String(p.birthTime)}` : " 시간 모름";
  return `${date} ${cal}${time}`;
};
const paraText = (p: { text?: string } | string) => (typeof p === "string" ? p : p.text ?? "");
const charCount = (c?: ChapterContent | null) =>
  !c ? 0 : (c.headline ?? "").length + (c.sections ?? []).reduce((a, s) => a + (s.paragraphs ?? []).reduce((b, p) => b + paraText(p).length, 0) + (s.action ?? "").length, 0) + (c.closing ?? "").length;

/** 장 하나 - 손님이 보는 글 그대로(제목, 굵은 한 줄, 문단, 해 볼 것, 근거 표, 단정 못 하는 것) */
function ChapterBody({ ch, open: open0 }: { ch: Chapter; open: boolean }) {
  const [open, setOpen] = useState(open0);
  const c = ch.content;
  const st = READING_STATUS[String(ch.status)];
  return (
    <div className="mb-3 overflow-hidden rounded-lg border bg-card">
      <button type="button" onClick={() => setOpen(!open)} className="flex w-full items-center gap-2 border-b bg-muted/40 px-4 py-2.5 text-left">
        <span className="tnum flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-[12px] font-bold text-primary-foreground">{ch.seq ?? ch.no ?? "-"}</span>
        <span className="min-w-0 flex-1 truncate text-[14px] font-semibold">{c?.title ?? ch.title ?? ch.key}</span>
        {ch.tier && <StatusBadge tone={ch.tier === "free" ? "neutral" : "primary"}>{TIER[ch.tier] ?? ch.tier}</StatusBadge>}
        {st && <StatusBadge tone={st.tone}>{st.label}</StatusBadge>}
        <span className="tnum text-[11.5px] text-muted-foreground">{fmtNum(charCount(c))}자</span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="px-5 py-4 text-[14px] leading-[1.75]">
          {!c ? <p className="text-muted-foreground">아직 글이 없어요.</p> : (
            <>
              {c.headline && <p className="mb-4 text-[16px] font-bold leading-snug text-primary">{c.headline}</p>}
              {(c.sections ?? []).map((s, i) => (
                <div key={i} className="mb-4 last:mb-0">
                  {s.heading && <h4 className="mb-1.5 text-[14.5px] font-bold">{s.heading}</h4>}
                  {(s.paragraphs ?? []).map((p, j) => <p key={j} className="mb-2 whitespace-pre-line">{paraText(p)}</p>)}
                  {s.action && (
                    <div className="mt-2 flex gap-2 rounded-md border border-primary/30 bg-primary/[0.05] px-3 py-2 text-[13.5px]">
                      <Lightbulb className="mt-1 h-4 w-4 shrink-0 text-primary" /><span><b>해 볼 것</b> {s.action}</span>
                    </div>
                  )}
                </div>
              ))}
              {c.closing && <p className="mt-3 whitespace-pre-line border-t pt-3 text-muted-foreground">{c.closing}</p>}
              {/* 12/14: 표는 rows 그대로(손님 화면과 같은 칸). items 가 {area, verdict} 같은 모양이면 v 가 없어 빈 점으로 보였고, rows 만 있는 표(원국 나란히, 속궁합 셈, 열두 달)는 아예 빠졌다 */}
              {(c.tables ?? []).filter((t) => (t.rows?.length ?? 0) > 0 || (t.items?.length ?? 0) > 0).map((t, i) => {
                const rows = t.rows?.length ? t.rows.map((r) => r.map((x) => String(x ?? ""))) : t.items!.map((it) => [String(it.v ?? "")]);
                const head = (t.columns ?? []).some((h) => h) ? t.columns! : null;
                return (
                  <div key={i} className="mt-4 rounded-md bg-muted/50 px-3 py-2 text-[12.5px]">
                    <div className="mb-1 font-semibold text-muted-foreground">{t.title ?? "근거"}</div>
                    <table className="w-full border-collapse">
                      {head && <thead><tr>{head.map((h, j) => <th key={j} className="border-b px-1.5 py-1 text-left font-semibold text-muted-foreground">{h}</th>)}</tr></thead>}
                      <tbody>{rows.map((r, j) => <tr key={j} className="align-top">{r.map((x, k) => <td key={k} className={`border-b border-border/50 px-1.5 py-1 ${k === 0 && r.length > 1 ? "whitespace-nowrap font-medium" : ""}`}>{x}</td>)}</tr>)}</tbody>
                    </table>
                    {t.note && <p className="mt-1.5 text-[11.5px] text-muted-foreground">{t.note}</p>}
                  </div>
                );
              })}
              {(c.uncertain?.length ?? 0) > 0 && (
                <div className="mt-3 text-[12.5px] text-muted-foreground">
                  <b>단정하지 않은 것</b>
                  <ul className="list-disc pl-4">{c.uncertain!.map((u, j) => <li key={j}>{u}</li>)}</ul>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}

/** 결과지 서랍 - GET /readings/{id}: 손님이 넣은 정보와 질문, 장마다 실제 글, 만든 기록, 실패면 다시 시도 */
export default function ReadingDrawer({ id }: { id: string }) {
  const { data, loading, error, reload } = useApi<ReadingDetail>(`/readings/${encodeURIComponent(id)}`);
  const [busy, setBusy] = useState(false);
  const r = data?.reading ?? (data as ReadingDetail["reading"]);
  const st = READING_STATUS[String(r?.status ?? "")];
  const failed = r?.status === "FAILED" || r?.status === "PARTIAL";
  const chapters = data?.chapters ?? [];
  const inp = (r?.input ?? null) as Record<string, unknown> | null;
  const self = (inp?.self ?? null) as Record<string, unknown> | null;
  const partner = (inp?.partner ?? null) as Record<string, unknown> | null;
  const draft = (inp?.draft ?? {}) as Record<string, unknown>;
  const extras = (inp?.extras ?? {}) as Record<string, unknown>;
  const question = String(draft.question ?? extras.question ?? draft.concern ?? extras.concern ?? "") || null;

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
          <div className="mb-4 flex items-center justify-between gap-3 rounded-lg border bg-muted/30 px-4 py-2.5 text-[13px]">
            <span className="text-muted-foreground">손님이 보는 결과지 화면(방 색, 장 표지, 표, 봉인) 그대로 새 창에서 봐요.</span>
            <Button size="sm" onClick={() => openCustomerView(id)}><ExternalLink className="mr-1 h-4 w-4" />손님 화면으로 보기</Button>
          </div>
          {(self || question) && (
            <div className="mb-4 rounded-lg border-2 border-primary/30 bg-primary/[0.04] p-4 text-[13px]">
              {question && <p className="mb-2 text-[15px] font-bold">“{question}”</p>}
              {self && <div><span className="text-muted-foreground">본인 </span><b>{String(self.name ?? "-")}</b>, {GENDER[String(self.gender)] ?? "-"}, {birthText(self)}</div>}
              {partner && <div className="mt-0.5"><span className="text-muted-foreground">상대 </span><b>{String(partner.name ?? "-")}</b>, {GENDER[String(partner.gender)] ?? "-"}, {birthText(partner)}</div>}
            </div>
          )}

          <SubTitle>손님이 받은 글 ({fmtNum(chapters.length)}장, {fmtNum(chapters.reduce((a, c) => a + charCount(c.content), 0))}자)</SubTitle>
          {chapters.length === 0 ? <EmptyBox>아직 장이 없어요.</EmptyBox> : chapters.map((c, i) => <ChapterBody key={c.key ?? i} ch={c} open={chapters.length <= 3 || i === 0} />)}

          <SubTitle>만든 기록</SubTitle>
          <div className="rounded-lg border bg-card px-4 py-1">
            <Field label="회원">{r?.userIdx ? <LinkText onClick={() => openDrawer("user", r.userIdx!)}>{r.userName ?? `#${r.userIdx}`}</LinkText> : "-"}</Field>
            <Field label="주문">{r?.orderNo ? <LinkText onClick={() => openDrawer("order", r.orderNo!)}>{r.orderNo}</LinkText> : "-"}</Field>
            <Field label="시작, 끝남">{fmtDateTime(r?.startedAt)} ~ {fmtDateTime(r?.finishedAt ?? r?.doneAt)}</Field>
            {r?.chapterTotal != null && <Field label="장">{fmtNum(r.chapterDone)} / {fmtNum(r.chapterTotal)} 끝남</Field>}
            {r?.model && <Field label="모델">{String(r.model)}</Field>}
            <Field label="걸린 시간">{r?.elapsedSec ?? r?.seconds ? fmtDuration(r?.elapsedSec ?? r?.seconds) : "-"}</Field>
            {(r?.attempts ?? r?.tries) != null && <Field label="시도">{fmtNum(r?.attempts ?? r?.tries)}번</Field>}
            {(r?.lastError ?? r?.error ?? r?.errorMessage) && <Field label="오류"><span className="break-all text-destructive">{r?.lastError ?? r?.error ?? r?.errorMessage}</span></Field>}
          </div>
          <MiniTable rows={chapters} empty="장 정보가 없어요." cols={[
            { h: "#", c: (c) => String(c.no ?? c.seq ?? "-") },
            { h: "장", c: (c) => c.title ?? c.key ?? "-" },
            { h: "상태", c: (c) => { const s = READING_STATUS[String(c.status)]; return s ? <StatusBadge tone={s.tone}>{s.label}</StatusBadge> : c.status ?? "-"; } },
            { h: "시도", right: true, c: (c) => (c.attempts != null ? fmtNum(c.attempts) : "-") },
            { h: "걸림", right: true, c: (c) => (c.latencyMs != null ? fmtDuration(num(c.latencyMs) / 1000) : "-") },
            {
              h: "문제", c: (c) => {
                const v = Array.isArray(c.validatorErrors) ? c.validatorErrors.length : 0;
                const cut = c.stopReason && c.stopReason !== "end_turn" ? `중간에 끊김(${c.stopReason})` : "";
                const t = [c.error, cut, v ? `검사 ${v}건` : ""].filter(Boolean).join(", ");
                return t ? <span className="text-destructive">{t}</span> : <span className="text-muted-foreground">없음</span>;
              },
            },
          ]} />
        </>
      )}
    </DrawerFrame>
  );
}
