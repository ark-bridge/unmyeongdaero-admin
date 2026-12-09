import { useEffect, useState } from "react";
import { CheckCircle2, Clock, Inbox, Lock } from "lucide-react";
import AdminLayout from "@/components/admin/AdminLayout";
import { LinkText } from "@/components/admin/drawer-host";
import {
  DataTable, ErrorBox, FilterChips, PageHeader, SearchInput, StatTile, StatusBadge,
  selectCls, useDebounced, type Column,
} from "@/components/admin/kit";
import { Button } from "@/components/ui/button";
import { useAdminList } from "@/hooks/use-admin-list";
import { useApi } from "@/hooks/use-api";
import { DRAWER_CHANGED, openDrawer } from "@/lib/drawer-store";
import { fmtDateTime, fmtNum, maskName } from "@/lib/format";
import {
  INQUIRY_CATEGORIES, INQUIRY_STATUS,
  type InquiryRow, type InquirySummary,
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
  // 서랍(전역)에서 답하거나 닫으면 목록과 숫자를 다시
  useEffect(() => {
    const on = () => reloadAll();
    window.addEventListener(DRAWER_CHANGED, on);
    return () => window.removeEventListener(DRAWER_CHANGED, on);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
        onRowClick={(r) => { setOpenId(r.id); openDrawer("inquiry", r.id, { fresh: true }); }}
        selectedKey={openId}
        rowClassName={(r) => (r.status === "WAITING" ? "font-medium" : undefined)}
        page={list.page}
        totalPages={list.totalPages}
        total={list.total}
        onPage={list.setPage}
      />
    </AdminLayout>
  );
}

