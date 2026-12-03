import { useEffect, useMemo, useState } from "react";
import { Check, CreditCard, MousePointerClick, Search, User } from "lucide-react";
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

  const events = useMemo(() => [...(data?.events ?? [])].sort((a, b) => (a.at < b.at ? 1 : -1)), [data]);
  const filtered = events.filter((e) => kind === "all" || (kind === "step" && stepsOf(e).some((x) => x !== "visit")) || (kind === "page" && e.name === "page_view") || (kind === "money" && /pay|paid|checkout|order|refund|coupon/.test(e.name)));
  const reached = new Set(events.flatMap(stepsOf));
  if (data?.orders?.some((o) => o.status === "PAID" || o.status === "PARTIAL_REFUNDED")) reached.add("paid");
  const lastStep = [...STEPS].reverse().find((s) => reached.has(s));
  const u = data?.user;

  return (
    <AdminLayout activeTab="journey">
      <PageHeader title="한 사람 여정" description="한 사람이 어디서 들어와 무엇을 보고, 결제까지 어디서 멈췄는지 시간순으로 봐요." />

      <div className="relative mb-4 flex max-w-2xl gap-2">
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
      </div>

      {!has && (
        <div className="rounded-xl border border-dashed bg-card px-6 py-14 text-center text-[13.5px] text-muted-foreground">
          회원번호나 이름으로 찾거나, 방문자 번호를 넣어 주세요.<br />회원 서랍의 "여정 보기"로도 들어올 수 있어요.
        </div>
      )}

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
            <Panel className="xl:col-span-3" title="시간순 기록" sub="최근 순" right={<FilterChips value={kind} onChange={setKind} options={[{ value: "all", label: "전체" }, { value: "step", label: "단계" }, { value: "page", label: "화면" }, { value: "money", label: "결제" }]} />}>
              {filtered.length === 0 ? <EmptyBox>기록이 없어요.</EmptyBox> : <Timeline events={filtered} />}
            </Panel>
            <div className="space-y-4 xl:col-span-2">
              <Panel title="들어온 길"><AttrBlock first={data.attribution?.first} last={data.attribution?.last} /></Panel>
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

function Timeline({ events }: { events: JourneyEvent[] }) {
  let lastDay = "";
  return (
    <ol className="relative space-y-0.5">
      {events.slice(0, 500).map((e, i) => {
        const day = e.at?.slice(0, 10) ?? "";
        const showDay = day !== lastDay;
        lastDay = day;
        const isStep = stepsOf(e).some((x) => x !== "visit");
        const money = /pay|paid|order|refund/.test(e.name);
        const props = e.props && typeof e.props === "object" ? Object.entries(e.props).filter(([, v]) => v != null && v !== "" && typeof v !== "object").slice(0, 4) : [];
        return (
          <li key={i}>
            {showDay && <div className="sticky top-0 z-[1] -mx-1 mb-1 mt-2 bg-card px-1 py-1 text-[12px] font-semibold text-muted-foreground first:mt-0">{day}</div>}
            <div className="grid grid-cols-[44px_18px_1fr] items-start gap-2 py-1 text-[13px]">
              <span className="tnum text-[12px] text-muted-foreground">{e.at?.slice(11, 16)}</span>
              <span className={cn("mt-0.5 flex h-4 w-4 items-center justify-center rounded-full", money ? "bg-success/15 text-success" : isStep ? "bg-primary/15 text-gold" : "bg-muted text-muted-foreground")}>
                {money ? <CreditCard className="h-2.5 w-2.5" /> : <MousePointerClick className="h-2.5 w-2.5" />}
              </span>
              <div className="min-w-0">
                <span className={cn(isStep || money ? "font-semibold" : "")}>{EVENT_LABEL[e.name] ?? e.name}</span>
                {e.screen && <span className="ml-1.5 text-muted-foreground">{e.screen}</span>}
                {e.props && typeof e.props === "object" && (e.props as Record<string, unknown>).step != null && <span className="ml-1.5 text-gold">{String((e.props as Record<string, unknown>).step)}</span>}
                {e.target && <span className="ml-1.5 text-muted-foreground">{e.target}</span>}
                {props.length > 0 && <div className="truncate text-[11.5px] text-muted-foreground">{props.map(([k, v]) => `${k}=${String(v)}`).join(", ")}</div>}
                {typeof e.props === "string" && e.props && <div className="truncate text-[11.5px] text-muted-foreground">{e.props}</div>}
              </div>
            </div>
          </li>
        );
      })}
      {events.length > 500 && <li className="pt-2 text-center text-[12px] text-muted-foreground">앞의 500개만 보여요.</li>}
    </ol>
  );
}
