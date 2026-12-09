import { DrawerFrame, LinkText, MiniTable, SubTitle } from "@/components/admin/drawer-host";
import { EmptyBox, ErrorBox, MiniStats } from "@/components/admin/kit";
import { BarTrend } from "@/components/admin/charts";
import { FunnelBars, PeriodBar } from "@/components/admin/track-kit";
import { useApi } from "@/hooks/use-api";
import { openDrawer } from "@/lib/drawer-store";
import { fmtDateTime, fmtNum, num, pct, qs } from "@/lib/format";
import { playName, playResult } from "@/lib/labels";
import { usePeriod } from "@/lib/period";

interface Day { date: string; visitors: number; entered: number; played: number; results: number; members: number }
interface Detail {
  play: string; label?: string; from: string; to: string;
  days: Day[];
  recent: { owner: string; period?: string; used?: number; result?: unknown; at: string; userIdx?: number | null; userName?: string | null }[];
}

/** 무료 방 서랍 - GET /free-rooms/{play}/detail. 날짜별 방문, 들어감, 놀이, 결과, 회원 비율, 최근 결과 */
export default function FreeRoomDrawer({ play }: { play: string }) {
  const [p] = usePeriod();
  const d = useApi<Detail>(`/free-rooms/${encodeURIComponent(play)}/detail${qs({ from: p.from, to: p.to })}`);
  const x = d.data;
  const t = (x?.days ?? []).reduce((o, r) => ({
    visitors: o.visitors + num(r.visitors), entered: o.entered + num(r.entered), played: o.played + num(r.played),
    results: o.results + num(r.results), members: o.members + num(r.members),
  }), { visitors: 0, entered: 0, played: 0, results: 0, members: 0 });

  return (
    <DrawerFrame title={x?.label ?? playName(play)} description={x ? `방 코드 ${play}, ${x.from} ~ ${x.to}` : `방 코드 ${play}`}>
      <div className="mb-3 flex justify-end"><PeriodBar /></div>
      <ErrorBox error={d.error} onRetry={d.reload} />
      {!x ? !d.error && <EmptyBox loading={d.loading} /> : (
        <>
          <MiniStats items={[
            { label: "방문 (날짜별 합)", value: `${fmtNum(t.visitors)}명`, sub: `그중 회원 ${fmtNum(t.members)}명 (${pct(t.members, t.visitors)})` },
            { label: "놀이", value: `${fmtNum(t.played)}명`, sub: `방문의 ${pct(t.played, t.visitors)}` },
            { label: "결과 봄", value: `${fmtNum(t.results)}명`, sub: `놀이의 ${pct(t.results, t.played)}` },
          ]} />

          <SubTitle>들어와서 결과까지 (사람 수)</SubTitle>
          <div className="rounded-lg border bg-card p-3">
            <FunnelBars steps={[
              { key: "v", label: "방문", count: t.visitors },
              { key: "e", label: "방에 들어감", count: t.entered },
              { key: "p", label: "놀이", count: t.played },
              { key: "r", label: "결과 봄", count: t.results },
            ]} />
          </div>

          <SubTitle>날짜별 방문</SubTitle>
          {x.days.length > 1 && (
            <div className="mb-2 rounded-lg border bg-card p-3">
              <BarTrend data={x.days.map((r) => ({ date: r.date, value: num(r.visitors) }))} height={120} label="방문" fmt={(v) => `${fmtNum(v)}명`} />
            </div>
          )}
          <MiniTable rows={[...x.days].sort((a, b) => b.date.localeCompare(a.date))} empty="이 기간에 방문이 없어요." cols={[
            { h: "날짜", c: (r) => r.date },
            { h: "방문", right: true, c: (r) => <b className="tnum">{fmtNum(r.visitors)}</b> },
            { h: "회원", right: true, c: (r) => fmtNum(r.members) },
            { h: "들어감", right: true, c: (r) => fmtNum(r.entered) },
            { h: "놀이", right: true, c: (r) => fmtNum(r.played) },
            { h: "결과", right: true, c: (r) => fmtNum(r.results) },
          ]} />

          <SubTitle>최근 결과 (저장된 것)</SubTitle>
          <MiniTable rows={x.recent} empty="아직 저장된 결과가 없어요." cols={[
            { h: "누구", c: (r) => (r.userIdx ? <LinkText onClick={() => openDrawer("user", r.userIdx!)}>{r.userName ?? `#${r.userIdx}`}</LinkText> : <span className="text-muted-foreground">손님</span>) },
            { h: "회차", c: (r) => r.period ?? "-" },
            { h: "결과", c: (r) => <span className="line-clamp-2 max-w-[260px]">{playResult(play, r.result) || "-"}</span> },
            { h: "쓴 수", right: true, c: (r) => fmtNum(r.used) },
            { h: "때", c: (r) => <span className="tnum">{fmtDateTime(r.at)}</span> },
          ]} />
        </>
      )}
    </DrawerFrame>
  );
}
