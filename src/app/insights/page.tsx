import { useEffect, useState } from "react";
import { AlertTriangle, MousePointerClick, Search, Star } from "lucide-react";
import AdminLayout from "@/components/admin/AdminLayout";
import { DataTable, DrawerTabs, ErrorBox, FilterChips, PageHeader, Panel, StatTile, type Column } from "@/components/admin/kit";
import { PeriodBar } from "@/components/admin/track-kit";
import { useApi } from "@/hooks/use-api";
import { fmtDateTime, fmtNum, fmtWon, num, pct, qs } from "@/lib/format";
import { navigate } from "@/lib/nav";
import { usePeriod } from "@/lib/period";
import { groupName } from "@/services/track";
import {
  ROOM_PAY_BY, type KeywordRow, type PayFailReason, type PayFailResp, type PayFailSlug, type ReviewRateResp, type ReviewRateRow,
  type RoomPayBy, type RoomPayResp, type RoomPayRow, type SaveRow, type SearchResp, type WaitRow, type WaitsResp,
} from "@/services/insights";

type Tab = "room-pay" | "reviews" | "searches" | "pay-fails" | "waits";
const TABS: { key: Tab; label: string }[] = [
  { key: "room-pay", label: "방 값 창 → 결제" },
  { key: "reviews", label: "후기 작성률" },
  { key: "searches", label: "검색어" },
  { key: "pay-fails", label: "결제 실패" },
  { key: "waits", label: "대기 이탈, 그림 저장" },
];
const param = (k: string) => new URLSearchParams(window.location.search).get(k) ?? "";

/** 숫자 + 기준 대비 % */
function NumPct({ v, base }: { v: unknown; base: unknown }) {
  return (
    <div className="leading-tight">
      <div className="tnum font-semibold">{fmtNum(v)}</div>
      <div className="tnum text-[11px] text-muted-foreground">{pct(v, base)}</div>
    </div>
  );
}

/** 3-5절 행동 지표 - 방 값 창에서 결제 누름까지, 후기 작성률, 검색어, 결제 실패 사유, 결과지 대기 이탈과 그림 저장 */
export default function InsightsPage() {
  const [p] = usePeriod();
  const [tab, setTab] = useState<Tab>((TABS.some((t) => t.key === param("tab")) ? param("tab") : "room-pay") as Tab);
  useEffect(() => {
    const next = `/app/insights${qs({ tab })}`;
    if (window.location.pathname + window.location.search !== next) window.history.replaceState({}, "", next);
  }, [tab]);
  const base = { from: p.from, to: p.to, includeTest: p.test };

  return (
    <AdminLayout activeTab="insights">
      <PageHeader title="행동 지표" description="이벤트 기록으로 센 숫자예요. 사람 = 방문자(로그인하면 회원 하나로 묶음), 테스트 계정은 기본으로 빼요." actions={<PeriodBar />} />
      <div className="mb-4">
        <DrawerTabs value={tab} onChange={setTab} tabs={TABS} />
      </div>
      {tab === "room-pay" && <RoomPayTab base={base} />}
      {tab === "reviews" && <ReviewsTab base={base} />}
      {tab === "searches" && <SearchesTab base={base} />}
      {tab === "pay-fails" && <PayFailsTab base={base} />}
      {tab === "waits" && <WaitsTab base={base} />}
    </AdminLayout>
  );
}

type Base = Record<string, unknown>;

