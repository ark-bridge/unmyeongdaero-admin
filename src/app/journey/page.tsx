import { useEffect, useMemo, useState, type ReactNode } from "react";
import { ArrowLeft, Check, CreditCard, DoorOpen, Eye, LogIn, LogOut, Search, User, X } from "lucide-react";
import VisitorList from "@/components/admin/VisitorList";
import { eventText, type Tone } from "@/lib/event-text";
import AdminLayout from "@/components/admin/AdminLayout";
import { LinkText, MiniTable } from "@/components/admin/drawer-host";
import { EmptyBox, ErrorBox, FilterChips, PageHeader, Panel, StatusBadge, useDebounced } from "@/components/admin/kit";
import { AttrBlock } from "@/components/admin/track-kit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/components/ui/utils";
import { useApi } from "@/hooks/use-api";
import { openDrawer } from "@/lib/drawer-store";
import { fmtDateTime, fmtWon, maskName, qs } from "@/lib/format";
import { ORDER_STATUS, SOCIAL } from "@/services/common";
import { STEP_LABEL, type JourneyEvent, type JourneyResp } from "@/services/track";
import type { UserRow } from "@/services/users";
import type { AdminPage } from "@/utils/api";

const param = (k: string) => new URLSearchParams(window.location.search).get(k) ?? "";
const STEPS = Object.keys(STEP_LABEL);

/** 이벤트 이름을 쉬운 말로 */
const EVENT_LABEL: Record<string, string> = {
  ...STEP_LABEL,
  page_view: "화면 봄", pageview: "화면 봄", funnel_view: "화면 봄", room_step: "방 안 단계", room_done: "방 끝", free_play: "무료 방 놀이", place_open: "상품 열어 봄",
  cta_click: "단추 누름", login_prompt: "로그인 안내", login_success: "로그인", signup_complete: "가입 끝", order_created: "주문 만듦", order_paid: "결제 완료",
  funnel_step: "방 안 단계", login: "로그인", signup: "가입", share: "공유", share_open: "공유 링크 열어 봄",
  link_click: "링크 누름", click: "누름", coupon_apply: "쿠폰 씀", refund: "환불", share_click: "공유 누름",
  reading_ready: "결과지 다 됨", order_item_fulfilled: "상품 받음", checkout_open: "결제창 열림", pay_click: "결제 누름",
};

type Kind = "all" | "step" | "page" | "money";

/** 원래 이벤트가 퍼널의 어느 단계에 닿은 것인지(서버 TrackSteps 와 같은 규칙을 가볍게 따라 함) */
function stepsOf(e: JourneyEvent): string[] {
  const p = (e.props && typeof e.props === "object" ? e.props : {}) as Record<string, unknown>;
  const pg = String(p.page ?? ""), st = String(p.step ?? ""), pt = String(p.part ?? ""), rm = String(p.room ?? "");
  const n = e.name;
  const out: string[] = [];
  const free = rm.startsWith("free_");
  if (["page_view", "pageview", "funnel_view", "room_step", "free_play", "place_open", "share_open", "login_prompt", "cta_click"].includes(n)) out.push("visit");
  if ((n === "funnel_view" && (pg === "detail" || pg === "talisman_box")) || n === "place_open" || (n === "cta_click" && p.slug)) out.push("product_view");
  if ((n === "room_step" && !free) || n === "funnel_step" || (n === "funnel_view" && pg === "input")) out.push("room_enter");
  if ((n === "funnel_step" && (st === "input_done" || st === "fulfill")) || (n === "room_done" && pt === "free" && !free)) out.push("input_done");
  if (n === "checkout_open" || (n === "funnel_view" && pg === "checkout") || (n === "room_step" && st.endsWith(":pay_sheet"))) out.push("checkout_open");
  if (n === "pay_click") out.push("pay_click");
  if (n === "order_paid") out.push("paid");
  if (n === "result_open" || (n === "room_done" && pt === "paid")) out.push("result_open");
  if (n === "read_complete") out.push("read_complete");
  if (STEPS.includes(n) && !out.includes(n)) out.push(n);
  return out;
}

