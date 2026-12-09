import { useEffect, useState } from "react";
import { ArrowRight, Check, ChevronLeft, ChevronRight, CreditCard, DoorOpen, LogIn, LogOut, Monitor, Smartphone, UserPlus, Users } from "lucide-react";
import { EmptyBox, ErrorBox, FilterChips, SearchInput, StatTile, StatusBadge, useDebounced } from "@/components/admin/kit";
import { PeriodBar } from "@/components/admin/track-kit";
import { Button } from "@/components/ui/button";
import { cn } from "@/components/ui/utils";
import { useApi } from "@/hooks/use-api";
import { fmtNum, fmtWon, num, pct, qs } from "@/lib/format";
import { usePeriod } from "@/lib/period";
import { stepName } from "@/lib/labels";
import { attrLine, eventText, pageName, roomLabel, spanText } from "@/lib/event-text";

type Kind = "" | "member" | "guest" | "room" | "checkout" | "paid" | "signup";
interface Room { room: string; steps: number; lastStep?: string; exitStep?: string; exitHow?: string; done?: boolean; paid?: boolean; enteredAt?: string }
export interface Visitor {
  pk: string; uid?: number | null; aid: string; anons: number; firstAt: string; lastAt: string; spanSec: number; events: number; pages: number; sessions: number; device?: string;
  roomed: number; checkout: number; paid: number; signup: number; login: number;
  nickname?: string | null; socialType?: string | null; regDate?: string | null;
  pay?: { paidOrders: number; paidAmount: number; refunded: number; orders: number } | null;
  attr?: { source?: string | null; medium?: string | null; campaign?: string | null; content?: string | null; ref?: string | null; referrer?: string | null; landing?: string | null } | null;
  path: string[]; rooms: Room[];
  last?: { name: string; screen?: string | null; target?: string | null; props?: unknown; at: string } | null;
}
interface Resp { summary: { people: number; members: number; signups: number; roomed: number; checkout: number; paid: number }; total: number; page: number; size: number; items: Visitor[] }

const hm = (s?: string | null) => (s ? s.slice(11, 16) : "");
const md = (s?: string | null) => (s ? `${Number(s.slice(5, 7))}/${Number(s.slice(8, 10))}` : "");

/** 방문자 목록 - 사람마다 카드 한 장: 언제, 어디서 왔나, 무엇을 봤나, 방에서 어디까지, 마지막에 무엇을 하다 나갔나, 가입, 결제 */
export default function VisitorList({ onOpen }: { onOpen: (v: Visitor) => void }) {
  const [p] = usePeriod();
  const [kind, setKind] = useState<Kind>("");
  const [q, setQ] = useState("");
  const dq = useDebounced(q.trim());
  const [page, setPage] = useState(1);
  useEffect(() => setPage(1), [kind, dq, p.from, p.to, p.test]);
  const d = useApi<Resp>(`/track/visitors${qs({ from: p.from, to: p.to, kind, q: dq, includeTest: p.test ? 1 : "", page, size: 30 })}`);
  const s = d.data?.summary;
  const pages = d.data ? Math.max(1, Math.ceil(d.data.total / d.data.size)) : 1;

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <SearchInput value={q} onChange={setQ} placeholder="회원번호, 닉네임, 방문자 번호" className="w-64" />
          <FilterChips value={kind} onChange={setKind} options={[
            { value: "", label: "전체", count: s?.people }, { value: "member", label: "회원", count: s?.members }, { value: "guest", label: "로그인 안 함" },
            { value: "room", label: "방 들어감", count: s?.roomed }, { value: "checkout", label: "결제 화면까지", count: s?.checkout },
            { value: "paid", label: "결제함", count: s?.paid }, { value: "signup", label: "가입함", count: s?.signups },
          ]} />
        </div>
        <PeriodBar onReload={d.reload} loading={d.loading} />
      </div>

      {s && (
        <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
          <StatTile label="온 사람" value={`${fmtNum(s.people)}명`} sub={`회원 ${fmtNum(s.members)}명`} icon={<Users className="h-5 w-5" />} tone="primary" onClick={() => setKind("")} />
          <StatTile label="방에 들어간 사람" value={`${fmtNum(s.roomed)}명`} sub={`온 사람의 ${pct(s.roomed, s.people)}`} icon={<DoorOpen className="h-5 w-5" />} onClick={() => setKind("room")} />
          <StatTile label="결제 화면까지" value={`${fmtNum(s.checkout)}명`} sub={`온 사람의 ${pct(s.checkout, s.people)}`} icon={<CreditCard className="h-5 w-5" />} tone="warning" onClick={() => setKind("checkout")} />
          <StatTile label="결제한 사람" value={`${fmtNum(s.paid)}명`} sub={`결제 화면의 ${pct(s.paid, s.checkout)}`} icon={<Check className="h-5 w-5" />} tone="success" onClick={() => setKind("paid")} />
          <StatTile label="가입한 사람" value={`${fmtNum(s.signups)}명`} sub={`온 사람의 ${pct(s.signups, s.people)}`} icon={<UserPlus className="h-5 w-5" />} onClick={() => setKind("signup")} />
        </div>
      )}

      <ErrorBox error={d.error} onRetry={d.reload} />
      {!d.data ? !d.error && <EmptyBox loading={d.loading} /> : d.data.items.length === 0 ? <EmptyBox>이 조건에 맞는 사람이 없어요.</EmptyBox> : (
        <div className={cn("space-y-2.5", d.loading && "opacity-60")}>
          {d.data.items.map((v) => <VisitorCard key={v.pk} v={v} onOpen={() => onOpen(v)} />)}
        </div>
      )}

      {d.data && pages > 1 && (
        <div className="mt-4 flex items-center justify-center gap-3 text-[13px]">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}><ChevronLeft className="h-4 w-4" />앞</Button>
          <span className="tnum text-muted-foreground">{page} / {pages} 쪽, {fmtNum(d.data.total)}명</span>
          <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => setPage(page + 1)}>뒤<ChevronRight className="h-4 w-4" /></Button>
        </div>
      )}
    </div>
  );
}