function RoomPayTab({ base }: { base: Base }) {
  const [by, setBy] = useState<RoomPayBy>("room");
  const { data, loading, error, reload } = useApi<RoomPayResp>(`/track/room-pay${qs({ ...base, by })}`);
  const rows = data?.rows ?? [];
  const t = data?.total;
  const columns: Column<RoomPayRow>[] = [
    { key: "group", header: ROOM_PAY_BY.find((b) => b.value === by)?.label ?? "구분", cell: (r) => (
      <div><div className="font-medium">{groupName(r.group, r.label)}</div>{r.label && r.label !== r.group && <div className="text-[11.5px] text-muted-foreground">{r.group}</div>}</div>
    ) },
    { key: "people", header: "값 창 본 사람", align: "right", cell: (r) => <b className="tnum">{fmtNum(r.people)}</b> },
    { key: "opens", header: "값 창 열림(번)", align: "right", cell: (r) => <span className="tnum">{fmtNum(r.opens)}</span> },
    { key: "clicked", header: "방 안 결제 누름", align: "right", cell: (r) => <NumPct v={r.clicked} base={r.people} /> },
    { key: "checkoutPage", header: "결제 화면 도착", align: "right", cell: (r) => <NumPct v={r.checkoutPage} base={r.people} /> },
    { key: "payers", header: "결제", align: "right", cell: (r) => <NumPct v={r.payers} base={r.people} /> },
    { key: "revenue", header: "매출", align: "right", cell: (r) => <span className="tnum">{fmtWon(r.revenue)}</span> },
  ];
  return (
    <>
      <ErrorBox error={error} onRetry={reload} />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="값 창 본 사람" value={fmtNum(t?.people)} sub={`열림 ${fmtNum(t?.opens)}번`} icon={<MousePointerClick className="h-5 w-5" />} tone="primary" />
        <StatTile label="방 안 결제 누름" value={fmtNum(t?.clicked)} sub={`값 창 본 사람의 ${pct(t?.clicked, t?.people)}`} />
        <StatTile label="결제 화면 도착" value={fmtNum(t?.checkoutPage)} sub={`${pct(t?.checkoutPage, t?.people)}`} />
        <StatTile label="결제" value={fmtNum(t?.payers)} sub={`${pct(t?.payers, t?.people)}, ${fmtWon(t?.revenue)}`} tone="success" />
      </div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span className="text-[12.5px] font-semibold text-muted-foreground">나눠 보기</span>
        <FilterChips value={by} onChange={setBy} options={ROOM_PAY_BY} />
      </div>
      <DataTable columns={columns} rows={rows} rowKey={(r) => r.group} loading={loading} error={error ? "불러오지 못했어요." : null}
        empty="이 기간에 방 값 창 기록이 없어요."
        onRowClick={by === "room" ? (r) => navigate(`/app/room-steps?slug=${encodeURIComponent(r.group)}`) : undefined} />
      <p className="mt-2 text-[12px] text-muted-foreground">
        값 창 = 방 안 봉인 창, 결제 창(checkout_open kind=room). 결제 = 값 창을 처음 연 뒤 그 상품을 결제한 사람. 방을 누르면 방 안 단계로 가요.
      </p>
    </>
  );
}

function ReviewsTab({ base }: { base: Base }) {
  const { data, loading, error, reload } = useApi<ReviewRateResp>(`/track/reviews${qs(base)}`);
  const t = data?.total;
  const columns: Column<ReviewRateRow>[] = [
    { key: "group", header: "상품", cell: (r) => <div><div className="font-medium">{groupName(r.group, r.label)}</div><div className="text-[11.5px] text-muted-foreground">{r.group}</div></div> },
    { key: "prompted", header: "후기 칸 본 사람", align: "right", cell: (r) => <b className="tnum">{fmtNum(r.prompted)}</b> },
    { key: "submitted", header: "후기 씀", align: "right", cell: (r) => <NumPct v={r.submitted} base={r.prompted} /> },
    { key: "fails", header: "쓰기 실패", align: "right", cell: (r) => <span className="tnum">{fmtNum(r.fails)}</span> },
    { key: "paidItems", header: "결제한 풀이", align: "right", cell: (r) => <span className="tnum">{fmtNum(r.paidItems)}</span> },
    { key: "reviews", header: "남은 후기", align: "right", cell: (r) => <NumPct v={r.reviews} base={r.paidItems} /> },
    { key: "avgRating", header: "평균 별점", align: "right", cell: (r) => <span className="tnum">{r.avgRating == null ? "-" : r.avgRating.toFixed(1)}</span> },
  ];
  return (
    <>
      <ErrorBox error={error} onRetry={reload} />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="후기 칸 본 사람" value={fmtNum(t?.prompted)} icon={<Star className="h-5 w-5" />} tone="primary" />
        <StatTile label="후기 작성률" value={pct(t?.submitted, t?.prompted)} sub={`${fmtNum(t?.submitted)}명 씀`} />
        <StatTile label="결제 대비 후기" value={pct(t?.reviews, t?.paidItems)} sub={`후기 ${fmtNum(t?.reviews)} / 결제한 풀이 ${fmtNum(t?.paidItems)}`} />
        <StatTile label="쓰기 실패" value={fmtNum(t?.fails)} tone={num(t?.fails) > 0 ? "danger" : "default"} />
      </div>
      <DataTable columns={columns} rows={data?.rows ?? []} rowKey={(r) => r.group} loading={loading} error={error ? "불러오지 못했어요." : null} empty="이 기간에 후기 기록이 없어요." />
    </>
  );
}

