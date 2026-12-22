import { useMemo, useState } from "react";
import { EyeOff, Eye, Pencil, Plus } from "lucide-react";
import { toast } from "sonner";
import AdminLayout from "@/components/admin/AdminLayout";
import { DataTable, DrawerTabs, ErrorBox, FilterChips, PageHeader, ProductName, SearchInput, StatusBadge, type Column } from "@/components/admin/kit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useApi, errorText } from "@/hooks/use-api";
import { fmtDateTime } from "@/lib/format";
import { agoText, maskNick, parseBulk, promoApi, WISH_LABEL, type PromoCounter, type PromoFeed, type PromoGlobal, type PromoProductRow, type PromoReview } from "@/services/promo";

type Tab = "products" | "counters" | "reviews" | "feed";
const n = (v: unknown) => (v == null || v === "" ? "-" : Number(v).toLocaleString("ko-KR"));
const on = (v: unknown) => v === true || v === 1 || v === "1";

/** 화면 숫자, 후기(12/22): 손님 화면의 오늘 본 사람, 배지, 순위, 정가, 누적 숫자, 보이는 후기, 부적 띠. 별점과 후기 수는 실제 보이는 후기로 셈한다(읽기만) */
export default function PromoPage() {
  const [tab, setTab] = useState<Tab>("products");
  return (
    <AdminLayout activeTab="promo">
      <PageHeader
        title="화면 숫자, 후기"
        description="손님 화면에 보이는 숫자와 후기예요. 저장하면 1분 안에 손님 화면에 반영돼요. 바꾼 것은 활동 기록에 남아요."
      />
      <DrawerTabs<Tab>
        value={tab}
        onChange={setTab}
        tabs={[
          { key: "products", label: "상품 숫자" },
          { key: "counters", label: "누적 숫자" },
          { key: "reviews", label: "보이는 후기" },
          { key: "feed", label: "부적 띠" },
        ]}
      />
      {tab === "products" && <ProductsTab />}
      {tab === "counters" && <CountersTab />}
      {tab === "reviews" && <ReviewsTab />}
      {tab === "feed" && <FeedTab />}
    </AdminLayout>
  );
}

/* ---------------- 공용: 칸 여러 개 고치는 창 ---------------- */

type FieldDef = { key: string; label: string; hint?: string; kind?: "text" | "number" | "area" | "wish" | "slug" };

