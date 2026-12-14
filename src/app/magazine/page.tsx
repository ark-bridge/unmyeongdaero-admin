import { useState } from "react";
import { ArrowRightLeft, Eye, ExternalLink, Plus, Search, Users } from "lucide-react";
import { toast } from "sonner";
import AdminLayout from "@/components/admin/AdminLayout";
import MagazineEditor from "@/components/admin/MagazineEditor";
import { DataTable, FilterChips, PageHeader, SearchInput, StatTile, StatusBadge, selectCls, useDebounced, type Column } from "@/components/admin/kit";
import { useApi } from "@/hooks/use-api";
import { Button } from "@/components/ui/button";
import { useAdminList } from "@/hooks/use-admin-list";
import { errorText } from "@/hooks/use-api";
import { fmtNum } from "@/lib/format";
import { MAG_HUBS, MAG_STATUS, SITE, hubLabel, imgUrl, magApi, type MagRow, type MagStats } from "@/services/magazine";

type St = "" | "PUBLISHED" | "DRAFT" | "HIDDEN";
const today = () => new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10);
const daysAgo = (n: number) => new Date(Date.now() + 9 * 3600_000 - (n - 1) * 86400_000).toISOString().slice(0, 10);
type Days = "1" | "7" | "30" | "90";

/**
 * 사주 매거진(12/14) - 사이트 /magazine 글. 목록(상태, 주제, 검색) → 줄을 누르면 쓰기 화면.
 * 발행일이 오늘보다 뒤면 그날 사이트에 열린다(예약). 지우기 대신 숨기기.
 */
