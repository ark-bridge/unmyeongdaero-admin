import { useMemo, useState } from "react";
import { ArrowRight, Clock, CreditCard, DoorOpen, LogIn, UserPlus, X } from "lucide-react";
import AdminLayout from "@/components/admin/AdminLayout";
import { EmptyBox, ErrorBox, PageHeader, Panel, StatTile, StatusBadge } from "@/components/admin/kit";
import { PeriodBar } from "@/components/admin/track-kit";
import { cn } from "@/components/ui/utils";
import { useApi } from "@/hooks/use-api";
import { attrLine, pageName, roomLabel, spanText } from "@/lib/event-text";
import { fmtNum, fmtWon, num, pct, qs } from "@/lib/format";
import { productName, stepName, useProductNames } from "@/lib/labels";
import { navigate } from "@/lib/nav";
import { periodLabel, usePeriod } from "@/lib/period";
import { SOCIAL } from "@/services/common";

interface Attr { source?: string | null; medium?: string | null; campaign?: string | null; content?: string | null; ref?: string | null; lk?: string | null; lkName?: string | null; referrer?: string | null; landing?: string | null }
interface SignupRow {
  userIdx: number; nickname?: string | null; socialType?: string | null; regDate: string;
  attr?: Attr | null; firstSeen?: string | null; toSignupSec?: number | null;
  before: { rooms: string[]; pages: string[] };
  at: { kind: "room" | "prompt" | "page"; room?: string | null; step?: string | null; placement?: string | null; next?: string | null; screen?: string | null; backTo?: string | null };
  after: { rooms: string[]; checkouts: number; paidOrders: number; paidAmount: number; products: string[]; firstPaidAt?: string | null };
}
interface Resp { total: number; items: SignupRow[] }

/** 로그인 창이 뜬 자리(사이트 lib/login.ts LoginPlacement) */
const PLACEMENT: Record<string, string> = {
  welcome: "첫 화면 환영 창", free_result: "무료 결과 가림", free_room: "무료 방 가림", checkout: "결제하려다", box: "보관함 보려다",
  my: "내 정보 보려다", share_reward: "공유 보상 받으려다", room: "방 안 로그인 창", other: "기타",
};

/** 가입한 곳 한 줄(묶음 키, 이름, 자세히) */
function placeOf(r: SignupRow): { key: string; name: string; sub?: string } {
  const a = r.at;
  if (a.kind === "room" && a.room) return { key: `room:${a.room}`, name: `${roomLabel(a.room)} 방`, sub: a.step ? stepName(a.step) : undefined };
  if (a.kind === "prompt") {
    const pl = a.placement ? PLACEMENT[a.placement] ?? a.placement : "로그인 화면";
    const where = a.next ? pageName(a.next) : a.screen ? pageName(a.screen) : undefined;
    return { key: `prompt:${a.placement ?? ""}`, name: pl, sub: where };
  }
  const sc = a.screen ?? a.backTo;
  return { key: `page:${sc ?? ""}`, name: sc ? pageName(sc) : "기록 없음", sub: sc ? "로그인 창 기록 없이 가입" : "가입 전 기록이 없어요(다른 기기 등)" };
}

/** 들어온 길 묶음(유입처 하나로) */
function sourceOf(r: SignupRow): { key: string; name: string } {
  const a = r.attr;
  if (a?.lk) return { key: `lk:${a.lk}`, name: `뿌린 링크 ${a.lkName ?? a.lk}` };
  const l = attrLine(a);
  return { key: l.from, name: l.from };
}

type Filter = { kind: "place" | "source"; key: string; name: string } | null;