function KeywordTable({ rows, loading, empty }: { rows: KeywordRow[]; loading: boolean; empty: string }) {
  const columns: Column<KeywordRow>[] = [
    { key: "q", header: "검색어", cell: (r) => <span className="font-medium">{r.q}</span> },
    { key: "n", header: "검색", align: "right", cell: (r) => <b className="tnum">{fmtNum(r.n)}</b> },
    { key: "people", header: "사람", align: "right", cell: (r) => <span className="tnum">{fmtNum(r.people)}</span> },
    { key: "zero", header: "결과 0개", align: "right", cell: (r) => <NumPct v={r.zero} base={r.n} /> },
    { key: "avgResults", header: "평균 결과", align: "right", cell: (r) => <span className="tnum">{r.avgResults == null ? "-" : r.avgResults}</span> },
    { key: "lastAt", header: "마지막", align: "right", hideBelow: "md", cell: (r) => <span className="tnum text-muted-foreground">{fmtDateTime(r.lastAt)}</span> },
  ];
  return <DataTable dense columns={columns} rows={rows} rowKey={(r) => r.q} loading={loading} empty={empty} />;
}

function SearchesTab({ base }: { base: Base }) {
  const { data, loading, error, reload } = useApi<SearchResp>(`/track/searches${qs({ ...base, limit: 100 })}`);
  const t = data?.total;
  return (
    <>
      <ErrorBox error={error} onRetry={reload} />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="검색" value={fmtNum(t?.searches)} sub={`${fmtNum(t?.people)}명`} icon={<Search className="h-5 w-5" />} tone="primary" />
        <StatTile label="결과 0개" value={fmtNum(t?.zero)} sub={`검색의 ${pct(t?.zero, t?.searches)}`} tone={num(t?.zero) > 0 ? "warning" : "default"} />
        <StatTile label="숫자가 섞여 가린 검색" value={fmtNum(t?.hidden)} sub="생일, 전화번호 같은 것은 남기지 않아요" />
      </div>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Panel title="많이 찾은 검색어">
          <KeywordTable rows={data?.top ?? []} loading={loading} empty="이 기간에 검색이 없어요." />
        </Panel>
        <Panel title="결과가 0개였던 검색어" sub="다음 상품, 검색 낱말 후보">
          <KeywordTable rows={data?.zero ?? []} loading={loading} empty="결과 0개 검색이 없어요." />
        </Panel>
      </div>
    </>
  );
}