function VisitorCard({ v, onOpen }: { v: Visitor; onOpen: () => void }) {
  const a = attrLine(v.attr);
  const paidAmt = num(v.pay?.paidAmount);
  const last = v.last ? eventText(v.last.name, v.last.screen, v.last.target, v.last.props) : null;
  const mobile = v.device === "ANDROID" || v.device === "IOS";
  const status = v.paid ? "paid" : v.checkout ? "checkout" : v.roomed ? "room" : "look";
  const bar = { paid: "bg-success", checkout: "bg-warning", room: "bg-primary", look: "bg-muted-foreground/30" }[status];

  return (
    <button type="button" onClick={onOpen} className="group relative block w-full overflow-hidden rounded-xl border bg-card p-4 pl-5 text-left transition-shadow hover:shadow-md">
      <span className={cn("absolute inset-y-0 left-0 w-1.5", bar)} />
      {/* 1줄: 누구, 언제, 결과 */}
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
        <span className="text-[15px] font-bold">{v.uid ? v.nickname ?? `회원 #${v.uid}` : "손님"}</span>
        <span className="font-mono text-[11px] text-muted-foreground">{v.uid ? `#${v.uid}` : v.aid.slice(0, 10)}</span>
        {v.signup ? <StatusBadge tone="primary"><UserPlus className="h-3 w-3" />이번에 가입</StatusBadge> : v.login ? <StatusBadge><LogIn className="h-3 w-3" />로그인</StatusBadge> : null}
        {paidAmt > 0 ? <StatusBadge tone="success"><CreditCard className="h-3 w-3" />결제 {fmtWon(paidAmt)}</StatusBadge>
          : v.paid ? <StatusBadge tone="success"><CreditCard className="h-3 w-3" />결제함{num(v.pay?.refunded) ? " (환불됨)" : ""}</StatusBadge>
            : v.checkout ? <StatusBadge tone="warning">결제 화면까지 감</StatusBadge> : null}
        <span className="ml-auto flex items-center gap-1.5 text-[12.5px] text-muted-foreground">
          {mobile ? <Smartphone className="h-3.5 w-3.5" /> : <Monitor className="h-3.5 w-3.5" />}
          <span className="tnum">{md(v.firstAt)} {hm(v.firstAt)}{v.lastAt.slice(0, 10) !== v.firstAt.slice(0, 10) ? ` ~ ${md(v.lastAt)} ${hm(v.lastAt)}` : hm(v.lastAt) !== hm(v.firstAt) ? ` ~ ${hm(v.lastAt)}` : ""}</span>
          <span>({spanText(v.spanSec)}, 화면 {fmtNum(v.pages)}번{v.sessions > 1 ? `, ${v.sessions}번 방문` : ""})</span>
        </span>
      </div>

      {/* 2줄: 어디서 */}
      <div className="mt-2 text-[13px]">
        <span className="text-muted-foreground">들어온 길 </span><b>{a.from}</b>
        {a.landing && <><span className="text-muted-foreground">, 처음 본 화면 </span><b>{a.landing}</b></>}
      </div>

      {/* 3줄: 본 화면 순서 */}
      {v.path.length > 0 && (
        <div className="mt-2 flex flex-wrap items-center gap-1 text-[12.5px]">
          {v.path.map((x, i) => (
            <span key={i} className="flex items-center gap-1">
              {i > 0 && <ArrowRight className="h-3 w-3 text-muted-foreground/60" />}
              {x === "…" ? <span className="text-muted-foreground">…</span> : <span className="rounded-md bg-muted px-1.5 py-0.5">{pageName(x)}</span>}
            </span>
          ))}
        </div>
      )}

      {/* 4줄: 방마다 어디까지 */}
      {v.rooms.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {v.rooms.map((r) => {
            const end = r.exitStep ?? r.lastStep;
            return (
              <span key={r.room} className={cn("inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[12px]", r.paid ? "border-success/40 bg-success/[0.07]" : r.done ? "border-primary/30 bg-primary/[0.06]" : "")}>
                <DoorOpen className="h-3.5 w-3.5 text-muted-foreground" />
                <b>{roomLabel(r.room)}</b>
                <span className="text-muted-foreground">{r.paid ? "결제하고" : r.done ? "끝까지 보고" : `${stepName(end)}에서`} {r.exitStep ? "나감" : "멈춤"}</span>
              </span>
            );
          })}
        </div>
      )}

      {/* 5줄: 마지막 */}
      {last && (
        <div className="mt-2.5 flex items-start gap-1.5 border-t pt-2 text-[12.5px]">
          <LogOut className="mt-0.5 h-3.5 w-3.5 shrink-0 text-destructive/70" />
          <span><span className="text-muted-foreground">마지막 {hm(v.last!.at)} </span><b>{last.text}</b>{last.sub && <span className="text-muted-foreground"> ({last.sub})</span>}</span>
          <span className="ml-auto shrink-0 text-[12px] font-semibold text-primary opacity-0 transition-opacity group-hover:opacity-100">여정 자세히 →</span>
        </div>
      )}
    </button>
  );
}
