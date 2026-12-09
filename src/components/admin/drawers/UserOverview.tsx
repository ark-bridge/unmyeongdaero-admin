import { CalendarDays, CheckCircle2, CircleDashed, CreditCard, DoorOpen, Eye, Gift, Share2 } from "lucide-react";
import { SubTitle } from "@/components/admin/drawer-host";
import { EmptyBox, ErrorBox, StatusBadge } from "@/components/admin/kit";
import { AttrBlock } from "@/components/admin/track-kit";
import { cn } from "@/components/ui/utils";
import { useApi } from "@/hooks/use-api";
import { fmtAgo, fmtDateTime, fmtNum, fmtWon, num, todayKST } from "@/lib/format";
import { playName, playResult, roomName, stepName, useProductNames } from "@/lib/labels";
import type { Attribution } from "@/services/common";

interface Activity {
  anonIds?: string[];
  summary?: {
    firstSeen?: string; lastSeen?: string; visitDays?: number; sessions?: number; pageViews?: number;
    roomsTried?: number; freeRoomsTried?: number; paidCount?: number; paidAmount?: number; refundCount?: number;
  };
  path?: { key: string; label: string; at?: string | null }[];
  days?: { date: string; sessions: number; pageViews: number; rooms: string[]; freeRooms: string[]; checkouts: number; payClicks: number; paidCount: number; paidAmount: number }[];
  rooms?: { room: string; slug?: string; free: boolean; sessions: number; steps: number; firstAt?: string; lastAt?: string; lastStep?: string; done: boolean; paidCount: number; paidAmount: number }[];
  freePlays?: { play: string; owner?: string; period?: string; at?: string; result?: unknown }[];
}

const toDate = (s?: string | null) => (s ? new Date(s.replace(" ", "T") + "+09:00") : null);
/** 두 시각 사이 - "3일 2시간", "40분" */
function gap(a?: string | null, b?: string | null) {
  const x = toDate(a), y = toDate(b);
  if (!x || !y) return "";
  const m = Math.round((y.getTime() - x.getTime()) / 60000);
  if (m < 0) return "";
  if (m < 60) return `${m}분 뒤`;
  if (m < 1440) return `${Math.floor(m / 60)}시간 ${m % 60 ? `${m % 60}분 ` : ""}뒤`;
  const d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60);
  return `${d}일${h ? ` ${h}시간` : ""} 뒤`;
}

