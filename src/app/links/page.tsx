import { useCallback, useEffect, useRef, useState } from "react";
import { LayoutGrid, List, Plus } from "lucide-react";
import LinkCards, { sourceLabel } from "@/components/admin/LinkCards";
import AdminLayout from "@/components/admin/AdminLayout";
import { CopyButton, DataTable, FilterChips, PageHeader, SearchInput, StatTile, StatusBadge, useDebounced, type Column, type SortState } from "@/components/admin/kit";
import { PeriodBar } from "@/components/admin/track-kit";
import LinkFormDialog from "@/components/admin/LinkFormDialog";
import { Button } from "@/components/ui/button";
import { errorText } from "@/hooks/use-api";
import { DRAWER_CHANGED, openDrawer } from "@/lib/drawer-store";
import { fmtDate, fmtNum, fmtWon, num, pct } from "@/lib/format";
import { usePeriod } from "@/lib/period";
import { adminFetch } from "@/utils/api";
import { channelLabel, goUrl, type CampaignLink } from "@/services/links";

type Status = "" | "ACTIVE" | "PAUSED";
type Totals = { clicks: number; visitors: number; signups: number; payers: number; orders: number; revenue: number };
type LinkGroup = { source: string; count: number; clicks: number; visitors: number; payers: number; revenue: number };
type ListResp = { items: CampaignLink[]; total: number; page: number; size: number; summary: Totals; groups: LinkGroup[] };

const PAGE_SIZE = 40;
/** 정렬 - 서버가 조건에 맞는 링크 전부를 놓고 줄 세운다 */
const SORTS = [
  { value: "revenue", label: "매출순" },
  { value: "clicks", label: "클릭순" },
  { value: "visitors", label: "들어온순" },
  { value: "payers", label: "결제순" },
  { value: "recent", label: "새로 만든 순" },
];
const toServerSort = (k: string) => (k === "regDate" ? "recent" : k);
const fromServerSort = (k: string) => (k === "recent" ? "regDate" : k);

function useStored<T>(key: string, init: T): [T, (v: T) => void] {
  const [v, setV] = useState<T>(() => {
    try {
      const s = localStorage.getItem(key);
      return s == null ? init : (JSON.parse(s) as T);
    } catch {
      return init;
    }
  });
  const set = (x: T) => {
    setV(x);
    try {
      localStorage.setItem(key, JSON.stringify(x));
    } catch {}
  };
  return [v, set];
}

/**
 * 뿌리는 링크(4절) - 우리가 뿌린 링크로 들어온 사람이 결제까지 가는지 링크별로.
 * 주소 https://www.unmyeongdaero.co.kr/go/{code} 로 들어오면 lk 가 붙어 끝까지 따라간다.
 * 12/15: 100개만 받아 화면에서 줄 세우던 것 → 서버가 전부 놓고 정렬(매출순, 클릭순, 들어온순 …), 40개씩 이어 받기(무한 스크롤).
 * 위 합계와 유입처 탭 숫자도 서버가 링크 전부로 낸다.
 */
