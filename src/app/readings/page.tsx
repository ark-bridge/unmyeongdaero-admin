import { useEffect, useState } from "react";
import { CheckCircle2, Clock, Loader2, RotateCcw, XCircle } from "lucide-react";
import { toast } from "sonner";
import AdminLayout from "@/components/admin/AdminLayout";
import { ProductSelect } from "@/components/admin/ProductSelect";
import { DataTable, FilterChips, PageHeader, SearchInput, StatTile, StatusBadge, useDebounced, type Column, ProductName } from "@/components/admin/kit";
import { PeriodBar } from "@/components/admin/track-kit";
import { LinkText } from "@/components/admin/drawer-host";
import { Button } from "@/components/ui/button";
import { useAdminList } from "@/hooks/use-admin-list";
import { useApi, errorText } from "@/hooks/use-api";
import { DRAWER_CHANGED, openDrawer } from "@/lib/drawer-store";
import { fmtDateTime, fmtDuration, fmtNum, num, qs } from "@/lib/format";
import { usePeriod } from "@/lib/period";
import { READING_STATUS, readingsApi, type ReadingRow } from "@/services/readings";

type St = "" | "QUEUED" | "GENERATING" | "READY" | "PARTIAL" | "FAILED";
const OPTIONS: { value: St; label: string }[] = [
  { value: "", label: "전체" },
  { value: "QUEUED", label: "대기" },
  { value: "GENERATING", label: "만드는 중" },
  { value: "READY", label: "완료" },
  { value: "PARTIAL", label: "일부만 됨" },
  { value: "FAILED", label: "실패" },
];

const rid = (r: ReadingRow) => r.id ?? r.readingId ?? "";

/** 8절 풀이 결과지 - 생성 상태, 걸린 시간, 실패 다시 시도 */
export default function ReadingsPage() {
  const [p] = usePeriod();
  // 대시보드 "지금 볼 일" 에서 ?status=FAILED 로 들어온다
  const [status, setStatus] = useState<St>(() => (new URLSearchParams(window.location.search).get("status") ?? "") as St);
  const [slug, setSlug] = useState("");
  const dslug = useDebounced(slug.trim());
  const [busyId, setBusyId] = useState<string | null>(null);
  const list = useAdminList<ReadingRow>("/readings", { status, slug: dslug, from: p.from, to: p.to, size: 20 }, [status, dslug, p.from, p.to]);
  // 상태별 수 - 서버가 counts 를 주면 쓴다(목록 응답 또는 /readings?size=1 의 counts)
  const counts = useApi<{ counts?: Record<string, number>; summary?: Record<string, number> }>(`/readings${qs({ slug: dslug, from: p.from, to: p.to, page: 1, size: 1 })}`);
  const c = counts.data?.summary ?? counts.data?.counts;

  useEffect(() => {
    const on = () => { list.reload(); counts.reload(); };
    window.addEventListener(DRAWER_CHANGED, on);
    return () => window.removeEventListener(DRAWER_CHANGED, on);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const retry = async (r: ReadingRow) => {
    const id = String(rid(r));
    setBusyId(id);
    try {
      await readingsApi.retry(id);
      toast.success("다시 줄 세웠어요");
      list.reload();
      counts.reload();
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setBusyId(null);
    }
  };

  const cnt = (...keys: string[]) => keys.reduce((a, k) => a + num(c?.[k]), 0);

  const columns: Column<ReadingRow>[] = [
    { key: "id", header: "번호", width: 90, cell: (r) => <span className="tnum">{String(rid(r))}</span> },
    { key: "user", header: "회원", cell: (r) => (r.userIdx ? <LinkText onClick={() => openDrawer("user", r.userIdx!)}>{r.userName ?? `#${r.userIdx}`}</LinkText> : "-") },
    { key: "slug", header: "상품", cell: (r) => (r.slug ? <ProductName slug={r.slug} /> : r.productName ?? "-") },
    { key: "status", header: "상태", cell: (r) => { const s = READING_STATUS[String(r.status)]; return s ? <StatusBadge tone={s.tone} dot>{s.label}</StatusBadge> : r.status ?? "-"; } },
    { key: "sec", header: "걸린 시간", align: "right", cell: (r) => (r.elapsedSec ?? r.seconds) != null ? fmtDuration(r.elapsedSec ?? r.seconds) : "-" },
    { key: "err", header: "오류", hideBelow: "lg", cell: (r) => <span className="line-clamp-1 max-w-[240px] text-[12px] text-destructive" title={r.lastError ?? r.error ?? r.errorMessage}>{r.lastError ?? r.error ?? r.errorMessage ?? ""}</span> },
    { key: "ch", header: "장", align: "right", cell: (r) => (r.chapterTotal != null ? <span className="tnum">{fmtNum(r.chapterDone)}/{fmtNum(r.chapterTotal)}</span> : "-") },
    { key: "at", header: "줄 선 때", cell: (r) => fmtDateTime(r.queuedAt ?? r.createdAt) },
    {
      key: "act", header: "", align: "right", cell: (r) => (r.status === "FAILED" || r.status === "PARTIAL") ? (
        <Button size="sm" variant="outline" className="h-7" disabled={busyId === String(rid(r))} onClick={(e: React.MouseEvent) => { e.stopPropagation(); retry(r); }}>
          <RotateCcw className="mr-1 h-3.5 w-3.5" />다시 시도
        </Button>
      ) : null,
    },
  ];

  return (
    <AdminLayout activeTab="readings">
      <PageHeader title="풀이 결과지" count={list.total} description="결과지가 잘 만들어지는지 봐요. 실패한 것은 다시 시도하면 워커가 다시 집어 가요." actions={<PeriodBar onReload={() => { list.reload(); counts.reload(); }} loading={list.loading} />} />
      {c && (
        <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-5">
          <StatTile label="대기" value={fmtNum(cnt("QUEUED", "PENDING", "WAITING"))} icon={<Clock className="h-5 w-5" />} onClick={() => setStatus("QUEUED")} />
          <StatTile label="만드는 중" value={fmtNum(cnt("GENERATING", "RUNNING"))} icon={<Loader2 className="h-5 w-5" />} tone="primary" onClick={() => setStatus("GENERATING")} />
          <StatTile label="완료" value={fmtNum(cnt("READY", "DONE"))} icon={<CheckCircle2 className="h-5 w-5" />} tone="success" onClick={() => setStatus("READY")} />
          <StatTile label="일부만 됨" value={fmtNum(cnt("PARTIAL"))} icon={<Clock className="h-5 w-5" />} tone="warning" onClick={() => setStatus("PARTIAL")} />
          <StatTile label="실패" value={fmtNum(cnt("FAILED", "ERROR"))} icon={<XCircle className="h-5 w-5" />} tone="danger" onClick={() => setStatus("FAILED")} />
        </div>
      )}
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <FilterChips value={status} onChange={setStatus} options={OPTIONS} />
        <ProductSelect value={slug} onChange={setSlug} />
      </div>
      <DataTable
        columns={columns}
        rows={list.items}
        rowKey={(r) => String(rid(r))}
        loading={list.loading}
        error={list.error}
        empty="이 기간에 만든 결과지가 없어요."
        onRowClick={(r) => openDrawer("reading", String(rid(r)), { fresh: true })}
        page={list.page}
        totalPages={list.totalPages}
        total={list.total}
        onPage={list.setPage}
      />
    </AdminLayout>
  );
}
