import { useEffect, useState } from "react";
import { CheckCircle2, Clock, Inbox, Lock, Send } from "lucide-react";
import { toast } from "sonner";
import AdminLayout from "@/components/admin/AdminLayout";
import { LinkText } from "@/components/admin/drawer-host";
import {
  ConfirmDialog, DataTable, DetailDrawer, ErrorBox, Field, FilterChips, PageHeader, SearchInput, Section, StatTile, StatusBadge,
  selectCls, useDebounced, type Column,
} from "@/components/admin/kit";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useAdminList } from "@/hooks/use-admin-list";
import { errorText, useApi } from "@/hooks/use-api";
import { openDrawer } from "@/lib/drawer-store";
import { fmtDateTime, fmtNum, maskName } from "@/lib/format";
import {
  ANSWER_MAX, INQUIRY_CATEGORIES, INQUIRY_STATUS, inquiryApi,
  type InquiryDetail, type InquiryRow, type InquirySummary,
} from "@/services/inquiries";

type St = "" | "WAITING" | "ANSWERED" | "CLOSED";

const badge = (s?: string | null) => {
  const m = INQUIRY_STATUS[String(s ?? "")];
  return m ? <StatusBadge tone={m.tone} dot>{m.label}</StatusBadge> : <StatusBadge>{s ?? "-"}</StatusBadge>;
};