function PayFailsTab({ base }: { base: Base }) {
  const { data, loading, error, reload } = useApi<PayFailResp>(`/track/pay-fails${qs(base)}`);
  const t = data?.total;
  const u = data?.unpaidOrders;
  const reasonCols: Column<PayFailReason>[] = [
    { key: "label", header: "사유", cell: (r) => <div><div className="font-medium">{r.label}</div><div className="text-[11.5px] text-muted-foreground">{r.reason}</div></div> },
    { key: "kind", header: "어디서", cell: (r) => <span className="text-muted-foreground">{r.kind}</span> },
    { key: "n", header: "실패", align: "right", cell: (r) => <b className="tnum">{fmtNum(r.n)}</b> },
    { key: "people", header: "사람", align: "right", cell: (r) => <span className="tnum">{fmtNum(r.people)}</span> },
    { key: "lastAt", header: "마지막", align: "right", hideBelow: "md", cell: (r) => <span className="tnum text-muted-foreground">{fmtDateTime(r.lastAt)}</span> },
  ];
  const slugCols: Column<PayFailSlug>[] = [
    { key: "group", header: "상품", cell: (r) => <div><div className="font-medium">{groupName(r.group, r.label)}</div><div className="text-[11.5px] text-muted-foreground">{r.group}</div></div> },
    { key: "clicks", header: "결제 누름", align: "right", cell: (r) => <b className="tnum">{fmtNum(r.clicks)}</b> },
    { key: "fails", header: "실패", align: "right", cell: (r) => <NumPct v={r.fails} base={r.clicks} /> },
    { key: "successes", header: "성공", align: "right", cell: (r) => <NumPct v={r.successes} base={r.clicks} /> },
  ];
  return (
    <>
      <ErrorBox error={error} onRetry={reload} />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="결제 누름" value={fmtNum(t?.clicks)} tone="primary" />
        <StatTile label="결제 실패" value={fmtNum(t?.fails)} sub={`누름의 ${pct(t?.fails, t?.clicks)}`} icon={<AlertTriangle className="h-5 w-5" />} tone={num(t?.fails) > 0 ? "danger" : "default"} />
        <StatTile label="결제 성공(화면)" value={fmtNum(t?.successes)} sub={`누름의 ${pct(t?.successes, t?.clicks)}`} tone="success" />
        <StatTile label="주문만 만들고 결제 안 됨" value={fmtNum(u?.n)} sub={`${fmtNum(u?.people)}명, ${fmtWon(u?.amount)}`} tone={num(u?.n) > 0 ? "warning" : "default"} />
      </div>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Panel title="실패 사유">
          <DataTable dense columns={reasonCols} rows={data?.reasons ?? []} rowKey={(r) => `${r.reason}/${r.kind}`} loading={loading} empty="이 기간에 결제 실패가 없어요." />
        </Panel>
        <Panel title="상품별">
          <DataTable dense columns={slugCols} rows={data?.bySlug ?? []} rowKey={(r) => r.group} loading={loading} empty="기록이 없어요." />
        </Panel>
      </div>
    </>
  );
}

function WaitsTab({ base }: { base: Base }) {
  const { data, loading, error, reload } = useApi<WaitsResp>(`/track/waits${qs(base)}`);
  const waitCols: Column<WaitRow>[] = [
    { key: "group", header: "상품", cell: (r) => <div><div className="font-medium">{groupName(r.group, r.label)}</div><div className="text-[11.5px] text-muted-foreground">{r.group}</div></div> },
    { key: "n", header: "쓰는 중에 떠남", align: "right", cell: (r) => <b className="tnum">{fmtNum(r.n)}</b> },
    { key: "people", header: "사람", align: "right", cell: (r) => <span className="tnum">{fmtNum(r.people)}</span> },
    { key: "avgWaitSec", header: "평균 기다림", align: "right", cell: (r) => <span className="tnum">{fmtNum(r.avgWaitSec)}초</span> },
    { key: "maxWaitSec", header: "가장 길게", align: "right", cell: (r) => <span className="tnum">{fmtNum(r.maxWaitSec)}초</span> },
  ];
  const saveCols: Column<SaveRow>[] = [
    { key: "kind", header: "무엇", cell: (r) => <span className="font-medium">{r.kind === "talisman" ? "부적" : r.kind === "four-cut" ? "네컷" : r.kind}</span> },
    { key: "slug", header: "상품", cell: (r) => <span className="text-muted-foreground">{r.slug}</span> },
    { key: "n", header: "저장", align: "right", cell: (r) => <b className="tnum">{fmtNum(r.n)}</b> },
    { key: "people", header: "사람", align: "right", cell: (r) => <span className="tnum">{fmtNum(r.people)}</span> },
  ];
  return (
    <>
      <ErrorBox error={error} onRetry={reload} />
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Panel title="결과지 쓰는 중에 떠난 사람" sub="풀이가 늦을 때 얼마나 기다리다 나가는지">
          <DataTable dense columns={waitCols} rows={data?.waitLeaves ?? []} rowKey={(r) => r.group} loading={loading} empty="이 기간에 기록이 없어요." />
        </Panel>
        <Panel title="부적, 네컷 그림 저장" sub="저장한 사람 = 만족한 사람, 공유와 후기 권유 대상">
          <DataTable dense columns={saveCols} rows={data?.saves ?? []} rowKey={(r) => `${r.kind}/${r.slug}`} loading={loading} empty="이 기간에 저장 기록이 없어요." />
        </Panel>
      </div>
    </>
  );
}