/** 한 사람 여정(3-4) - 한 사람이 들어와 무엇을 보고 결제까지 갔는지 시간순으로 */
export default function JourneyPage() {
  const [q, setQ] = useState("");
  const dq = useDebounced(q.trim(), 300);
  const [target, setTarget] = useState<{ userIdx?: string; anonId?: string }>(() => (param("user") ? { userIdx: param("user") } : param("anon") ? { anonId: param("anon") } : {}));
  const [kind, setKind] = useState<Kind>("all");

  useEffect(() => {
    const next = `/app/journey${qs({ user: target.userIdx, anon: target.anonId })}`;
    if (window.location.pathname + window.location.search !== next) window.history.replaceState({}, "", next);
  }, [target]);

  const hits = useApi<AdminPage<UserRow> | UserRow[]>(dq && !/^\d+$/.test(dq) && dq.length >= 2 ? `/users${qs({ q: dq, size: 10 })}` : null);
  const hitList = Array.isArray(hits.data) ? hits.data : hits.data?.items ?? [];

  const has = !!(target.userIdx || target.anonId);
  const { data, loading, error, reload } = useApi<JourneyResp>(has ? `/track/journey${qs({ userIdx: target.userIdx, anonId: target.anonId })}` : null);

  const go = () => {
    if (!dq) return;
    if (/^\d+$/.test(dq)) setTarget({ userIdx: dq });
    else if (dq.length >= 16 || dq.includes("-")) setTarget({ anonId: dq });
    else return;
    setQ("");
  };

  const [newest, setNewest] = useState(false);
  /** 상품 칸이 화면에 보였다는 기록(place_impression)은 수백 개라 시간 기록에서 뺀다 */
  const events = useMemo(() => [...(data?.events ?? [])].filter((e) => e.name !== "place_impression").sort((a, b) => ((a.at < b.at) === newest ? 1 : -1)), [data, newest]);
  const filtered = events.filter((e) => kind === "all" || (kind === "step" && stepsOf(e).some((x) => x !== "visit")) || (kind === "page" && e.name === "page_view") || (kind === "money" && /pay|paid|checkout|order|refund|coupon/.test(e.name)));
  const reached = new Set(events.flatMap(stepsOf));
  if (data?.orders?.some((o) => o.status === "PAID" || o.status === "PARTIAL_REFUNDED")) reached.add("paid");
  const lastStep = [...STEPS].reverse().find((s) => reached.has(s));
  const u = data?.user;

  return (
    <AdminLayout activeTab="journey">
      <PageHeader title={has ? "한 사람 여정" : "방문자"} description={has ? "이 사람이 어디서 들어와 무엇을 보고, 어디서 멈췄는지 시간순으로 봐요." : "온 사람마다 한 장씩: 어디서 왔고, 무엇을 보고, 방에서 어디까지 가서, 마지막에 무엇을 하다 나갔는지 보여요. 누르면 시간순 기록이 나와요."}
        actions={has ? <Button variant="outline" size="sm" onClick={() => setTarget({})}><ArrowLeft className="mr-1 h-4 w-4" />방문자 목록</Button> : undefined} />

      {has && <div className="relative mb-4 flex max-w-2xl gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && go()} placeholder="회원번호, 이름, 방문자 번호(anon id)" className="h-10 bg-card pl-9" />
          {hitList.length > 0 && q && (
            <div className="absolute z-20 mt-1 max-h-80 w-full overflow-auto rounded-lg border bg-popover shadow-lg">
              {hitList.map((h) => (
                <button key={h.userIdx} type="button" onClick={() => { setTarget({ userIdx: String(h.userIdx) }); setQ(""); }} className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-[13px] hover:bg-accent">
                  <span><b>{maskName(h.name ?? h.nickname)}</b><span className="ml-1.5 text-muted-foreground">#{h.userIdx}</span></span>
                  <span className="text-[12px] text-muted-foreground">{SOCIAL[String(h.socialType)] ?? h.socialType ?? ""} 가입 {h.regDate?.slice(0, 10)}</span>
                </button>
              ))}
            </div>
          )}
        </div>
        <Button className="h-10" onClick={go}>보기</Button>
      </div>}

      {!has && <VisitorList onOpen={(v) => setTarget(v.uid ? { userIdx: String(v.uid) } : { anonId: v.aid })} />}

      <ErrorBox error={error} onRetry={reload} />
      {has && !data && !error && <EmptyBox loading={loading} />}

      {data && (
        <>
          <section className="mb-4 rounded-xl border bg-card p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-bold">{u ? (u.name ?? u.nickname ?? "이름 없음") : "로그인 안 한 방문자"}</h2>
                  <span className="text-[13px] text-muted-foreground">{u ? `#${u.userIdx}` : target.anonId}</span>
                  {u?.socialType && <StatusBadge>{SOCIAL[u.socialType] ?? u.socialType}</StatusBadge>}
                </div>
                <p className="mt-1 text-[12.5px] text-muted-foreground">
                  {u ? `가입 ${fmtDateTime(u.regDate)}, 마지막 로그인 ${fmtDateTime(u.lastLoginAt)}` : "로그인하면 같은 기기 기록이 회원에 이어 붙어요."}
                  {` 기록 ${events.length}개, 주문 ${data.orders?.length ?? 0}건`}
                </p>
              </div>
              {u && <Button variant="outline" size="sm" onClick={() => openDrawer("user", u.userIdx, { fresh: true })}><User className="mr-1 h-4 w-4" />회원 상세</Button>}
            </div>
            <ol className="mt-4 flex flex-wrap items-center gap-1.5">
              {STEPS.map((s, i) => {
                const ok = reached.has(s);
                const stop = !ok && STEPS[i - 1] === lastStep;
                return (
                  <li key={s} className="flex items-center gap-1.5">
                    <span className={cn("inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[12px]",
                      ok ? "border-primary/30 bg-primary/10 font-semibold text-gold" : stop ? "border-destructive/40 bg-destructive/[0.06] font-semibold text-destructive" : "text-muted-foreground")}>
                      {ok && <Check className="h-3 w-3" />}{STEP_LABEL[s]}{stop && " (여기서 멈춤)"}
                    </span>
                    {i < STEPS.length - 1 && <span className="text-muted-foreground/50">›</span>}
                  </li>
                );
              })}
            </ol>
          </section>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-5">
            <Panel className="xl:col-span-3" title="시간순 기록" sub={<button type="button" className="text-primary underline-offset-2 hover:underline" onClick={() => setNewest(!newest)}>{newest ? "최근부터 (눌러서 처음부터)" : "처음부터 (눌러서 최근부터)"}</button>} right={<FilterChips value={kind} onChange={setKind} options={[{ value: "all", label: "전체" }, { value: "step", label: "단계" }, { value: "page", label: "화면" }, { value: "money", label: "결제" }]} />}>
              {filtered.length === 0 ? <EmptyBox>기록이 없어요.</EmptyBox> : <Timeline events={filtered} />}
            </Panel>
            <div className="space-y-4 xl:col-span-2">
              <Panel title="들어온 길"><AttrBlock stack first={data.attribution?.first} last={data.attribution?.last} /></Panel>
              <Panel title="주문">
                <MiniTable rows={data.orders} empty="주문이 없어요." onRow={(o) => openDrawer("order", o.orderNo, { fresh: true })} cols={[
                  { h: "주문", c: (o) => <LinkText onClick={() => openDrawer("order", o.orderNo, { fresh: true })}>{o.orderNo}</LinkText> },
                  { h: "상태", c: (o) => { const s = ORDER_STATUS[String(o.status)]; return s ? <StatusBadge tone={s.tone}>{s.label}</StatusBadge> : o.status ?? "-"; } },
                  { h: "금액", right: true, c: (o) => fmtWon(o.payAmount ?? o.amount) },
                  { h: "때", c: (o) => fmtDateTime(o.paidAt) },
                ]} />
              </Panel>
              {!!data.anonIds?.length && (
                <Panel title="같은 사람의 기기, 브라우저">
                  <div className="flex flex-wrap gap-1.5">
                    {data.anonIds.map((a) => <button key={a} type="button" onClick={() => setTarget({ anonId: a })} className="rounded-md border px-2 py-0.5 font-mono text-[11.5px] hover:bg-accent">{a}</button>)}
                  </div>
                </Panel>
              )}
            </div>
          </div>
        </>
      )}
    </AdminLayout>
  );
}