export default function MagazinePage() {
  const [status, setStatus] = useState<St>("");
  const [hub, setHub] = useState("");
  const [q, setQ] = useState("");
  const dq = useDebounced(q.trim(), 300);
  const [days, setDays] = useState<Days>("30");
  const from = daysAgo(Number(days));
  const list = useAdminList<MagRow>("/magazine", { status, hub, q: dq, from, size: 50 }, [status, hub, dq, from]);
  const sum = useApi<MagStats>(`/magazine/summary?from=${from}`);
  const [edit, setEdit] = useState<number | "new" | null>(null);

  const quick = async (r: MagRow, s: "PUBLISHED" | "HIDDEN") => {
    try {
      await magApi.status(r.id, s);
      toast.success(s === "PUBLISHED" ? "발행했어요" : "숨겼어요");
      list.reload();
    } catch (e) {
      toast.error(errorText(e));
    }
  };

  if (edit !== null) {
    return (
      <AdminLayout activeTab="magazine">
        <MagazineEditor
          id={edit === "new" ? null : edit}
          onClose={(changed) => {
            setEdit(null);
            if (changed) list.reload();
          }}
        />
      </AdminLayout>
    );
  }

  const cols: Column<MagRow>[] = [
    {
      key: "img", header: "", width: 56,
      cell: (r) => (r.heroImage ? <img src={imgUrl(r.heroImage)} alt="" className="h-12 w-10 rounded object-cover" style={{ objectPosition: "50% 25%" }} /> : <div className="h-12 w-10 rounded bg-muted" />),
    },
    {
      key: "st", header: "상태", width: 96,
      cell: (r) => {
        const m = MAG_STATUS[r.status];
        const wait = r.status === "PUBLISHED" && r.publishedOn > today();
        return <StatusBadge tone={wait ? "info" : m?.tone ?? "neutral"} dot>{wait ? "예약" : m?.label ?? r.status}</StatusBadge>;
      },
    },
    { key: "hub", header: "주제", width: 88, cell: (r) => hubLabel(r.hub) },
    {
      key: "title", header: "제목",
      cell: (r) => (
        <div className="max-w-[460px]">
          <p className="line-clamp-1 font-medium">{Number(r.featured) ? <span className="mr-1 text-amber-600">★</span> : null}{r.title}</p>
          <p className="line-clamp-1 text-[12px] text-muted-foreground">{r.keyword ? `${r.keyword}  ` : ""}/magazine/{r.slug}</p>
        </div>
      ),
    },
    { key: "pub", header: "발행일", width: 100, cell: (r) => r.publishedOn },
    { key: "views", header: "조회", width: 64, align: "right", cell: (r) => <span className="font-semibold">{fmtNum(r.stats?.views)}</span> },
    { key: "vis", header: "방문자", width: 64, align: "right", cell: (r) => fmtNum(r.stats?.visitors) },
    { key: "sch", header: "검색 유입", width: 76, align: "right", cell: (r) => (Number(r.stats?.search) ? <span className="font-semibold text-emerald-700">{fmtNum(r.stats?.search)}</span> : <span className="text-muted-foreground">0</span>) },
    { key: "blog", header: "블로그 유입", width: 84, align: "right", hideBelow: "md", cell: (r) => fmtNum(r.stats?.blog) },
    { key: "moved", header: "풀이로 이동", width: 84, align: "right", hideBelow: "md", cell: (r) => fmtNum(r.stats?.moved) },
    {
      key: "act", header: "", width: 170, align: "right",
      cell: (r) => (
        <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          {r.status === "PUBLISHED" && r.publishedOn <= today() ? (
            <Button variant="ghost" size="sm" className="h-7 px-2" asChild>
              <a href={`${SITE}/magazine/${r.slug}`} target="_blank" rel="noreferrer" aria-label="사이트에서 보기"><ExternalLink className="h-3.5 w-3.5" /></a>
            </Button>
          ) : null}
          {r.status === "PUBLISHED" ? (
            <Button variant="outline" size="sm" className="h-7 px-2" onClick={() => quick(r, "HIDDEN")}>숨기기</Button>
          ) : (
            <Button size="sm" className="h-7 px-2" onClick={() => quick(r, "PUBLISHED")}>발행</Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <AdminLayout activeTab="magazine">
      <PageHeader
        title="사주 매거진"
        count={list.total}
        description={<>사이트 <a className="underline" href={`${SITE}/magazine`} target="_blank" rel="noreferrer">/magazine</a> 글이에요. 발행하면 5분 안에 사이트와 사이트맵에 들어가요. ★ 는 첫 화면 큰 캐러셀에 올린 글이에요.</>}
        actions={<Button onClick={() => setEdit("new")}><Plus className="mr-1 h-4 w-4" /> 새 글</Button>}
      />
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span className="text-[12px] text-muted-foreground">기간</span>
        <FilterChips
          value={days}
          onChange={setDays}
          options={[
            { value: "1", label: "오늘" },
            { value: "7", label: "7일" },
            { value: "30", label: "30일" },
            { value: "90", label: "90일" },
          ]}
        />
      </div>
      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-5">
        <StatTile label="조회" value={sum.data ? fmtNum(sum.data.views) : "-"} sub="매거진 전체 페이지 본 횟수" icon={<Eye className="h-4 w-4" />} />
        <StatTile label="방문자" value={sum.data ? fmtNum(sum.data.visitors) : "-"} sub="본 사람(기기 기준)" icon={<Users className="h-4 w-4" />} />
        <StatTile label="검색 유입" value={sum.data ? fmtNum(sum.data.search) : "-"} sub="네이버 검색, 구글, 다음에서 바로" icon={<Search className="h-4 w-4" />} tone="success" />
        <StatTile label="블로그 유입" value={sum.data ? fmtNum(sum.data.blog) : "-"} sub="네이버 블로그 글에서" />
        <StatTile label="풀이로 이동" value={sum.data ? fmtNum(sum.data.moved) : "-"} sub="글 보고 풀이, 무료 방으로" icon={<ArrowRightLeft className="h-4 w-4" />} tone="primary" />
      </div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <FilterChips
          value={status}
          onChange={setStatus}
          options={[
            { value: "", label: "전체" },
            { value: "PUBLISHED", label: "발행" },
            { value: "DRAFT", label: "쓰는 중" },
            { value: "HIDDEN", label: "숨김" },
          ]}
        />
        <select value={hub} onChange={(e) => setHub(e.target.value)} className={selectCls} aria-label="주제">
          <option value="">주제 전체</option>
          {MAG_HUBS.map((h) => (
            <option key={h.value} value={h.value}>{h.label}</option>
          ))}
        </select>
        <SearchInput value={q} onChange={setQ} placeholder="제목, 주소, 검색어" className="w-64" />
        <span className="ml-auto text-[12px] text-muted-foreground">{fmtNum(list.total)}개</span>
      </div>
      <DataTable
        columns={cols}
        rows={list.items}
        rowKey={(r) => r.id}
        loading={list.loading}
        error={list.error}
        empty="글이 없어요."
        onRowClick={(r) => setEdit(r.id)}
        page={list.page}
        totalPages={list.totalPages}
        total={list.total}
        onPage={list.setPage}
      />
    </AdminLayout>
  );
}