/** 9-1절 1:1 문의 - 목록(상태, 분류, 기간, 검색), 줄을 누르면 오른쪽 서랍에서 질문 보기, 답변 쓰기(고쳐 쓰기), 닫기 */
export default function InquiriesPage() {
  const [status, setStatus] = useState<St>("WAITING");
  const [category, setCategory] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [q, setQ] = useState("");
  const dq = useDebounced(q.trim(), 300);
  const list = useAdminList<InquiryRow>("/inquiries", { status, category, from, to, q: dq, size: 30 }, [status, category, from, to, dq]);
  const sum = useApi<InquirySummary>("/inquiries/summary");
  const [openId, setOpenId] = useState<number | null>(null);

  const reloadAll = () => {
    list.reload();
    sum.reload();
  };

  const cols: Column<InquiryRow>[] = [
    { key: "status", header: "상태", width: 96, cell: (r) => badge(r.status) },
    { key: "cat", header: "분류", width: 84, cell: (r) => r.category ?? "-" },
    { key: "title", header: "제목", cell: (r) => <span className="line-clamp-1 max-w-[420px] font-medium">{r.title ?? "-"}</span> },
    { key: "user", header: "회원", cell: (r) => (r.userIdx ? <LinkText onClick={() => openDrawer("user", r.userIdx!, { fresh: true })}>{maskName(r.userName)} #{r.userIdx}</LinkText> : "-") },
    { key: "order", header: "관련 주문", hideBelow: "lg", cell: (r) => (r.relatedOrderNo ? <LinkText onClick={() => openDrawer("order", r.relatedOrderNo!, { fresh: true })}><span className="font-mono text-[12px]">{r.relatedOrderNo}</span></LinkText> : <span className="text-muted-foreground">-</span>) },
    { key: "reg", header: "받은 때", cell: (r) => fmtDateTime(r.regDate) },
    { key: "ans", header: "답한 때", hideBelow: "md", cell: (r) => (r.answeredAt ? fmtDateTime(r.answeredAt) : <span className="text-muted-foreground">-</span>) },
  ];

  const s = sum.data;
  return (
    <AdminLayout activeTab="inquiries">
      <PageHeader title="1:1 문의" count={list.total} description="회원이 남긴 문의에 답해요. 답변은 회원의 문의내역에 바로 보여요." />
      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatTile label="답변 대기" value={s ? fmtNum(s.waiting) : "-"} icon={<Clock className="h-4 w-4" />} tone={s && Number(s.waiting) > 0 ? "warning" : "default"} onClick={() => setStatus("WAITING")} />
        <StatTile label="답변 완료" value={s ? fmtNum(s.answered) : "-"} icon={<CheckCircle2 className="h-4 w-4" />} tone="success" onClick={() => setStatus("ANSWERED")} />
        <StatTile label="닫음" value={s ? fmtNum(s.closed) : "-"} icon={<Lock className="h-4 w-4" />} onClick={() => setStatus("CLOSED")} />
        <StatTile label="전체" value={s ? fmtNum(s.total) : "-"} icon={<Inbox className="h-4 w-4" />} onClick={() => setStatus("")} />
      </div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <FilterChips
          value={status}
          onChange={setStatus}
          options={[
            { value: "WAITING", label: "답변 대기" },
            { value: "ANSWERED", label: "답변 완료" },
            { value: "CLOSED", label: "닫음" },
            { value: "", label: "전체" },
          ]}
        />
        <select value={category} onChange={(e) => setCategory(e.target.value)} className={selectCls} aria-label="분류">
          <option value="">분류 전체</option>
          {INQUIRY_CATEGORIES.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
        <div className="flex items-center gap-1 text-[12px] text-muted-foreground">
          <input type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} className={selectCls} aria-label="받은 날 시작" />
          <span>~</span>
          <input type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} className={selectCls} aria-label="받은 날 끝" />
          {from || to ? (
            <Button size="sm" variant="ghost" className="h-8" onClick={() => { setFrom(""); setTo(""); }}>기간 지우기</Button>
          ) : null}
        </div>
        <SearchInput value={q} onChange={setQ} placeholder="제목, 내용, 주문번호, 회원 번호" className="w-64" />
      </div>
      <DataTable
        columns={cols}
        rows={list.items}
        rowKey={(r) => r.id}
        loading={list.loading}
        error={list.error}
        empty={status === "WAITING" ? "답변을 기다리는 문의가 없어요." : "문의가 없어요."}
        onRowClick={(r) => setOpenId(r.id)}
        selectedKey={openId}
        rowClassName={(r) => (r.status === "WAITING" ? "font-medium" : undefined)}
        page={list.page}
        totalPages={list.totalPages}
        total={list.total}
        onPage={list.setPage}
      />
      <InquiryDrawer id={openId} onClose={() => setOpenId(null)} onChanged={reloadAll} onOpen={setOpenId} />
    </AdminLayout>
  );
}

/** 문의 서랍 - 질문, 회원, 관련 주문, 같은 회원의 다른 문의, 답변 쓰기와 닫기 */
function InquiryDrawer({ id, onClose, onChanged, onOpen }: { id: number | null; onClose: () => void; onChanged: () => void; onOpen: (id: number) => void }) {
  const d = useApi<InquiryDetail>(id != null ? `/inquiries/${id}` : null);
  const iq = d.data?.inquiry;
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);

  useEffect(() => {
    setAnswer(iq?.answer ?? "");
  }, [iq?.id, iq?.answer]);

  const answered = iq?.status === "ANSWERED" || !!iq?.answer;
  const dirty = answer.trim() !== (iq?.answer ?? "").trim();

  const send = async () => {
    if (!iq || !answer.trim()) return;
    setBusy(true);
    try {
      await inquiryApi.answer(iq.id, answer.trim());
      toast.success(answered ? "답변을 고쳤어요" : "답변을 보냈어요");
      d.reload();
      onChanged();
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const close = async () => {
    if (!iq) return;
    setBusy(true);
    try {
      await inquiryApi.close(iq.id);
      toast.success("문의를 닫았어요");
      setConfirmClose(false);
      d.reload();
      onChanged();
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <DetailDrawer
      open={id != null}
      onClose={onClose}
      width={620}
      title={iq ? <span className="flex items-center gap-2">{badge(iq.status)}<span className="line-clamp-1">{iq.title}</span></span> : "문의"}
      description={iq ? `${iq.category ?? "-"}, ${fmtDateTime(iq.regDate)} 받음, 문의 번호 ${iq.publicId ?? iq.id}` : undefined}
      footer={
        iq ? (
          <>
            {iq.status !== "CLOSED" ? (
              <Button variant="outline" onClick={() => setConfirmClose(true)} disabled={busy}>
                <Lock className="mr-1 h-4 w-4" />닫기
              </Button>
            ) : null}
            <Button onClick={() => void send()} disabled={busy || !answer.trim() || !dirty || answer.length > ANSWER_MAX}>
              <Send className="mr-1 h-4 w-4" />
              {answered ? "답변 고치기" : "답변 보내기"}
            </Button>
          </>
        ) : undefined
      }
    >
      {d.error ? (
        <ErrorBox error={d.error} onRetry={d.reload} />
      ) : !iq ? (
        <p className="py-10 text-center text-[13px] text-muted-foreground">불러오는 중…</p>
      ) : (
        <>
          <Section title="문의 내용">
            <p className="whitespace-pre-line py-3 text-[14px] leading-relaxed">{iq.body}</p>
          </Section>

          <Section title="회원과 주문">
            <Field label="회원">
              {iq.userIdx ? (
                <LinkText onClick={() => openDrawer("user", iq.userIdx!)}>
                  {maskName(d.data?.user?.userName ?? iq.userName)} #{iq.userIdx}
                </LinkText>
              ) : "-"}
              {d.data?.user?.regDate ? <span className="ml-2 text-[12px] text-muted-foreground">가입 {fmtDateTime(d.data.user.regDate)}</span> : null}
            </Field>
            <Field label="관련 풀이">{iq.relatedTitle ?? (iq.relatedItemId ? iq.relatedItemId : "고르지 않음")}</Field>
            <Field label="주문번호">
              {iq.relatedOrderNo ? <LinkText onClick={() => openDrawer("order", iq.relatedOrderNo!)}><span className="font-mono text-[12px]">{iq.relatedOrderNo}</span></LinkText> : "-"}
            </Field>
            {iq.attachmentUrl ? (
              <Field label="첨부">
                <a href={iq.attachmentUrl} target="_blank" rel="noreferrer" className="text-primary underline">열기</a>
              </Field>
            ) : null}
          </Section>

          <Section
            title="답변"
            right={iq.answeredAt ? <span className="text-[12px] text-muted-foreground">{fmtDateTime(iq.answeredAt)}{iq.answeredByName ? `, ${iq.answeredByName}` : ""}</span> : null}
          >
            <div className="py-3">
              <Textarea
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
                rows={8}
                maxLength={ANSWER_MAX}
                placeholder={"안녕하세요, 운명대로 고객센터예요.\n해요체로, 회원이 바로 할 일을 적어 주세요."}
                className="min-h-40 text-[14px] leading-relaxed"
              />
              <div className="mt-1 flex justify-between text-[12px] text-muted-foreground">
                <span>보내면 회원의 문의내역에 바로 보여요. 보낸 뒤에도 고칠 수 있어요.</span>
                <span className="tnum">{answer.length.toLocaleString()}/{ANSWER_MAX.toLocaleString()}</span>
              </div>
            </div>
          </Section>

          {d.data?.others?.length ? (
            <Section title={`이 회원의 다른 문의 ${d.data.others.length}건`}>
              <ul className="divide-y">
                {d.data.others.map((o) => (
                  <li key={o.id}>
                    <button type="button" onClick={() => onOpen(o.id)} className="flex w-full items-center gap-2 py-2.5 text-left text-[13px] hover:text-primary">
                      {badge(o.status)}
                      <span className="text-muted-foreground">{o.category}</span>
                      <span className="line-clamp-1 flex-1">{o.title}</span>
                      <span className="text-[12px] text-muted-foreground">{fmtDateTime(o.regDate)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </Section>
          ) : null}
        </>
      )}
      <ConfirmDialog
        open={confirmClose}
        onClose={() => setConfirmClose(false)}
        title="이 문의를 닫을까요?"
        description="더 답할 일이 없는 문의만 닫아요. 회원 화면에는 답변 완료로 보여요."
        confirmText="닫기"
        busy={busy}
        onConfirm={close}
      />
    </DetailDrawer>
  );
}