function FormDialog({
  open, title, desc, fields, initial, onClose, onSave,
}: {
  open: boolean; title: string; desc?: string; fields: FieldDef[]; initial: Record<string, unknown>;
  onClose: () => void; onSave: (v: Record<string, string>) => Promise<unknown>;
}) {
  // 창을 열 때마다 새로 그려진다(부모가 open 일 때만 그림) - 처음 값은 그때 한 번
  const [v, setV] = useState<Record<string, string>>(() => Object.fromEntries(fields.map((f) => [f.key, initial[f.key] == null ? "" : String(initial[f.key])])));
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try {
      await onSave(v);
      toast.success("저장했어요");
      onClose();
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog open={open} onOpenChange={(o: boolean) => !o && !busy && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-[15px]">{title}</DialogTitle>
          {desc && <DialogDescription>{desc}</DialogDescription>}
        </DialogHeader>
        <div className="grid gap-3">
          {fields.map((f) => (
            <label key={f.key} className="grid gap-1 text-[13px]">
              <span className="font-semibold">{f.label}{f.hint && <span className="ml-1.5 font-normal text-muted-foreground">{f.hint}</span>}</span>
              {f.kind === "area" ? (
                <Textarea rows={3} value={v[f.key] ?? ""} onChange={(e) => setV({ ...v, [f.key]: e.target.value })} />
              ) : f.kind === "wish" ? (
                <div className="flex flex-wrap gap-1.5">
                  {Object.entries(WISH_LABEL).map(([k, l]) => (
                    <Button key={k} type="button" size="sm" variant={v[f.key] === k ? "default" : "outline"} className="h-7" onClick={() => setV({ ...v, [f.key]: k })}>{l}</Button>
                  ))}
                </div>
              ) : (
                <Input inputMode={f.kind === "number" ? "decimal" : undefined} value={v[f.key] ?? ""} onChange={(e) => setV({ ...v, [f.key]: e.target.value })} />
              )}
            </label>
          ))}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={busy}>취소</Button>
          <Button onClick={save} disabled={busy}>{busy ? "저장 중…" : "저장"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function HideButton({ hidden, onToggle }: { hidden: boolean; onToggle: () => void }) {
  return (
    <Button size="sm" variant="outline" className="h-7" onClick={(e: React.MouseEvent) => { e.stopPropagation(); onToggle(); }}>
      {hidden ? <><Eye className="mr-1 h-3.5 w-3.5" />보이기</> : <><EyeOff className="mr-1 h-3.5 w-3.5" />숨기기</>}
    </Button>
  );
}

function EditButton({ onClick }: { onClick: () => void }) {
  return (
    <Button size="sm" variant="outline" className="h-7" onClick={(e: React.MouseEvent) => { e.stopPropagation(); onClick(); }}>
      <Pencil className="mr-1 h-3.5 w-3.5" />고치기
    </Button>
  );
}

const toggle = async (fn: () => Promise<unknown>, reload: () => void) => {
  try {
    await fn();
    toast.success("바꿨어요");
    reload();
  } catch (e) {
    toast.error(errorText(e));
  }
};

/* ---------------- 상품 숫자 ---------------- */

const PRODUCT_FIELDS: FieldDef[] = [
  { key: "views", label: "오늘 본 사람", hint: "\"오늘 N명이 봤어요\"", kind: "number" },
  { key: "badge", label: "배지", hint: "예: BEST 1, NEW, HOT, 할인중 (비우면 없음)" },
  { key: "rank", label: "많이 보는 순위", hint: "1부터, 비우면 순위 밖", kind: "number" },
  { key: "listPrice", label: "정가", hint: "줄긋기 값, 전체 값 기준", kind: "number" },
  { key: "visitors", label: "누적 시작 숫자", hint: "서버 누적이 없을 때 쓰는 값", kind: "number" },
  { key: "visitorsPerDay", label: "누적 하루 증가", kind: "number" },
];

function ProductsTab() {
  const { data, loading, error, reload } = useApi<PromoProductRow[]>("/promo/products");
  const [edit, setEdit] = useState<PromoProductRow | null>(null);
  const [adding, setAdding] = useState(false);
  const [q, setQ] = useState("");
  const rows = useMemo(() => {
    const all = (data ?? []).slice().sort((a, b) => (a.rank ?? 999) - (b.rank ?? 999) || a.slug.localeCompare(b.slug));
    const k = q.trim().toLowerCase();
    return k ? all.filter((r) => r.slug.includes(k)) : all;
  }, [data, q]);
  const cols: Column<PromoProductRow>[] = [
    { key: "slug", header: "상품", cell: (r) => <div><ProductName slug={r.slug} /><div className="font-mono text-[11px] text-muted-foreground">{r.slug}</div></div> },
    { key: "state", header: "", cell: (r) => (on(r.hidden) ? <StatusBadge tone="neutral">숨김</StatusBadge> : null) },
    { key: "views", header: "오늘 본 사람", align: "right", cell: (r) => n(r.views) },
    { key: "real", header: "실제 후기", align: "right", cell: (r) => (r.realCount ? (
      <div>
        <div>실제 {n(r.realCount)}개, 평균 ★ {Number(r.realRating ?? 0).toFixed(1)}</div>
        <div className="text-[11px] text-muted-foreground">관리자 {n(r.adminCount ?? 0)}, 손님 {n(r.userCount ?? 0)}</div>
      </div>
    ) : <span className="text-muted-foreground">없음</span>) },
    { key: "badge", header: "배지", cell: (r) => (r.badge ? <StatusBadge tone="info">{r.badge}</StatusBadge> : "-") },
    { key: "rank", header: "순위", align: "right", cell: (r) => r.rank ?? "-" },
    { key: "list", header: "정가", align: "right", cell: (r) => (r.listPrice ? `${n(r.listPrice)}원` : "-") },
    { key: "at", header: "바꾼 때", cell: (r) => <span className="text-[12px]">{fmtDateTime(r.updtDate)}</span> },
    { key: "act", header: "", align: "right", cell: (r) => (
      <div className="flex justify-end gap-1.5">
        <EditButton onClick={() => setEdit(r)} />
        <HideButton hidden={on(r.hidden)} onToggle={() => toggle(() => promoApi.putProduct(r.slug, { hidden: !on(r.hidden) }), reload)} />
      </div>
    ) },
  ];
  return (
    <>
      <ErrorBox error={error} onRetry={reload} />
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <SearchInput value={q} onChange={setQ} placeholder="상품 코드로 찾기" className="w-60" />
        <Button size="sm" onClick={() => setAdding(true)}><Plus className="mr-1 h-4 w-4" />상품 넣기</Button>
      </div>
      <p className="mb-2 text-[12.5px] text-muted-foreground">숨기면 그 상품의 숫자, 별점, 배지가 손님 화면에서 안 보여요. 판매가는 여기서 안 바뀌어요(상품 메뉴).<br />별점과 후기 수는 직접 넣지 않아요. "보이는 후기"에 넣은 후기와 손님이 쓴 후기 중 숨기지 않은 것으로 저절로 셈해요(후기가 없으면 손님 화면에 별점이 안 보여요).</p>
      <DataTable columns={cols} rows={rows} rowKey={(r) => r.slug} loading={loading} error={error ? "불러오지 못했어요." : null} empty="설정한 상품이 없어요." onRowClick={setEdit} />
      {(!!edit || adding) && (
      <FormDialog
        open={!!edit || adding}
        title={edit ? `상품 숫자: ${edit.slug}` : "상품 넣기"}
        desc="비운 칸은 손님 화면에서 그 조각이 빠져요."
        fields={edit ? PRODUCT_FIELDS : [{ key: "slug", label: "상품 코드", hint: "예: unmyeong-saju" }, ...PRODUCT_FIELDS]}
        initial={(edit ?? {}) as Record<string, unknown>}
        onClose={() => { setEdit(null); setAdding(false); }}
        onSave={async (v) => {
          const slug = edit ? edit.slug : (v.slug ?? "").trim();
          if (!slug) throw new Error("상품 코드를 넣어 주세요.");
          const body: Record<string, unknown> = {};
          for (const f of PRODUCT_FIELDS) body[f.key] = v[f.key]?.trim() ?? "";
          await promoApi.putProduct(slug, body);
          reload();
        }}
      />
      )}
    </>
  );
}

/* ---------------- 누적 숫자 ---------------- */

function CountersTab() {
  const { data, loading, error, reload } = useApi<PromoCounter[]>("/promo/counters");
  const g = useApi<PromoGlobal>("/promo/global");
  const [edit, setEdit] = useState<PromoCounter | null>(null);
  const [adding, setAdding] = useState(false);
  const [gEdit, setGEdit] = useState(false);
  const cols: Column<PromoCounter>[] = [
    { key: "key", header: "숫자", cell: (r) => (r.key === "total" ? <b>홈 전체 누적</b> : <div><ProductName slug={r.key} /><div className="font-mono text-[11px] text-muted-foreground">{r.key}</div></div>) },
    { key: "state", header: "", cell: (r) => (on(r.enabled) ? null : <StatusBadge tone="neutral">멈춤</StatusBadge>) },
    { key: "shown", header: "지금 보이는 숫자", align: "right", cell: (r) => <b>{n(r.shown)}</b> },
    { key: "base", header: "시작 숫자", align: "right", cell: (r) => n(r.baseCount) },
    { key: "fake", header: "자동 증가 누계", align: "right", cell: (r) => n(r.fakeAdded) },
    { key: "real", header: "실제 방문 누계", align: "right", cell: (r) => n(r.realAdded) },
    { key: "day", header: "하루 자동 증가", align: "right", cell: (r) => `${n(r.dayMin)} ~ ${n(r.dayMax)}` },
    { key: "today", header: "오늘", align: "right", cell: (r) => `${n(r.todayAdded)} / ${n(r.todayTarget)}` },
    { key: "act", header: "", align: "right", cell: (r) => (
      <div className="flex justify-end gap-1.5">
        <EditButton onClick={() => setEdit(r)} />
        <Button size="sm" variant="outline" className="h-7" onClick={(e: React.MouseEvent) => { e.stopPropagation(); toggle(() => promoApi.putCounter(r.key, { enabled: !on(r.enabled) }), reload); }}>
          {on(r.enabled) ? "멈추기" : "다시 켜기"}
        </Button>
      </div>
    ) },
  ];
  const gv = g.data ?? {};
  return (
    <>
      <ErrorBox error={error} onRetry={reload} />
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/40 px-4 py-2.5 text-[13px]">
        <span>
          서버 숫자를 못 받을 때 쓰는 홈 기본값: 누적 {n(gv.totalUsers)}명, 하루 {n(gv.totalUsersPerDay)}명씩, 기준일 {gv.growthBaseDate ?? "-"}
        </span>
        <Button size="sm" variant="outline" className="h-7" onClick={() => setGEdit(true)}><Pencil className="mr-1 h-3.5 w-3.5" />고치기</Button>
      </div>
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="text-[12.5px] text-muted-foreground">보이는 숫자 = 시작 숫자 + 자동 증가(10분마다, 하루 범위 안에서 무작위) + 실제 방문. 멈추면 더 늘지 않아요.</p>
        <Button size="sm" onClick={() => setAdding(true)}><Plus className="mr-1 h-4 w-4" />숫자 넣기</Button>
      </div>
      <DataTable columns={cols} rows={data ?? []} rowKey={(r) => r.key} loading={loading} error={error ? "불러오지 못했어요." : null} empty="누적 숫자가 없어요." onRowClick={setEdit} />
      {(!!edit || adding) && (
      <FormDialog
        open={!!edit || adding}
        title={edit ? `누적 숫자: ${edit.key === "total" ? "홈 전체" : edit.key}` : "누적 숫자 넣기"}
        fields={[
          ...(edit ? [] : [{ key: "key", label: "상품 코드", hint: "예: unmyeong-saju (홈 전체는 total)" } as FieldDef]),
          { key: "baseCount", label: "시작 숫자", kind: "number" },
          { key: "dayMin", label: "하루 자동 증가 최소", kind: "number" },
          { key: "dayMax", label: "하루 자동 증가 최대", kind: "number" },
        ]}
        initial={(edit ?? { dayMin: 50, dayMax: 950 }) as unknown as Record<string, unknown>}
        onClose={() => { setEdit(null); setAdding(false); }}
        onSave={async (v) => {
          const key = edit ? edit.key : (v.key ?? "").trim();
          if (!key) throw new Error("상품 코드를 넣어 주세요.");
          await promoApi.putCounter(key, { baseCount: v.baseCount, dayMin: v.dayMin, dayMax: v.dayMax });
          reload();
        }}
      />
      )}
      {(gEdit) && (
      <FormDialog
        open={gEdit}
        title="홈 기본값"
        fields={[
          { key: "totalUsers", label: "홈 누적 이용자", kind: "number" },
          { key: "totalUsersPerDay", label: "하루 증가", kind: "number" },
          { key: "growthBaseDate", label: "기준일", hint: "YYYY-MM-DD" },
        ]}
        initial={gv as Record<string, unknown>}
        onClose={() => setGEdit(false)}
        onSave={async (v) => {
          await promoApi.putGlobal(v);
          g.reload();
        }}
      />
      )}
    </>
  );
}

/* ---------------- 보이는 후기 ---------------- */

const REVIEW_FIELDS: FieldDef[] = [
  { key: "slug", label: "상품 코드", hint: "예: reunion, love, talisman" },
  { key: "name", label: "닉네임" },
  { key: "rating", label: "별점", hint: "1~5", kind: "number" },
  { key: "body", label: "후기 글", kind: "area" },
  { key: "writtenAt", label: "작성 일시", hint: "2026-12-20 14:30 또는 2026-12-20, 비우면 지금. 화면엔 'N분 전, N일 전'으로 보여요" },
  { key: "sort", label: "순서", hint: "같은 때면 작을수록 먼저, 비우면 맨 뒤", kind: "number" },
];

function ReviewsTab() {
  const [status, setStatus] = useState("");
  const [slug, setSlug] = useState("");
  const { data, loading, error, reload } = useApi<PromoReview[]>(`/promo/reviews?status=${status}`);
  const [edit, setEdit] = useState<PromoReview | null>(null);
  const [adding, setAdding] = useState(false);
  const [bulk, setBulk] = useState(false);
  const sampleLeft = (data ?? []).filter((r) => on(r.sample) && !on(r.hidden)).length;
  const hideSamples = async () => {
    if (!window.confirm(`처음 넣은 시험 후기 ${sampleLeft}개를 모두 숨길까요? 지우지 않고 숨기기만 해요(다시 보이게 할 수 있어요).`)) return;
    try {
      const r = await promoApi.hideSamples();
      toast.success(`시험 후기 ${r?.count ?? 0}개를 숨겼어요`);
      reload();
    } catch (e) {
      toast.error(errorText(e));
    }
  };
  const slugs = useMemo(() => Array.from(new Set((data ?? []).map((r) => r.slug))).sort(), [data]);
  const rows = useMemo(() => (data ?? []).filter((r) => !slug || r.slug === slug), [data, slug]);
  const cols: Column<PromoReview>[] = [
    { key: "slug", header: "상품", cell: (r) => <ProductName slug={r.slug} /> },
    { key: "name", header: "닉네임", cell: (r) => r.name },
    { key: "rating", header: "별점", cell: (r) => `★ ${r.rating}` },
    { key: "body", header: "글", cell: (r) => <span className="line-clamp-2 max-w-[420px]">{r.body}</span> },
    { key: "written", header: "작성 일시", cell: (r) => <span className="whitespace-nowrap">{r.writtenAt ?? "-"}</span> },
    { key: "ago", header: "보이는 때", cell: (r) => agoText(r.minutesAgo) },
    { key: "state", header: "", cell: (r) => (
      <div className="flex gap-1">
        {on(r.sample) ? <StatusBadge tone="warning">시험</StatusBadge> : null}
        {on(r.hidden) ? <StatusBadge tone="neutral">숨김</StatusBadge> : null}
      </div>
    ) },
    { key: "act", header: "", align: "right", cell: (r) => (
      <div className="flex justify-end gap-1.5">
        <EditButton onClick={() => setEdit(r)} />
        <HideButton hidden={on(r.hidden)} onToggle={() => toggle(() => promoApi.putReview(r.id, { hidden: !on(r.hidden) }), reload)} />
      </div>
    ) },
  ];
  return (
    <>
      <ErrorBox error={error} onRetry={reload} />
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <FilterChips value={status} onChange={setStatus} options={[{ value: "", label: "전체" }, { value: "visible", label: "보이는 것" }, { value: "hidden", label: "숨긴 것" }, { value: "sample", label: "시험 후기" }]} />
          <FilterChips value={slug} onChange={setSlug} options={[{ value: "", label: "모든 상품" }, ...slugs.map((s) => ({ value: s, label: s }))]} />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {sampleLeft > 0 && <Button size="sm" variant="outline" onClick={hideSamples}><EyeOff className="mr-1 h-4 w-4" />시험 후기 모두 숨기기({sampleLeft})</Button>}
          <Button size="sm" variant="outline" onClick={() => setBulk(true)}><Plus className="mr-1 h-4 w-4" />한꺼번에 넣기</Button>
          <Button size="sm" onClick={() => setAdding(true)}><Plus className="mr-1 h-4 w-4" />후기 넣기</Button>
        </div>
      </div>
      <p className="mb-2 text-[12.5px] text-muted-foreground">상품 화면, 결제 화면, 홈 후기 띠에 보이는 후기예요. 손님이 직접 쓴 후기("후기" 메뉴)도 함께 보여요. 숨기지 않은 후기 수와 평균이 손님 화면의 별점, 후기 수가 돼요. "시험" 표시는 처음 넣어 둔 시험 데이터예요.</p>
      <DataTable columns={cols} rows={rows} rowKey={(r) => String(r.id)} loading={loading} error={error ? "불러오지 못했어요." : null} empty="후기가 없어요." onRowClick={setEdit} />
      {(!!edit || adding) && (
      <FormDialog
        open={!!edit || adding}
        title={edit ? "후기 고치기" : "후기 넣기"}
        fields={REVIEW_FIELDS}
        initial={(edit ?? { rating: 5, slug: slug || "" }) as unknown as Record<string, unknown>}
        onClose={() => { setEdit(null); setAdding(false); }}
        onSave={async (v0) => {
          // 작성 일시를 쓴다(몇 분 전은 보내지 않는다). 비우면 넣기는 지금, 고치기는 그대로
          const { minutesAgo: _m, updtDate: _u, ...v } = v0 as Record<string, unknown>;
          void _m; void _u;
          if (!String(v.writtenAt ?? "").trim()) delete v.writtenAt;
          if (edit) await promoApi.putReview(edit.id, v);
          else await promoApi.addReview(v);
          reload();
        }}
      />
      )}
      {bulk && <BulkDialog onClose={() => setBulk(false)} onDone={reload} />}
    </>
  );
}

/** 한꺼번에 넣기 - 줄마다 상품|닉네임|별점|글|작성일(별점은 빼도 5, 작성일은 빼면 자동), 미리보기 뒤 저장 */
function BulkDialog({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const parsed = useMemo(() => parseBulk(text), [text]);
  const save = async () => {
    if (!parsed.ok.length || parsed.bad.length) return;
    setBusy(true);
    try {
      const r = await promoApi.addReviews(parsed.ok);
      toast.success(`후기 ${r?.count ?? parsed.ok.length}개를 넣었어요`);
      onDone();
      onClose();
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog open onOpenChange={(o: boolean) => !o && !busy && onClose()}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="text-[15px]">후기 한꺼번에 넣기</DialogTitle>
          <DialogDescription>
            한 줄에 후기 하나: 상품|닉네임|별점|글|작성일. 별점은 빼면 5점, 작성일(2026-12-20 또는 2026-12-20 14:30)은 빼면 첫 줄 20분 전부터 1~3시간씩 벌어져요.
          </DialogDescription>
        </DialogHeader>
        <Textarea
          rows={8}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={"reunion|새벽세시|5|헤어진 이유를 정확하게 짚어서 놀랐어요|2026-12-20 14:30\nlove|봄날|미호가 제 연애 습관을 그대로 말해 줬어요|2026-12-18\nunmyeong-saju|도령팬|4|장표가 생각보다 자세해요"}
          className="font-mono text-[12.5px]"
        />
        {text.trim() ? (
          <div className="max-h-[260px] overflow-auto rounded-md border text-[12.5px]">
            <div className="sticky top-0 border-b bg-muted/60 px-3 py-1.5 font-semibold">
              미리보기: 넣을 것 {parsed.ok.length}개{parsed.bad.length ? `, 고칠 줄 ${parsed.bad.length}개` : ""}
            </div>
            {parsed.bad.map((b) => (
              <div key={`b${b.line}`} className="border-b px-3 py-1.5 text-red-600">
                {b.line}번째 줄: {b.why}<div className="truncate text-[11.5px] text-muted-foreground">{b.text}</div>
              </div>
            ))}
            {parsed.ok.map((r, i) => (
              <div key={i} className="flex gap-2 border-b px-3 py-1.5">
                <span className="w-28 shrink-0"><ProductName slug={r.slug} /></span>
                <span className="w-24 shrink-0 font-semibold">{r.name}</span>
                <span className="w-10 shrink-0">★ {r.rating ?? 5}</span>
                <span className="w-32 shrink-0 whitespace-nowrap text-muted-foreground">{r.writtenAt ?? "자동"}</span>
                <span className="line-clamp-2">{r.body}</span>
              </div>
            ))}
          </div>
        ) : null}
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={busy}>취소</Button>
          <Button onClick={save} disabled={busy || !parsed.ok.length || parsed.bad.length > 0}>
            {busy ? "넣는 중…" : parsed.bad.length ? "고칠 줄을 먼저 고쳐 주세요" : `${parsed.ok.length}개 넣기`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ---------------- 부적 띠 ---------------- */

function FeedTab() {
  const { data, loading, error, reload } = useApi<PromoFeed[]>("/promo/talisman-feed");
  const [edit, setEdit] = useState<PromoFeed | null>(null);
  const [adding, setAdding] = useState(false);
  const fields: FieldDef[] = [
    { key: "name", label: "닉네임", hint: "화면은 앞 세 글자+**숫자** (예: 꿈꾸는**4**)" },
    { key: "wish", label: "부적 갈래", kind: "wish" },
    { key: "writtenAt", label: "요청 일시", hint: "2026-12-20 14:30 또는 2026-12-20, 비우면 지금. 화면엔 'N분 전, N일 전'으로 보여요" },
    { key: "sort", label: "순서", hint: "작을수록 먼저, 비우면 맨 뒤", kind: "number" },
  ];
  const cols: Column<PromoFeed>[] = [
    { key: "sort", header: "순서", align: "right", cell: (r) => r.sort },
    { key: "name", header: "닉네임", cell: (r) => <span>{r.name} <span className="text-muted-foreground">(화면: {maskNick(r.name)})</span></span> },
    { key: "wish", header: "부적", cell: (r) => `${WISH_LABEL[r.wish] ?? r.wish} 부적` },
    { key: "written", header: "요청 일시", cell: (r) => <span className="whitespace-nowrap">{r.writtenAt ?? "-"}</span> },
    { key: "ago", header: "보이는 때", cell: (r) => agoText(r.minutesAgo) },
    { key: "state", header: "", cell: (r) => (on(r.hidden) ? <StatusBadge tone="neutral">숨김</StatusBadge> : null) },
    { key: "act", header: "", align: "right", cell: (r) => (
      <div className="flex justify-end gap-1.5">
        <EditButton onClick={() => setEdit(r)} />
        <HideButton hidden={on(r.hidden)} onToggle={() => toggle(() => promoApi.putFeed(r.id, { hidden: !on(r.hidden) }), reload)} />
      </div>
    ) },
  ];
  return (
    <>
      <ErrorBox error={error} onRetry={reload} />
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="text-[12.5px] text-muted-foreground">홈 부적 칸 아래 "회원 요청으로 한범이 그린 부적" 띠예요. 오른쪽 "N장" 숫자는 상품 숫자 탭의 내 사주 부적(talisman) "누적 시작 숫자", "누적 하루 증가"로 정해요.</p>
        <Button size="sm" onClick={() => setAdding(true)}><Plus className="mr-1 h-4 w-4" />줄 넣기</Button>
      </div>
      <DataTable columns={cols} rows={data ?? []} rowKey={(r) => String(r.id)} loading={loading} error={error ? "불러오지 못했어요." : null} empty="줄이 없어요." onRowClick={setEdit} />
      {(!!edit || adding) && (
      <FormDialog
        open={!!edit || adding}
        title={edit ? "부적 띠 고치기" : "부적 띠 넣기"}
        fields={fields}
        initial={(edit ?? { wish: "wealth" }) as unknown as Record<string, unknown>}
        onClose={() => { setEdit(null); setAdding(false); }}
        onSave={async (v0) => {
          // 요청 일시를 쓴다(몇 분 전은 보내지 않는다). 비우면 넣기는 지금, 고치기는 그대로
          const { minutesAgo: _m, updtDate: _u, ...v } = v0 as Record<string, unknown>;
          void _m; void _u;
          if (!String(v.writtenAt ?? "").trim()) delete v.writtenAt;
          if (edit) await promoApi.putFeed(edit.id, v);
          else await promoApi.addFeed(v);
          reload();
        }}
      />
      )}
    </>
  );
}