/** 가입 경로 - 가입한 사람마다 어디서 와서, 어느 방 어느 단계에서 가입하고, 가입 뒤 무엇을 했나 */
export default function SignupsPage() {
  const [p] = usePeriod();
  useProductNames();
  const { data, loading, error, reload } = useApi<Resp>(`/track/signups${qs({ from: p.from, to: p.to, includeTest: p.test ? 1 : "" })}`);
  const [filter, setFilter] = useState<Filter>(null);
  const items = data?.items ?? [];

  const stats = useMemo(() => {
    const paid = items.filter((r) => num(r.after.paidOrders) > 0);
    const inRoom = items.filter((r) => r.at.kind === "room");
    const secs = items.map((r) => r.toSignupSec).filter((x): x is number => x != null).sort((a, b) => a - b);
    const median = secs.length ? secs[Math.floor(secs.length / 2)] : null;
    const group = (f: (r: SignupRow) => { key: string; name: string; sub?: string }) => {
      const m = new Map<string, { key: string; name: string; n: number; paid: number; amount: number; subs: Map<string, number> }>();
      for (const r of items) {
        const g = f(r);
        const x = m.get(g.key) ?? { key: g.key, name: g.name, n: 0, paid: 0, amount: 0, subs: new Map() };
        x.n += 1;
        if (num(r.after.paidOrders) > 0) { x.paid += 1; x.amount += num(r.after.paidAmount); }
        if (g.sub) x.subs.set(g.sub, (x.subs.get(g.sub) ?? 0) + 1);
        m.set(g.key, x);
      }
      return [...m.values()].sort((a, b) => b.n - a.n || b.amount - a.amount);
    };
    return {
      paid: paid.length, amount: paid.reduce((s, r) => s + num(r.after.paidAmount), 0), inRoom: inRoom.length, median,
      places: group(placeOf), sources: group(sourceOf),
    };
  }, [items]);

  const shown = filter ? items.filter((r) => (filter.kind === "place" ? placeOf(r).key : sourceOf(r).key) === filter.key) : items;

  return (
    <AdminLayout activeTab="signups">
      <PageHeader title="가입 경로" description="가입한 사람마다 어디서 들어와서, 어느 방 어느 단계에서 가입했고, 가입 뒤 무엇을 했는지 봐요. 줄을 누르면 그 사람 여정이 나와요."
        actions={<PeriodBar onReload={reload} loading={loading} />} />

      <ErrorBox error={error} onRetry={reload} />
      {!data ? !error && <EmptyBox loading={loading} /> : (
        <>
          <div className="mb-4 grid grid-cols-2 gap-3 xl:grid-cols-4">
            <StatTile label="가입한 사람" value={`${fmtNum(items.length)}명`} sub={periodLabel(p)} icon={<UserPlus className="h-5 w-5" />} tone="primary" onClick={() => setFilter(null)} />
            <StatTile label="방 안에서 가입" value={`${fmtNum(stats.inRoom)}명`} sub={`가입한 사람의 ${pct(stats.inRoom, items.length)}`} icon={<DoorOpen className="h-5 w-5" />} />
            <StatTile label="가입 뒤 결제" value={`${fmtNum(stats.paid)}명`} sub={`${pct(stats.paid, items.length)}, ${fmtWon(stats.amount)}`} icon={<CreditCard className="h-5 w-5" />} tone="success" />
            <StatTile label="처음 와서 가입까지" value={stats.median == null ? "-" : spanText(stats.median)} sub="가운데 값" icon={<Clock className="h-5 w-5" />} />
          </div>

          <div className="mb-4 grid grid-cols-1 gap-4 xl:grid-cols-2">
            <Panel title="어디서 가입했나" sub="로그인 창이 뜬 방과 단계">
              <GroupList rows={stats.places} total={items.length} active={filter?.kind === "place" ? filter.key : null}
                onPick={(g) => setFilter(filter?.key === g.key ? null : { kind: "place", key: g.key, name: g.name })} />
            </Panel>
            <Panel title="어디서 왔나" sub="처음 들어온 길">
              <GroupList rows={stats.sources} total={items.length} active={filter?.kind === "source" ? filter.key : null}
                onPick={(g) => setFilter(filter?.key === g.key ? null : { kind: "source", key: g.key, name: g.name })} />
            </Panel>
          </div>

          <Panel title={`가입한 사람 ${fmtNum(shown.length)}명`} sub="최근 가입부터"
            right={filter && <button type="button" onClick={() => setFilter(null)} className="inline-flex items-center gap-1 rounded-full border border-primary/40 bg-primary/10 px-2.5 py-1 text-[12px] font-semibold text-primary">
              {filter.name}<X className="h-3 w-3" /></button>}>
            {shown.length === 0 ? <EmptyBox>이 기간에 가입한 사람이 없어요.</EmptyBox> : (
              <div className={cn("space-y-2.5", loading && "opacity-60")}>
                {shown.map((r) => <SignupCard key={r.userIdx} r={r} />)}
              </div>
            )}
          </Panel>
        </>
      )}
    </AdminLayout>
  );
}

