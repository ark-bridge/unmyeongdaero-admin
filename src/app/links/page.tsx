import { useEffect, useMemo, useState } from "react";
import { LayoutGrid, List, Plus } from "lucide-react";
import LinkCards from "@/components/admin/LinkCards";
import AdminLayout from "@/components/admin/AdminLayout";
import { CopyButton, DataTable, FilterChips, PageHeader, SearchInput, StatTile, StatusBadge, useDebounced, type Column, type SortState } from "@/components/admin/kit";
import { PeriodBar } from "@/components/admin/track-kit";
import LinkFormDialog from "@/components/admin/LinkFormDialog";
import { Button } from "@/components/ui/button";
import { useAdminList } from "@/hooks/use-admin-list";
import { DRAWER_CHANGED, openDrawer } from "@/lib/drawer-store";
import { fmtDate, fmtNum, fmtWon, num, pct } from "@/lib/format";
import { usePeriod } from "@/lib/period";
import { channelLabel, goUrl, type CampaignLink } from "@/services/links";

type Status = "" | "ACTIVE" | "PAUSED";

/**
 * 뿌리는 링크(4절) - 우리가 뿌린 링크로 들어온 사람이 결제까지 가는지 링크별로.
 * 주소 https://www.unmyeongdaero.co.kr/go/{code} 로 들어오면 lk 가 붙어 끝까지 따라간다.
 */
export default function LinksPage() {
  const [p] = usePeriod();
  const [status, setStatus] = useState<Status>("");
  const [q, setQ] = useState("");
  const dq = useDebounced(q.trim(), 300);
  const [sort, setSort] = useState<SortState>({ key: "visitors", dir: "desc" });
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

  const list = useAdminList<CampaignLink>("/links", { status, q: dq, from: p.from, to: p.to, includeTest: p.test ? 1 : "", size: 100 }, [status, dq, p.from, p.to, p.test]);
  useEffect(() => {
    const on = () => list.reload();
    window.addEventListener(DRAWER_CHANGED, on);
    return () => window.removeEventListener(DRAWER_CHANGED, on);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const rows = useMemo(() => {
    const val = (r: CampaignLink) => {
      if (sort.key === "conv") return r.visitors ? num(r.payers) / num(r.visitors) : 0;
      if (sort.key === "arpu") return r.visitors ? num(r.revenue) / num(r.visitors) : 0;
      if (sort.key === "regDate") return new Date((r.regDate ?? "").replace(" ", "T")).getTime() || 0;
      return num((r as unknown as Record<string, unknown>)[sort.key]);
    };
    return [...list.items].sort((a, b) => (sort.dir === "desc" ? val(b) - val(a) : val(a) - val(b)));
  }, [list.items, sort]);

  const t = list.items.reduce((a, r) => ({ clicks: a.clicks + num(r.clicks), visitors: a.visitors + num(r.visitors), signups: a.signups + num(r.signups), payers: a.payers + num(r.payers), revenue: a.revenue + num(r.revenue) }), { clicks: 0, visitors: 0, signups: 0, payers: 0, revenue: 0 });
  const loaded = !list.loading && !list.error;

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
        count={loaded ? list.total : null}
        description="링크마다 클릭, 들어온 사람, 가입, 결제, 매출을 셉니다. 줄을 누르면 날짜별 숫자와 결제 목록이 나와요."
        actions={<>
          <PeriodBar onReload={list.reload} loading={list.loading} />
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

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <FilterChips value={status} onChange={setStatus} options={[{ value: "", label: "전체" }, { value: "ACTIVE", label: "켜짐" }, { value: "PAUSED", label: "멈춤" }]} />
        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-md border bg-background p-0.5">
            {([["card", "카드", LayoutGrid], ["table", "표", List]] as const).map(([v, label, Icon]) => (
              <button key={v} type="button" onClick={() => pickView(v)} className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-[12.5px] font-medium ${view === v ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted"}`}>
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            ))}
          </div>
          <SearchInput value={q} onChange={setQ} placeholder="이름, 코드, 캠페인" className="w-64" />
        </div>
      </div>

      {view === "card" && !list.error && (list.loading && !list.items.length ? (
        <div className="py-16 text-center text-[13px] text-muted-foreground">불러오는 중</div>
      ) : rows.length ? (
        <LinkCards rows={rows} onChanged={list.reload} />
      ) : (
        <div className="py-16 text-center text-[13px] text-muted-foreground">아직 만든 링크가 없어요.</div>
      ))}

      {(view === "table" || list.error) && <DataTable
        columns={cols}
        rows={rows}
        rowKey={(r) => r.code}
        loading={list.loading}
        error={list.error}
        empty={<>아직 만든 링크가 없어요.<br /><button type="button" className="mt-2 text-gold hover:underline" onClick={() => setCreateOpen(true)}>첫 링크 만들기</button></>}
        onRowClick={(r) => openDrawer("link", r.code, { fresh: true })}
        sort={sort}
        onSort={setSort}
        page={list.page}
        totalPages={list.totalPages}
        total={list.total}
        onPage={list.setPage}
      />}

      <LinkFormDialog open={createOpen} onClose={() => setCreateOpen(false)} onSaved={() => list.reload()} />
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
