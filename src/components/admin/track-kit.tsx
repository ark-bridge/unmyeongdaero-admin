/**
 * 추적 화면 공용 부품.
 *  FunnelBars   단계별 막대(전체 대비 %, 앞 단계 대비 남은 %, 나간 사람)
 *  StepCell     표 칸 하나(숫자 + 앞 단계 대비 %)
 *  AttrBlock    유입 기록(first/last) 보기
 *  PeriodBar    화면 공통 기간 고르기(오늘, 7일, 30일, 직접)
 */
import { type ReactNode } from "react";
import { ArrowDown, RefreshCw } from "lucide-react";
import { cn } from "@/components/ui/utils";
import { PeriodPicker } from "@/components/admin/charts";
import { Button } from "@/components/ui/button";
import { fmtNum, num, pct, todayKST } from "@/lib/format";
import { periodLabel, usePeriod } from "@/lib/period";
import { ATTR_LABEL, type Attribution } from "@/services/common";
import { STEP_LABEL } from "@/services/track";
import { openDrawer } from "@/lib/drawer-store";
import { EXTRA_ATTR_LABEL, attrValue, useProductNames } from "@/lib/labels";

export interface StepCount { key: string; label?: string; count: number }

const stepName = (s: { key: string; label?: string }) => s.label || STEP_LABEL[s.key] || s.key;

/** 앞 단계 대비 가장 많이 빠진 단계 번호(첫 단계 제외, 앞 단계가 0이면 무시) */
export function worstDrop(counts: number[]): number {
  let worst = -1;
  let worstRate = 1.01;
  for (let i = 1; i < counts.length; i++) {
    const prev = counts[i - 1];
    if (prev <= 0) continue;
    const kept = counts[i] / prev;
    if (kept < worstRate) { worstRate = kept; worst = i; }
  }
  return worst;
}

/** 단계별 막대 */
export function FunnelBars({ steps, compact, revenue }: { steps: StepCount[]; compact?: boolean; revenue?: number }) {
  if (!steps.length) return <p className="py-6 text-center text-[13px] text-muted-foreground">단계 데이터가 없어요.</p>;
  const counts = steps.map((s) => num(s.count));
  const first = counts[0] || 0;
  const max = Math.max(1, ...counts);
  const worst = worstDrop(counts);
  const paidIdx = steps.findIndex((s) => s.key === "paid");
  return (
    <div>
      <ol className="space-y-0">
        {steps.map((s, i) => {
          const c = counts[i];
          const prev = i > 0 ? counts[i - 1] : null;
          const lost = prev != null ? Math.max(0, prev - c) : 0;
          const isWorst = i === worst && lost > 0;
          return (
            <li key={s.key}>
              {i > 0 && !compact && (
                <div className={cn("ml-[22px] flex items-center gap-1.5 py-0.5 text-[11.5px]", isWorst ? "font-semibold text-destructive" : "text-muted-foreground")}>
                  <ArrowDown className="h-3 w-3" />
                  {prev! > 0 ? <>앞 단계에서 <b className="tnum">{pct(c, prev)}</b> 남음, <span className="tnum">{fmtNum(lost)}명 나감</span>{isWorst && " (가장 많이 빠지는 곳)"}</> : "앞 단계가 0명"}
                </div>
              )}
              <div className={cn("grid grid-cols-[18px_minmax(88px,140px)_minmax(0,1fr)_auto] items-center gap-2.5 rounded-md px-1", compact ? "py-0.5" : "py-1", i === paidIdx && "bg-primary/[0.06]")}>
                <span className="text-center text-[11px] tnum text-muted-foreground">{i + 1}</span>
                <span className={cn("truncate text-[13px]", i === paidIdx && "font-bold text-gold")}>{stepName(s)}</span>
                <div className="h-5 rounded bg-muted">
                  <div
                    className={cn("h-5 rounded", isWorst ? "bg-destructive/70" : i === paidIdx ? "bg-primary" : "bg-primary/55")}
                    style={{ width: `${c > 0 ? Math.max(1.5, (c / max) * 100) : 0}%` }}
                  />
                </div>
                <div className="flex min-w-[150px] items-baseline justify-end gap-2 text-right">
                  <b className="tnum text-[14px]">{fmtNum(c)}<span className="text-[11px] font-normal text-muted-foreground">명</span></b>
                  <span className="w-[52px] tnum text-[12px] text-muted-foreground" title="첫 단계(방문) 대비">{i === 0 ? "100%" : pct(c, first)}</span>
                  {compact && i > 0 && <span className={cn("w-[52px] tnum text-[11.5px]", isWorst ? "text-destructive" : "text-muted-foreground")} title="앞 단계 대비 남은 비율">{pct(c, prev)}</span>}
                </div>
              </div>
            </li>
          );
        })}
      </ol>
      {(paidIdx >= 0 || revenue != null) && (
        <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 border-t pt-3 text-[12.5px] text-muted-foreground">
          {paidIdx >= 0 && <span>방문 → 결제 <b className="tnum text-foreground">{pct(counts[paidIdx], first, 2)}</b></span>}
          {paidIdx >= 0 && revenue != null && <span>매출 <b className="tnum text-foreground">{fmtNum(revenue)}원</b></span>}
          {paidIdx >= 0 && revenue != null && first > 0 && <span>방문 1명당 <b className="tnum text-foreground">{fmtNum(Math.round(revenue / first))}원</b></span>}
          {paidIdx >= 0 && revenue != null && counts[paidIdx] > 0 && <span>결제자 1명당 <b className="tnum text-foreground">{fmtNum(Math.round(revenue / counts[paidIdx]))}원</b></span>}
        </div>
      )}
    </div>
  );
}