function GroupList({ rows, total, active, onPick }: {
  rows: { key: string; name: string; n: number; paid: number; amount: number; subs: Map<string, number> }[]; total: number; active: string | null;
  onPick: (g: { key: string; name: string }) => void;
}) {
  if (!rows.length) return <EmptyBox>없어요.</EmptyBox>;
  const max = Math.max(...rows.map((r) => r.n));
  return (
    <ul className="space-y-1">
      {rows.map((g) => {
        const subs = [...g.subs.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4);
        return (
          <li key={g.key}>
            <button type="button" onClick={() => onPick(g)} className={cn("w-full rounded-lg px-2 py-1.5 text-left hover:bg-accent", active === g.key && "bg-primary/10 ring-1 ring-primary/40")}>
              <div className="flex items-center gap-2 text-[13px]">
                <span className="min-w-0 flex-1 truncate font-semibold">{g.name}</span>
                <span className="tnum font-bold">{g.n}명</span>
                <span className="tnum w-12 text-right text-[12px] text-muted-foreground">{pct(g.n, total)}</span>
                <span className={cn("tnum w-28 text-right text-[12px]", g.paid ? "font-semibold text-success" : "text-muted-foreground")}>{g.paid ? `결제 ${g.paid}명, ${fmtWon(g.amount)}` : "결제 없음"}</span>
              </div>
              <div className="mt-1 h-1.5 rounded-full bg-muted"><div className="h-1.5 rounded-full bg-primary/70" style={{ width: `${(g.n / max) * 100}%` }} /></div>
              {subs.length > 0 && <div className="mt-1 truncate text-[11.5px] text-muted-foreground">{subs.map(([s, n]) => `${s} ${n}`).join(", ")}</div>}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

const md = (s?: string | null) => (s ? `${Number(s.slice(5, 7))}/${Number(s.slice(8, 10))} ${s.slice(11, 16)}` : "");

function SignupCard({ r }: { r: SignupRow }) {
  const src = r.attr?.lk ? { from: `뿌린 링크 ${r.attr.lkName ?? r.attr.lk}`, landing: r.attr.landing ? pageName(r.attr.landing) : null } : attrLine(r.attr);
  const place = placeOf(r);
  const paid = num(r.after.paidOrders) > 0;
  return (
    <button type="button" onClick={() => navigate(`/app/journey?user=${r.userIdx}`)} className="group relative block w-full overflow-hidden rounded-xl border bg-card p-4 pl-5 text-left transition-shadow hover:shadow-md">
      <span className={cn("absolute inset-y-0 left-0 w-1.5", paid ? "bg-success" : r.after.checkouts ? "bg-warning" : "bg-primary")} />
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
        <span className="text-[15px] font-bold">{r.nickname ?? `회원 #${r.userIdx}`}</span>
        <span className="font-mono text-[11px] text-muted-foreground">#{r.userIdx}</span>
        {r.socialType && <StatusBadge>{SOCIAL[r.socialType] ?? r.socialType}</StatusBadge>}
        {paid ? <StatusBadge tone="success"><CreditCard className="h-3 w-3" />결제 {fmtWon(r.after.paidAmount)}</StatusBadge>
          : r.after.checkouts ? <StatusBadge tone="warning">결제 화면까지 감</StatusBadge> : null}
        <span className="ml-auto text-[12.5px] text-muted-foreground">
          가입 <b className="tnum text-foreground">{md(r.regDate)}</b>
          {r.toSignupSec != null && <span>, 처음 오고 {spanText(r.toSignupSec)} 뒤</span>}
        </span>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-2 md:grid-cols-[1fr_auto_1fr_auto_1.2fr_auto_1fr] md:items-stretch">
        <Step title="들어온 길">
          <b>{src.from}</b>
          {src.landing && <div className="text-muted-foreground">처음 본 화면 {src.landing}</div>}
        </Step>
        <Arrow />
        <Step title="가입 전에 본 방">
          {r.before.rooms.length ? <Chips list={r.before.rooms.map((x) => roomLabel(x))} /> : <span className="text-muted-foreground">방 없음{r.before.pages.length ? `, 화면 ${r.before.pages.length}곳` : ""}</span>}
        </Step>
        <Arrow />
        <Step title="가입한 곳" strong>
          <div className="flex items-center gap-1.5"><LogIn className="h-3.5 w-3.5 text-primary" /><b>{place.name}</b></div>
          {place.sub && <div className="text-muted-foreground">{place.sub}</div>}
        </Step>
        <Arrow />
        <Step title="가입 뒤">
          {r.after.rooms.length ? <Chips list={r.after.rooms.map((x) => roomLabel(x))} /> : <span className="text-muted-foreground">방 기록 없음</span>}
          <div className="mt-1 text-muted-foreground">
            {paid ? <span className="font-semibold text-success">{r.after.products.map((s) => productName(s)).join(", ")} 결제</span>
              : r.after.checkouts ? `결제 화면 ${r.after.checkouts}번, 결제 안 함` : "결제 화면 안 감"}
          </div>
        </Step>
      </div>
    </button>
  );
}

function Step({ title, children, strong }: { title: string; children: React.ReactNode; strong?: boolean }) {
  return (
    <div className={cn("rounded-lg border px-3 py-2 text-[12.5px] leading-snug", strong ? "border-primary/40 bg-primary/[0.06]" : "bg-muted/30")}>
      <div className="mb-1 text-[11px] font-semibold text-muted-foreground">{title}</div>
      {children}
    </div>
  );
}

const Arrow = () => <div className="hidden items-center justify-center md:flex"><ArrowRight className="h-4 w-4 text-muted-foreground/60" /></div>;

function Chips({ list }: { list: string[] }) {
  return (
    <div className="flex flex-wrap gap-1">
      {list.slice(0, 6).map((x, i) => <span key={i} className="rounded-md bg-card px-1.5 py-0.5 ring-1 ring-border">{x}</span>)}
      {list.length > 6 && <span className="text-muted-foreground">외 {list.length - 6}</span>}
    </div>
  );
}