/** 바로 이어서 같은 문장이 나오면 한 줄로(“N번”) */
function collapse(list: JourneyEvent[]) {
  const out: { e: JourneyEvent; n: number; key: string }[] = [];
  for (const e of list) {
    const t = eventText(e.name, e.screen, e.target, e.props);
    const key = `${e.at?.slice(0, 10)}|${t.text}|${t.sub ?? ""}`;
    const prev = out[out.length - 1];
    if (prev && prev.key === key) prev.n += 1;
    else out.push({ e, n: 1, key });
  }
  return out;
}

function Timeline({ events }: { events: JourneyEvent[] }) {
  let lastDay = "";
  const TONE: Record<Tone, string> = {
    money: "bg-success text-white", step: "bg-primary text-primary-foreground", login: "bg-info/80 text-white", leave: "bg-destructive/80 text-white", bad: "bg-destructive text-white", plain: "bg-muted text-muted-foreground",
  };
  const ICON: Record<Tone, ReactNode> = {
    money: <CreditCard className="h-3 w-3" />, step: <DoorOpen className="h-3 w-3" />, login: <LogIn className="h-3 w-3" />, leave: <LogOut className="h-3 w-3" />, bad: <X className="h-3 w-3" />, plain: <Eye className="h-3 w-3" />,
  };
  return (
    <ol className="relative">
      {collapse(events.slice(0, 500)).map(({ e, n }, i) => {
        const day = e.at?.slice(0, 10) ?? "";
        const showDay = day !== lastDay;
        lastDay = day;
        const t = eventText(e.name, e.screen, e.target, e.props);
        const strong = t.tone !== "plain";
        return (
          <li key={i}>
            {showDay && <div className="sticky top-0 z-[1] -mx-1 mb-1 mt-3 bg-card px-1 py-1 text-[12.5px] font-bold first:mt-0">{day}</div>}
            <div className="grid grid-cols-[46px_22px_1fr] items-start gap-2 py-1.5">
              <span className="tnum pt-0.5 text-[12px] text-muted-foreground">{e.at?.slice(11, 16)}</span>
              <span className={cn("mt-0.5 flex h-5 w-5 items-center justify-center rounded-full", TONE[t.tone])}>{ICON[t.tone]}</span>
              <div className="min-w-0 text-[13.5px] leading-snug">
                <span className={strong ? "font-semibold" : "text-muted-foreground"}>{t.text}</span>
                {n > 1 && <span className="ml-1.5 rounded bg-muted px-1 text-[11px] font-semibold text-muted-foreground">{n}번</span>}
                {t.sub && <span className="ml-1.5 text-[12px] text-muted-foreground">{t.sub}</span>}
              </div>
            </div>
          </li>
        );
      })}
      {events.length > 500 && <li className="pt-2 text-center text-[12px] text-muted-foreground">앞의 500개만 보여요.</li>}
    </ol>
  );
}