export default function LinksPage() {
  const [p] = usePeriod();
  const [status, setStatus] = useState<Status>("");
  const [q, setQ] = useState("");
  const dq = useDebounced(q.trim(), 300);
  const [sort, setSort] = useStored<SortState>("links_sort2", { key: "revenue", dir: "desc" });
  const [createOpen, setCreateOpen] = useState(false);
  // 12/10: 소재 이미지가 보이는 카드가 기본, 숫자 비교는 표로
  const [view, setView] = useState<"card" | "table">(() => {
    try {
      return localStorage.getItem("links_view") === "table" ? "table" : "card";
    } catch {
      return "card";
    }
  });
  const pickView = (v: "card" | "table") => {
    setView(v);
    try {
      localStorage.setItem("links_view", v);
    } catch {}
  };
  // 유입처(팬서브, 블로그 …) 탭 - 고른 것은 기억. "*" 는 전체, "" 는 출처 없음
  const [cat, setCat] = useStored<string>("links_cat2", "*");

  const [items, setItems] = useState<CampaignLink[]>([]);
  const [total, setTotal] = useState(0);
  const [summary, setSummary] = useState<Totals | null>(null);
  const [groups, setGroups] = useState<LinkGroup[]>([]);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const reqId = useRef(0);
  const source = cat === "*" ? "" : cat === "" ? "-" : cat;
  const filterKey = JSON.stringify([status, dq, source, sort.key, sort.dir, p.from, p.to, p.test, tick]);

  const fetchPage = useCallback(
    async (pg: number, keep: boolean, id: number) => {
      setLoading(true);
      setError(null);
      try {
        const qs = new URLSearchParams();
        const add = (k: string, v: string | number | undefined) => {
          if (v !== undefined && v !== "") qs.append(k, String(v));
        };
        add("status", status);
        add("q", dq);
        add("source", source);
        add("sort", toServerSort(sort.key));
        add("dir", sort.dir);
        add("from", p.from);
        add("to", p.to);
        add("includeTest", p.test ? 1 : "");
        add("page", pg);
        add("size", PAGE_SIZE);
        const d = await adminFetch<ListResp>(`/links?${qs}`);
        if (id !== reqId.current) return;
        setItems((prev) => (keep ? [...prev, ...d.items.filter((x) => !prev.some((y) => y.code === x.code))] : d.items));
        setTotal(d.total);
        setSummary(d.summary);
        setGroups(d.groups ?? []);
        setPage(pg);
      } catch (e) {
        if (id === reqId.current) setError(errorText(e));
      } finally {
        if (id === reqId.current) setLoading(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [filterKey],
  );

  useEffect(() => {
    const id = ++reqId.current;
    fetchPage(1, false, id);
  }, [fetchPage]);

  const hasMore = items.length < total;
  const more = useCallback(() => {
    if (loading || !hasMore || error) return;
    fetchPage(page + 1, true, reqId.current);
  }, [loading, hasMore, error, page, fetchPage]);

  // 바닥 가까이 오면 다음 40개
  const sentinel = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const el = sentinel.current;
    if (!el) return;
    const io = new IntersectionObserver((es) => {
      if (es.some((e) => e.isIntersecting)) more();
    }, { rootMargin: "800px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [more]);

  const reload = () => setTick((x) => x + 1);
  useEffect(() => {
    const on = () => setTick((x) => x + 1);
    window.addEventListener(DRAWER_CHANGED, on);
    return () => window.removeEventListener(DRAWER_CHANGED, on);
  }, []);

  const t = summary ?? { clicks: 0, visitors: 0, signups: 0, payers: 0, orders: 0, revenue: 0 };
  const loaded = !!summary && !error;
  const allCount = groups.reduce((a, g) => a + num(g.count), 0);
  const catOptions = [
    ...groups.map((g) => ({ value: g.source, label: sourceLabel(g.source || undefined), count: num(g.count) })),
    { value: "*", label: "전체", count: allCount || null },
  ];
  const curGroup = cat === "*" ? null : (groups.find((g) => g.source === cat) ?? null);
  // 기억해 둔 탭이 지금 조건에 없으면 전체로
  useEffect(() => {
    if (loaded && cat !== "*" && !curGroup && !dq && !status) setCat("*");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, cat, curGroup, dq, status]);

  const cols: Column<CampaignLink>[] = [
    {
      key: "name", header: "링크", width: 260, sticky: 0,
      cell: (r) => (
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="truncate font-semibold">{r.name}</span>
            {r.status === "PAUSED" && <StatusBadge>멈춤</StatusBadge>}
          </div>
          <div className="truncate text-[11.5px] text-muted-foreground">{channelLabel(r.channel)}, {r.targetPath}{r.utmCampaign ? `, ${r.utmCampaign}` : ""}</div>
        </div>
      ),
    },
    {
      key: "url", header: "뿌릴 주소", width: 250,
      cell: (r) => (
        <div className="flex items-center gap-1.5">
          <code className="truncate text-[12px] text-gold" title={r.url ?? goUrl(r.code)}>/go/{r.code}</code>
          <CopyButton text={r.url ?? goUrl(r.code)} />
        </div>
      ),
    },
    { key: "clicks", header: "클릭", align: "right", sortKey: "clicks", cell: (r) => <span className="tnum">{fmtNum(r.clicks)}</span> },
    { key: "visitors", header: "들어온 사람", align: "right", sortKey: "visitors", cell: (r) => <Two a={fmtNum(r.visitors)} b={pct(r.visitors, r.clicks)} title="클릭 대비" /> },
    { key: "signups", header: "가입", align: "right", sortKey: "signups", cell: (r) => <Two a={fmtNum(r.signups)} b={pct(r.signups, r.visitors)} title="들어온 사람 대비" /> },
    { key: "payers", header: "결제한 사람", align: "right", sortKey: "payers", cell: (r) => <Two a={fmtNum(r.payers)} b={pct(r.payers, r.visitors, 2)} title="들어온 사람 대비" strong /> },
    { key: "orders", header: "주문", align: "right", sortKey: "orders", hideBelow: "lg", cell: (r) => <span className="tnum">{fmtNum(r.orders)}</span> },
    { key: "revenue", header: "매출", align: "right", sortKey: "revenue", cell: (r) => <span className="tnum font-semibold">{fmtWon(r.revenue)}</span> },
    { key: "arpu", header: "들어온 1명당", align: "right", sortKey: "arpu", hideBelow: "lg", cell: (r) => <span className="tnum text-muted-foreground">{r.visitors ? fmtWon(Math.round(num(r.revenue) / num(r.visitors))) : "-"}</span> },
    { key: "regDate", header: "만든 날", sortKey: "regDate", hideBelow: "md", cell: (r) => <span className="text-muted-foreground">{fmtDate(r.regDate)}</span> },
  ];

  return (
    <AdminLayout activeTab="links">
      <PageHeader
        title="뿌리는 링크"
        count={loaded ? allCount || total : null}
        description="링크마다 클릭, 들어온 사람, 가입, 결제, 매출을 셉니다. 카드나 줄을 누르면 날짜별 숫자와 결제 목록이 나와요."
        actions={<>
          <PeriodBar onReload={reload} loading={loading} />
          <Button className="h-9" onClick={() => setCreateOpen(true)}><Plus className="mr-1 h-4 w-4" />링크 만들기</Button>
        </>}
      />

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-5">
        <StatTile label="클릭" value={loaded ? fmtNum(t.clicks) : "–"} />
        <StatTile label="들어온 사람" value={loaded ? fmtNum(t.visitors) : "–"} sub={loaded ? `클릭의 ${pct(t.visitors, t.clicks)}` : undefined} />
        <StatTile label="가입" value={loaded ? fmtNum(t.signups) : "–"} sub={loaded ? `들어온 사람의 ${pct(t.signups, t.visitors)}` : undefined} />
        <StatTile label="결제한 사람" tone="success" value={loaded ? fmtNum(t.payers) : "–"} sub={loaded ? `들어온 사람의 ${pct(t.payers, t.visitors, 2)}` : undefined} />
        <StatTile label="링크로 들어온 매출" tone="success" value={loaded ? fmtWon(t.revenue) : "–"} sub={loaded && t.visitors ? `들어온 1명당 ${fmtWon(Math.round(t.revenue / t.visitors))}` : undefined} />
      </div>

      {groups.length > 1 && (
        <div className="mb-3">
          <FilterChips value={groups.some((g) => g.source === cat) ? cat : "*"} onChange={setCat} options={catOptions} />
        </div>
      )}

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <FilterChips value={toServerSort(sort.key)} onChange={(v) => setSort({ key: fromServerSort(v), dir: "desc" })} options={SORTS} />
          <span className="mx-1 h-5 w-px bg-border" />
          <FilterChips value={status} onChange={setStatus} options={[{ value: "", label: "켜짐, 멈춤 모두" }, { value: "ACTIVE", label: "켜짐" }, { value: "PAUSED", label: "멈춤" }]} />
        </div>
        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-md border bg-background p-0.5">
            {([["card", "카드", LayoutGrid], ["table", "표", List]] as const).map(([v, label, Icon]) => (
              <button key={v} type="button" onClick={() => pickView(v)} className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-[12.5px] font-medium ${view === v ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted"}`}>
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            ))}
          </div>
          <SearchInput value={q} onChange={setQ} placeholder="이름, 코드, 캠페인, 위치" className="w-64" />
        </div>
      </div>

      {loaded && (
        <div className="mb-3 text-[12.5px] text-muted-foreground">
          <span className="text-[14px] font-bold text-foreground">{curGroup ? sourceLabel(curGroup.source || undefined) : "전체"}</span>
          <span className="ml-2">링크 {fmtNum(total)}개, 클릭 {fmtNum(t.clicks)}, 들어온 사람 {fmtNum(t.visitors)}, 결제 {fmtNum(t.payers)}, 매출 {fmtWon(t.revenue)}</span>
        </div>
      )}

      {view === "card" && !error && (loading && !items.length ? (
        <div className="py-16 text-center text-[13px] text-muted-foreground">불러오는 중</div>
      ) : items.length ? (
        <LinkCards rows={items} onChanged={reload} />
      ) : (
        <div className="py-16 text-center text-[13px] text-muted-foreground">{dq || status || cat !== "*" ? "맞는 링크가 없어요." : "아직 만든 링크가 없어요."}</div>
      ))}

      {(view === "table" || error) && <DataTable
        columns={cols}
        rows={items}
        rowKey={(r) => r.code}
        loading={loading && !items.length}
        error={error}
        empty={<>맞는 링크가 없어요.<br /><button type="button" className="mt-2 text-gold hover:underline" onClick={() => setCreateOpen(true)}>링크 만들기</button></>}
        onRowClick={(r) => openDrawer("link", r.code, { fresh: true })}
        sort={sort}
        onSort={setSort}
      />}

      <div ref={sentinel} className="h-px" />
      {items.length > 0 && (
        <div className="py-6 text-center text-[12.5px] text-muted-foreground">
          {loading ? "더 불러오는 중" : hasMore ? (
            <button type="button" className="text-gold hover:underline" onClick={more}>더 보기 ({fmtNum(total - items.length)}개 남음)</button>
          ) : `${fmtNum(total)}개 모두 봤어요`}
        </div>
      )}

      <LinkFormDialog open={createOpen} onClose={() => setCreateOpen(false)} onSaved={reload} />
    </AdminLayout>
  );
}

function Two({ a, b, title, strong }: { a: string; b: string; title?: string; strong?: boolean }) {
  return (
    <span className="tnum" title={title}>
      <span className={strong ? "font-semibold" : ""}>{a}</span>
      <span className="ml-1.5 text-[11.5px] text-muted-foreground">{b}</span>
    </span>
  );
}