/** 표 칸 - 숫자 + 앞 단계 대비 % */
export function StepCell({ value, prev, worst }: { value: number; prev?: number | null; worst?: boolean }) {
  return (
    <div className={cn("leading-tight", worst && "text-destructive")}>
      <div className="tnum font-semibold">{fmtNum(value)}</div>
      {prev != null && <div className={cn("tnum text-[11px]", worst ? "font-semibold" : "text-muted-foreground")}>{prev > 0 ? pct(value, prev) : "-"}</div>}
    </div>
  );
}

/** 유입 기록 - first / last 나란히 */
export function AttrBlock({ first, last, stack }: { first?: Attribution | null; last?: Attribution | null; stack?: boolean }) {
  useProductNames();
  const one = (title: string, a?: Attribution | null) => {
    // extra(lk, ref_share 등), clickIds 같은 안쪽 묶음은 한 겹 풀어서 보여 준다
    const flat: [string, unknown][] = [];
    if (a) for (const [k, v] of Object.entries(a)) {
      if (v && typeof v === "object" && !Array.isArray(v)) for (const [k2, v2] of Object.entries(v as Record<string, unknown>)) flat.push([k2, v2]);
      else flat.push([k, v]);
    }
    // 사람이 먼저 볼 것부터: 유입처, 매체, 캠페인, 소재, 이전 사이트, 첫 화면 … 방문자 번호와 첫 주소는 맨 뒤
    const ORDER = ["source", "utm_source", "utmSource", "medium", "utm_medium", "utmMedium", "campaign", "utm_campaign", "utmCampaign", "content", "utm_content", "utmContent", "lk", "link", "refShare", "ref_share", "share", "referrer", "landing", "landingPath", "place_from", "place_section", "place_slug", "place_category", "place_pos", "device", "at", "touchedAt"];
    const rank = (k: string) => { const i = ORDER.indexOf(k); return i < 0 ? 50 : i; };
    const entries = flat.filter(([k, v]) => v != null && v !== "" && typeof v !== "object" && !["touchType", "regDate", "anonId", "landingUrl"].includes(k)).sort((a, b) => rank(a[0]) - rank(b[0]));
    return (
      <div className="min-w-0 rounded-lg border bg-card px-3.5 py-2.5">
        <div className="mb-1.5 text-[12px] font-semibold text-foreground">{title}</div>
        {entries.length === 0 ? <div className="text-[13px] text-muted-foreground">기록 없음 (바로 들어옴)</div> : (
          <dl className="space-y-1 text-[13px]">
            {entries.map(([k, v]) => {
              const isLink = k === "lk" || k === "link";
              const isShare = k === "refShare" || k === "ref_share" || k === "share";
              return (
                <div key={k} className="grid grid-cols-[96px_1fr] gap-2">
                  <dt className="text-muted-foreground">{ATTR_LABEL[k] ?? EXTRA_ATTR_LABEL[k] ?? k}</dt>
                  <dd className="min-w-0 break-all">
                    {isLink ? <button type="button" className="text-gold hover:underline" onClick={() => openDrawer("link", String(v))}>{String(v)}</button>
                      : isShare ? <button type="button" className="text-gold hover:underline" onClick={() => openDrawer("share", String(v))}>{String(v)}</button>
                      : k === "anonId" || k === "landingUrl" ? <span className="text-[12px] text-muted-foreground">{String(v)}</span>
                      : <span title={String(v)}>{attrValue(k, v)}</span>}
                  </dd>
                </div>
              );
            })}
          </dl>
        )}
      </div>
    );
  };
  return (
    <div className={stack ? "grid grid-cols-1 gap-2" : "grid grid-cols-1 gap-2 sm:grid-cols-2"}>
      {one("처음 들어온 길", first)}
      {one("마지막으로 들어온 길", last)}
    </div>
  );
}

/** 화면 공통 기간 고르기 + 새로고침 */
export function PeriodBar({ onReload, loading, extra }: { onReload?: () => void; loading?: boolean; extra?: ReactNode }) {
  const [p, setP] = usePeriod();
  return (
    <div className="flex flex-wrap items-center gap-2">
      {extra}
      <span className="hidden text-[12px] text-muted-foreground lg:inline">{periodLabel(p)}</span>
      <label className="flex h-9 cursor-pointer items-center gap-1.5 rounded-md border bg-card px-2.5 text-[12.5px] text-muted-foreground" title="테스트 계정의 가입, 주문도 셉니다">
        <input type="checkbox" checked={!!p.test} onChange={(e) => setP({ ...p, test: e.target.checked })} className="accent-[var(--primary)]" />
        테스트 계정 포함
      </label>
      <PeriodPicker preset={p.preset} from={p.from} to={p.to} today={todayKST()} onChange={(v) => setP({ ...v, test: p.test })} presets={["1", "7", "30"]} />
      {onReload && (
        <Button variant="outline" size="sm" className="h-9" onClick={onReload}>
          <RefreshCw className={cn("mr-1 h-4 w-4", loading && "animate-spin")} /> 새로고침
        </Button>
      )}
    </div>
  );
}
