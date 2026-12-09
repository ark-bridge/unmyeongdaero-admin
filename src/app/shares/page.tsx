import { useState } from "react";
import AdminLayout from "@/components/admin/AdminLayout";
import { LinkText } from "@/components/admin/drawer-host";
import { DataTable, DrawerTabs, FilterChips, PageHeader, StatTile, type Column, ProductName } from "@/components/admin/kit";
import { PeriodBar } from "@/components/admin/track-kit";
import { useAdminList } from "@/hooks/use-admin-list";
import { openDrawer } from "@/lib/drawer-store";
import { fmtDateTime, fmtNum, fmtWon, maskName, num, pct } from "@/lib/format";
import { usePeriod } from "@/lib/period";
import { SHARE_BUTTON, SHARE_KIND, type ShareRow, type SharerRow } from "@/services/shares";

type Tab = "shares" | "sharers";
type Sort = "recent" | "opens" | "signups" | "revenue";

/** 공유 링크 성과(5절) - 회원이 공유한 /s/{id} 링크로 누가 열고, 가입하고, 결제했는지 */
export default function SharesPage() {
  const [p] = usePeriod();
  const [tab, setTab] = useState<Tab>("shares");
  const [sort, setSort] = useState<Sort>("recent");
  const shares = useAdminList<ShareRow>("/shares", { from: p.from, to: p.to, includeTest: p.test ? 1 : "", sort, size: 50 }, [p.from, p.to, sort]);
  const sharers = useAdminList<SharerRow>("/shares/sharers", { from: p.from, to: p.to, includeTest: p.test ? 1 : "", size: 50 }, [p.from, p.to, p.test]);
  const cur = tab === "shares" ? shares : sharers;

  const t = shares.items.reduce((a, r) => ({ n: a.n + 1, opens: a.opens + num(r.opens), openers: a.openers + num(r.uniqueOpeners), signups: a.signups + num(r.signups), payers: a.payers + num(r.payers), revenue: a.revenue + num(r.revenue) }), { n: 0, opens: 0, openers: 0, signups: 0, payers: 0, revenue: 0 });
  const loaded = !shares.loading && !shares.error;

  const shareCols: Column<ShareRow>[] = [
    { key: "id", header: "공유 링크", cell: (r) => <code className="text-[12px] text-gold">/s/{r.shareId}</code> },
    { key: "slug", header: "상품", cell: (r) => (r.slug ? <ProductName slug={r.slug} /> : r.productName ?? "-") },
    {
      key: "kind", header: "무엇을, 어느 단추로", hideBelow: "md", cell: (r) => (
        <div className="leading-tight">
          <div className="text-[12.5px]">{SHARE_KIND[String(r.kind)] ?? r.kind ?? "-"}</div>
          {r.button && <div className="text-[11px] text-muted-foreground">{SHARE_BUTTON[r.button] ?? r.button}</div>}
        </div>
      ),
    },
    { key: "sharer", header: "공유한 사람", cell: (r) => (r.sharer?.userIdx ? <LinkText onClick={() => openDrawer("user", r.sharer!.userIdx, { fresh: true })}>{maskName(r.sharer.name)} #{r.sharer.userIdx}</LinkText> : "-") },
    { key: "opens", header: "열어 봄", align: "right", cell: (r) => <div className="leading-tight"><div className="tnum">{fmtNum(r.opens)}</div>{num(r.selfOpens) > 0 && <div className="tnum text-[11px] text-muted-foreground" title="공유한 사람이 직접 연 것(열어 봄에서 뺌)">본인 {fmtNum(r.selfOpens)}</div>}</div> },
    { key: "openers", header: "연 사람", align: "right", cell: (r) => <span className="tnum">{fmtNum(r.uniqueOpeners)}</span> },
    { key: "signups", header: "가입", align: "right", cell: (r) => <Two a={fmtNum(r.signups)} b={pct(r.signups, r.uniqueOpeners)} /> },
    { key: "payers", header: "결제한 사람", align: "right", cell: (r) => <Two a={fmtNum(r.payers)} b={pct(r.payers, r.uniqueOpeners)} strong /> },
    { key: "revenue", header: "매출", align: "right", cell: (r) => <span className="tnum font-semibold">{fmtWon(r.revenue)}</span> },
    { key: "at", header: "공유한 때", hideBelow: "md", cell: (r) => <span className="text-muted-foreground">{fmtDateTime(r.createdAt)}</span> },
  ];

  const sharerCols: Column<SharerRow>[] = [
    { key: "rank", header: "#", width: 40, cell: (r) => <span className="tnum text-muted-foreground">{sharers.page * 50 + sharers.items.indexOf(r) + 1}</span> },
    { key: "name", header: "회원", cell: (r) => <span className="font-medium">{maskName(r.name)} <span className="text-muted-foreground">#{r.userIdx}</span></span> },
    { key: "shares", header: "공유 수", align: "right", cell: (r) => <span className="tnum">{fmtNum(r.shares)}</span> },
    { key: "opens", header: "열어 봄", align: "right", cell: (r) => <span className="tnum">{fmtNum(r.opens)}</span> },
    { key: "signups", header: "데려온 가입", align: "right", cell: (r) => <Two a={fmtNum(r.signups)} b={pct(r.signups, r.opens)} /> },
    { key: "payers", header: "데려온 결제자", align: "right", cell: (r) => <Two a={fmtNum(r.payers)} b={pct(r.payers, r.opens)} strong /> },
    { key: "revenue", header: "데려온 매출", align: "right", cell: (r) => <span className="tnum font-semibold">{fmtWon(r.revenue)}</span> },
  ];

  return (
    <AdminLayout activeTab="shares">
      <PageHeader
        title="공유 링크 성과"
        description="고른 기간에 만든 공유 링크를 누가 열고, 가입하고, 결제했는지 봐요(숫자는 만든 뒤 지금까지). 비율은 연 사람 대비예요."
        actions={<PeriodBar onReload={cur.reload} loading={cur.loading} />}
      />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-5">
        <StatTile label="공유된 링크" value={loaded ? fmtNum(shares.total || t.n) : "–"} />
        <StatTile label="연 사람" value={loaded ? fmtNum(t.openers) : "–"} sub={loaded ? `열어 본 횟수 ${fmtNum(t.opens)}` : undefined} />
        <StatTile label="가입" value={loaded ? fmtNum(t.signups) : "–"} sub={loaded ? `연 사람의 ${pct(t.signups, t.openers)}` : undefined} />
        <StatTile label="결제한 사람" tone="success" value={loaded ? fmtNum(t.payers) : "–"} sub={loaded ? `연 사람의 ${pct(t.payers, t.openers)}` : undefined} />
        <StatTile label="공유로 생긴 매출" tone="success" value={loaded ? fmtWon(t.revenue) : "–"} />
      </div>

      <DrawerTabs value={tab} onChange={setTab} tabs={[{ key: "shares", label: "공유 링크별" }, { key: "sharers", label: "공유한 사람 순위" }]} />

      {tab === "shares" ? (
        <>
          <div className="mb-3"><FilterChips value={sort} onChange={setSort} options={[{ value: "recent", label: "최근 순" }, { value: "opens", label: "많이 열린 순" }, { value: "signups", label: "가입 많은 순" }, { value: "revenue", label: "매출 순" }]} /></div>
          <DataTable columns={shareCols} rows={shares.items} rowKey={(r) => r.shareId} loading={shares.loading} error={shares.error}
            empty="이 기간에 공유된 링크가 없어요." onRowClick={(r) => openDrawer("share", r.shareId, { fresh: true })}
            page={shares.page} totalPages={shares.totalPages} total={shares.total} onPage={shares.setPage} />
        </>
      ) : (
        <DataTable columns={sharerCols} rows={sharers.items} rowKey={(r) => r.userIdx} loading={sharers.loading} error={sharers.error}
          empty="이 기간에 공유한 사람이 없어요." onRowClick={(r) => openDrawer("user", r.userIdx, { fresh: true })}
          page={sharers.page} totalPages={sharers.totalPages} total={sharers.total} onPage={sharers.setPage} />
      )}
    </AdminLayout>
  );
}

function Two({ a, b, strong }: { a: string; b: string; strong?: boolean }) {
  return (
    <span className="tnum">
      <span className={strong ? "font-semibold" : ""}>{a}</span>
      <span className="ml-1.5 text-[11.5px] text-muted-foreground">{b}</span>
    </span>
  );
}