/** 회원 서랍 첫 탭 "한눈에" - GET /users/{idx}/activity + 상세(결제, 결과지, 공유)를 한 화면에 */
export default function UserOverview({ userIdx, attribution, readings, shares }: {
  userIdx: number;
  attribution?: { first?: Attribution | null; last?: Attribution | null };
  readings?: number; shares?: number;
}) {
  useProductNames();
  const { data, loading, error, reload } = useApi<Activity>(`/users/${userIdx}/activity`);
  if (error) return <ErrorBox error={error} onRetry={reload} />;
  if (!data) return <EmptyBox loading={loading} />;

  const s = data.summary ?? {};
  const today = todayKST();
  const td = (data.days ?? []).find((d) => d.date === today);
  const todayPlays = plays.filter((p) => (p.at ?? "").startsWith(today));
  // 이정표는 실제 시각 순으로(가입 전에 결제창을 열어 볼 수도 있다). 마지막 방문은 맨 끝, 아직 없는 것은 그 앞
  const rawPath = data.path ?? [];
  const path = [
    ...rawPath.filter((p) => p.at && p.key !== "lastSeen").sort((a, b) => String(a.at).localeCompare(String(b.at))),
    ...rawPath.filter((p) => !p.at && p.key !== "lastSeen"),
    ...rawPath.filter((p) => p.key === "lastSeen"),
  ];
  // 무료 결과는 가입 전(a:)과 가입 뒤(u:)에 같은 것이 두 번 남을 수 있어 하나만
  const plays = (data.freePlays ?? []).filter((p, i, all) => all.findIndex((q) => q.play === p.play && q.period === p.period && JSON.stringify(q.result) === JSON.stringify(p.result)) === i);
  const paidStep = path.find((p) => p.key === "firstPaid");

  const tiles = [
    { icon: <CalendarDays className="h-4 w-4" />, label: "방문", value: `${fmtNum(s.visitDays)}일`, sub: `접속 ${fmtNum(s.sessions)}번, 화면 ${fmtNum(s.pageViews)}번` },
    { icon: <Eye className="h-4 w-4" />, label: "마지막 방문", value: fmtAgo(s.lastSeen), sub: fmtDateTime(s.lastSeen) },
    { icon: <CreditCard className="h-4 w-4" />, label: "결제", value: `${fmtNum(s.paidCount)}건`, sub: `${fmtWon(s.paidAmount)}${num(s.refundCount) ? `, 환불 ${fmtNum(s.refundCount)}건` : ""}`, strong: num(s.paidCount) > 0 },
    { icon: <DoorOpen className="h-4 w-4" />, label: "들어가 본 방", value: `${fmtNum(s.roomsTried)}개`, sub: `무료 방 ${fmtNum(s.freeRoomsTried)}개` },
    { icon: <CheckCircle2 className="h-4 w-4" />, label: "결과지", value: `${fmtNum(readings)}개` },
    { icon: <Share2 className="h-4 w-4" />, label: "공유", value: `${fmtNum(shares)}번` },
  ];

  return (
    <div className="space-y-1">
      {/* 숫자 */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {tiles.map((t) => (
          <div key={t.label} className={cn("rounded-lg border bg-card px-3 py-2.5", t.strong && "border-primary/30 bg-primary/[0.03]")}>
            <div className="flex items-center gap-1.5 text-[12px] text-muted-foreground">{t.icon}{t.label}</div>
            <div className="tnum mt-0.5 text-[18px] font-bold leading-tight">{t.value}</div>
            {t.sub && <div className="mt-0.5 truncate text-[11.5px] text-muted-foreground">{t.sub}</div>}
          </div>
        ))}
      </div>

      {/* 들어와서 결제까지 */}
      <SubTitle>들어와서 결제까지</SubTitle>
      <div className="rounded-lg border bg-card px-4 py-3">
        <ol className="relative space-y-0">
          {path.map((p, i) => {
            const prev = path.slice(0, i).reverse().find((x) => x.at)?.at;
            const done = !!p.at;
            return (
              <li key={p.key} className="relative flex gap-3 pb-3 last:pb-0">
                {i < path.length - 1 && <span className={cn("absolute left-[9px] top-5 h-[calc(100%-12px)] w-0.5", done ? "bg-primary/30" : "bg-border")} />}
                <span className={cn("relative z-[1] mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full",
                  done ? (p.key === "firstPaid" ? "bg-emerald-600 text-white" : "bg-primary text-primary-foreground") : "border-2 border-dashed border-muted-foreground/40 bg-card")}>
                  {done ? <CheckCircle2 className="h-3.5 w-3.5" /> : null}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    <span className={cn("text-[13.5px] font-semibold", !done && "text-muted-foreground")}>{p.label}</span>
                    {done && prev && i > 0 && p.key !== "lastSeen" && gap(prev, p.at) && <span className="text-[11.5px] text-muted-foreground">앞 단계에서 {gap(prev, p.at)}</span>}
                  </div>
                  <div className="text-[12.5px] text-muted-foreground">{done ? fmtDateTime(p.at) : p.key === "firstPaid" ? "아직 결제 안 함" : "기록 없음"}</div>
                </div>
              </li>
            );
          })}
        </ol>
        {paidStep?.at && path[0]?.at && (
          <div className="mt-3 rounded-md bg-emerald-50 px-3 py-2 text-[12.5px] text-emerald-800">
            처음 온 뒤 <b>{gap(path[0].at, paidStep.at).replace(" 뒤", "")}</b> 만에 첫 결제
          </div>
        )}
      </div>
      <AttrBlock first={attribution?.first} last={attribution?.last} />

      {/* 오늘 */}
      <SubTitle>오늘 한 일 <span className="font-normal text-muted-foreground">{today}</span></SubTitle>
      {!td && !todayPlays.length ? (
        <div className="rounded-lg border bg-card px-4 py-3 text-[13px] text-muted-foreground">오늘은 아직 오지 않았어요. 마지막 방문 {fmtAgo(s.lastSeen)}.</div>
      ) : (
        <div className="space-y-2 rounded-lg border bg-card px-4 py-3 text-[13px]">
          {td && (
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-muted-foreground">
              <span>접속 <b className="tnum text-foreground">{fmtNum(td.sessions)}번</b></span>
              <span>화면 <b className="tnum text-foreground">{fmtNum(td.pageViews)}번</b></span>
              <span>결제창 <b className="tnum text-foreground">{fmtNum(td.checkouts)}번</b></span>
              <span>결제 <b className={cn("tnum", td.paidCount ? "text-emerald-700" : "text-foreground")}>{fmtNum(td.paidCount)}건 {td.paidCount ? fmtWon(td.paidAmount) : ""}</b></span>
            </div>
          )}
          {td && (td.rooms.length > 0 || td.freeRooms.length > 0) && (
            <div className="flex flex-wrap gap-1.5">
              {td.rooms.map((r) => <RoomChip key={r} room={r} />)}
              {td.freeRooms.map((r) => <RoomChip key={r} room={r} free />)}
            </div>
          )}
          {todayPlays.map((p, i) => (
            <div key={i} className="flex items-start gap-2"><Gift className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <span><b>{playName(p.play)}</b> <span className="text-muted-foreground">{playResult(p.play, p.result)}</span></span>
            </div>
          ))}
        </div>
      )}

      {/* 방마다 */}
      <SubTitle>방마다 어디까지 갔나 <span className="font-normal text-muted-foreground">{fmtNum(data.rooms?.length)}개</span></SubTitle>
      {!(data.rooms ?? []).length ? <div className="rounded-lg border bg-card px-4 py-3 text-[13px] text-muted-foreground">들어간 방이 없어요.</div> : (
        <div className="overflow-hidden rounded-lg border bg-card">
          <table className="w-full text-[13px]">
            <thead className="bg-muted/50 text-[12px] text-muted-foreground">
              <tr>
                <th className="px-3 py-2 text-left font-semibold">방</th>
                <th className="px-2 py-2 text-left font-semibold">마지막 단계</th>
                <th className="px-2 py-2 text-right font-semibold">들어간 번</th>
                <th className="px-3 py-2 text-right font-semibold">결제</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {(data.rooms ?? []).map((r) => (
                <tr key={r.room}>
                  <td className="px-3 py-2">
                    <div className="flex items-center gap-1.5 font-medium">{roomName(r.room)}{r.free && <StatusBadge tone="info">무료</StatusBadge>}</div>
                    <div className="text-[11.5px] text-muted-foreground">{fmtAgo(r.lastAt)}</div>
                  </td>
                  <td className="px-2 py-2">
                    <div className="flex items-center gap-1">
                      {r.done ? <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" /> : <CircleDashed className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />}
                      <span className="line-clamp-1" title={r.lastStep}>{stepName(r.lastStep)}</span>
                    </div>
                    <div className="text-[11.5px] text-muted-foreground">{r.done ? "끝까지 봄" : "중간에 나감"}</div>
                  </td>
                  <td className="tnum px-2 py-2 text-right">{fmtNum(r.sessions)}번</td>
                  <td className="tnum px-3 py-2 text-right">{r.free ? <span className="text-muted-foreground">-</span> : r.paidCount ? <b className="text-emerald-700">{fmtWon(r.paidAmount)}</b> : <span className="text-muted-foreground">안 함</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* 날짜별 */}
      <SubTitle>날짜별 활동 <span className="font-normal text-muted-foreground">최근 {fmtNum(data.days?.length)}일</span></SubTitle>
      {!(data.days ?? []).length ? <div className="rounded-lg border bg-card px-4 py-3 text-[13px] text-muted-foreground">활동 기록이 없어요.</div> : (
        <div className="space-y-2">
          {(data.days ?? []).map((d) => (
            <div key={d.date} className={cn("rounded-lg border bg-card px-3.5 py-2.5", d.date === today && "border-primary/40")}>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="text-[13.5px] font-semibold">{d.date}{d.date === today && <span className="ml-1.5 text-[11.5px] font-normal text-primary">오늘</span>}</span>
                <span className="text-[12px] text-muted-foreground">
                  접속 {fmtNum(d.sessions)}번, 화면 {fmtNum(d.pageViews)}번, 결제창 {fmtNum(d.checkouts)}번
                  {d.paidCount > 0 && <b className="ml-1.5 text-emerald-700">결제 {fmtNum(d.paidCount)}건 {fmtWon(d.paidAmount)}</b>}
                </span>
              </div>
              {(d.rooms.length > 0 || d.freeRooms.length > 0) && (
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {d.rooms.map((r) => <RoomChip key={r} room={r} />)}
                  {d.freeRooms.map((r) => <RoomChip key={r} room={r} free />)}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* 무료 방 결과 */}
      {!!plays.length && (
        <>
          <SubTitle>무료 방에서 받은 결과 <span className="font-normal text-muted-foreground">{fmtNum(plays.length)}번</span></SubTitle>
          <div className="divide-y rounded-lg border bg-card">
            {plays.map((p, i) => (
              <div key={i} className="flex items-start justify-between gap-3 px-3.5 py-2 text-[13px]">
                <div className="min-w-0">
                  <div className="font-medium">{playName(p.play)}{p.owner?.startsWith("a:") && <span className="ml-1.5 text-[11px] font-normal text-muted-foreground">가입 전</span>}</div>
                  <div className="text-[12px] text-muted-foreground">{playResult(p.play, p.result)}</div>
                </div>
                <span className="shrink-0 text-[12px] text-muted-foreground">{fmtDateTime(p.at)}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function RoomChip({ room, free }: { room: string; free?: boolean }) {
  return (
    <span className={cn("rounded-full border px-2.5 py-0.5 text-[12px]", free ? "border-sky-200 bg-sky-50 text-sky-800" : "border-primary/20 bg-primary/[0.05] text-primary")}>
      {roomName(room)}
    </span>
  );
}
