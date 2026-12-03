/**
 * 가벼운 차트 부품(2026-10-07) — 차트 라이브러리 없이 인라인 SVG 로 그린다(대시보드 · 방문 분석 · 오류 기록).
 *  · BarTrend   날짜별 막대 하나(한 지표) — 막대에 올리면 날짜·값
 *  · LineTrend  날짜별 선 1~2개(같은 단위끼리만) — 세로 기준선 + 그 날 값들, 범례
 *  · HBarList   순위 목록(가로 막대) — 표처럼 읽힌다
 *  · SplitBar   둘로 나눈 비율(앱/웹 등) — 100% 막대 + 범례
 * 색은 두 개만 쓴다: 운명대로 파랑(첫 계열), 주황(둘째 계열). 둘 다 흰 바탕 3:1 이상, 색약 구분 확인함.
 * 축은 하나만(단위가 다른 두 지표는 차트를 나눈다).
 */
import { useEffect, useRef, useState, type ReactNode } from "react";

export const SERIES = ["#1d3a94", "#d97706"] as const;

/** 부모 너비를 따라간다 */
function useWidth<T extends HTMLElement>() {
  const ref = useRef<T | null>(null);
  const [w, setW] = useState(600);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver((es) => {
      const cw = Math.floor(es[0].contentRect.width);
      if (cw > 0) setW(cw);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

/** 축 눈금용 보기 좋은 최댓값 */
function niceMax(v: number) {
  if (v <= 0) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / p;
  const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10;
  return step * p;
}

const short = (v: number) => {
  const a = Math.abs(v);
  if (a >= 100_000_000) return `${+(v / 100_000_000).toFixed(1)}억`;
  if (a >= 10_000) return `${+(v / 10_000).toFixed(1)}만`;
  return v.toLocaleString("ko-KR");
};

const md = (d: string) => (d.length >= 10 ? `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}` : d);

const PAD = { l: 44, r: 10, t: 10, b: 22 };

function Tip({ x, w, children }: { x: number; w: number; children: ReactNode }) {
  const left = Math.min(Math.max(x, 70), w - 70);
  return (
    <div
      className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 whitespace-nowrap rounded-md border bg-popover px-2.5 py-1.5 text-[12px] shadow-md"
      style={{ left }}
    >
      {children}
    </div>
  );
}

function Grid({ w, h, max, fmt }: { w: number; h: number; max: number; fmt: (v: number) => string }) {
  const ticks = [0, 0.5, 1];
  return (
    <g>
      {ticks.map((t) => {
        const y = PAD.t + (h - PAD.t - PAD.b) * (1 - t);
        return (
          <g key={t}>
            <line x1={PAD.l} x2={w - PAD.r} y1={y} y2={y} stroke="currentColor" strokeOpacity={t === 0 ? 0.25 : 0.08} />
            <text x={PAD.l - 6} y={y + 3.5} textAnchor="end" fontSize={10.5} fill="currentColor" fillOpacity={0.55}>
              {fmt(max * t)}
            </text>
          </g>
        );
      })}
    </g>
  );
}

function XLabels({ dates, x, h, fmt = md }: { dates: string[]; x: (i: number) => number; h: number; fmt?: (d: string) => string }) {
  if (dates.length === 0) return null;
  const every = Math.max(1, Math.ceil(dates.length / 8));
  return (
    <g>
      {dates.map((d, i) =>
        i === dates.length - 1 || (i % every === 0 && dates.length - 1 - i >= Math.ceil(every / 2)) ? (
          <text key={d} x={x(i)} y={h - 6} textAnchor="middle" fontSize={10.5} fill="currentColor" fillOpacity={0.55}>
            {fmt(d)}
          </text>
        ) : null,
      )}
    </g>
  );
}

/* ───────── 날짜별 막대 ───────── */

export function BarTrend({
  data, height = 180, color = SERIES[0], fmt = (v: number) => v.toLocaleString("ko-KR"), label, xLabel,
}: {
  data: { date: string; value: number }[];
  height?: number;
  color?: string;
  /** 툴팁 값 표시 */
  fmt?: (v: number) => string;
  /** 툴팁에 붙일 지표 이름 */
  label?: string;
  /** 아래 눈금 글자(기본: 날짜 → 월/일) */
  xLabel?: (d: string) => string;
}) {
  const [ref, w] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const n = data.length;
  const max = niceMax(Math.max(0, ...data.map((d) => d.value)));
  const iw = w - PAD.l - PAD.r;
  const ih = height - PAD.t - PAD.b;
  const slot = n > 0 ? iw / n : iw;
  const bw = Math.max(2, Math.min(28, slot - 2));
  const cx = (i: number) => PAD.l + slot * i + slot / 2;
  return (
    <div ref={ref} className="relative text-foreground" onMouseLeave={() => setHover(null)}>
      <svg width={w} height={height} role="img" aria-label={label}>
        <Grid w={w} h={height} max={max} fmt={short} />
        {data.map((d, i) => {
          const bh = max > 0 ? (d.value / max) * ih : 0;
          const x = cx(i) - bw / 2;
          const y = PAD.t + ih - bh;
          const r = Math.min(4, bw / 2, bh);
          return (
            <g key={d.date} onMouseEnter={() => setHover(i)}>
              <rect x={PAD.l + slot * i} y={PAD.t} width={slot} height={ih} fill="transparent" />
              {bh > 0 && (
                <path
                  d={`M${x},${y + bh} V${y + r} Q${x},${y} ${x + r},${y} H${x + bw - r} Q${x + bw},${y} ${x + bw},${y + r} V${y + bh} Z`}
                  fill={color}
                  fillOpacity={hover == null || hover === i ? 1 : 0.45}
                />
              )}
            </g>
          );
        })}
        <XLabels dates={data.map((d) => d.date)} x={cx} h={height} fmt={xLabel} />
      </svg>
      {hover != null && data[hover] && (
        <Tip x={cx(hover)} w={w}>
          <div className="text-muted-foreground">{data[hover].date}</div>
          <div className="font-semibold tnum">{label ? `${label} ` : ""}{fmt(data[hover].value)}</div>
        </Tip>
      )}
    </div>
  );
}

/* ───────── 날짜별 선(1~2개) ───────── */

export function LineTrend({
  dates, series, height = 200, fmt = (v: number) => v.toLocaleString("ko-KR"),
}: {
  dates: string[];
  /** 같은 단위끼리만(축이 하나다). 최대 2개 */
  series: { name: string; values: number[]; color?: string }[];
  height?: number;
  fmt?: (v: number) => string;
}) {
  const [ref, w] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const n = dates.length;
  const max = niceMax(Math.max(0, ...series.flatMap((s) => s.values)));
  const iw = w - PAD.l - PAD.r;
  const ih = height - PAD.t - PAD.b;
  const x = (i: number) => PAD.l + (n <= 1 ? iw / 2 : (iw * i) / (n - 1));
  const y = (v: number) => PAD.t + ih - (max > 0 ? (v / max) * ih : 0);
  const onMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const i = n <= 1 ? 0 : Math.round(((px - PAD.l) / iw) * (n - 1));
    setHover(Math.min(Math.max(i, 0), n - 1));
  };
  return (
    <div ref={ref} className="relative text-foreground">
      {series.length > 1 && (
        <div className="mb-1.5 flex flex-wrap gap-3 text-[12px] text-muted-foreground">
          {series.map((s, si) => (
            <span key={s.name} className="inline-flex items-center gap-1.5">
              <i className="inline-block h-[3px] w-3.5 rounded-full" style={{ background: s.color ?? SERIES[si] }} />
              {s.name}
            </span>
          ))}
        </div>
      )}
      <svg width={w} height={height} onMouseMove={onMove} onMouseLeave={() => setHover(null)} role="img" aria-label={series.map((s) => s.name).join(", ")}>
        <Grid w={w} h={height} max={max} fmt={short} />
        {hover != null && <line x1={x(hover)} x2={x(hover)} y1={PAD.t} y2={PAD.t + ih} stroke="currentColor" strokeOpacity={0.2} />}
        {series.map((s, si) => {
          const c = s.color ?? SERIES[si];
          const d = s.values.map((v, i) => `${i === 0 ? "M" : "L"}${x(i)},${y(v)}`).join(" ");
          return (
            <g key={s.name}>
              <path d={d} fill="none" stroke={c} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
              {hover != null && s.values[hover] != null && (
                <circle cx={x(hover)} cy={y(s.values[hover])} r={4} fill={c} stroke="var(--card)" strokeWidth={2} />
              )}
            </g>
          );
        })}
        <XLabels dates={dates} x={x} h={height} />
      </svg>
      {hover != null && dates[hover] && (
        <Tip x={x(hover)} w={w}>
          <div className="text-muted-foreground">{dates[hover]}</div>
          {series.map((s, si) => (
            <div key={s.name} className="flex items-center gap-1.5">
              <i className="inline-block h-2 w-2 rounded-full" style={{ background: s.color ?? SERIES[si] }} />
              <span className="text-muted-foreground">{s.name}</span>
              <b className="tnum">{fmt(s.values[hover] ?? 0)}</b>
            </div>
          ))}
        </Tip>
      )}
    </div>
  );
}

/* ───────── 순위 목록(가로 막대) ───────── */

export function HBarList<T>({
  rows, label, value, fmt = (v: number) => v.toLocaleString("ko-KR"), sub, onClick, empty = "데이터가 없어요.", color = SERIES[0],
}: {
  rows: T[];
  label: (r: T) => ReactNode;
  value: (r: T) => number;
  fmt?: (v: number) => string;
  /** 오른쪽 작은 보조 값 */
  sub?: (r: T) => ReactNode;
  onClick?: (r: T) => void;
  empty?: ReactNode;
  color?: string;
}) {
  if (rows.length === 0) return <p className="py-6 text-center text-[13px] text-muted-foreground">{empty}</p>;
  const max = Math.max(1, ...rows.map(value));
  return (
    <ol className="space-y-1">
      {rows.map((r, i) => {
        const v = value(r);
        return (
          <li
            key={i}
            onClick={onClick ? () => onClick(r) : undefined}
            className={`grid grid-cols-[18px_minmax(0,1fr)_auto] items-center gap-2 rounded-md px-1.5 py-1 text-[13px] ${onClick ? "cursor-pointer hover:bg-accent/50" : ""}`}
            title={`${v.toLocaleString("ko-KR")}`}
          >
            <span className="tnum text-[11.5px] text-muted-foreground">{i + 1}</span>
            <div className="min-w-0">
              <div className="truncate">{label(r)}</div>
              <div className="mt-0.5 h-1.5 rounded-full bg-muted">
                <div className="h-1.5 rounded-full" style={{ width: `${Math.max(2, (v / max) * 100)}%`, background: color }} />
              </div>
            </div>
            <div className="text-right">
              <div className="tnum font-semibold">{fmt(v)}</div>
              {sub && <div className="text-[11px] text-muted-foreground">{sub(r)}</div>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/* ───────── 둘로 나눈 비율 ───────── */

export function SplitBar({ parts }: { parts: { name: string; value: number }[] }) {
  const total = parts.reduce((a, p) => a + p.value, 0);
  const pct = (v: number) => (total > 0 ? Math.round((v / total) * 1000) / 10 : 0);
  return (
    <div>
      <div className="flex h-3 w-full gap-[2px] overflow-hidden rounded-full bg-muted">
        {total > 0 &&
          parts.map((p, i) =>
            p.value > 0 ? (
              <div key={p.name} title={`${p.name} ${p.value.toLocaleString("ko-KR")} (${pct(p.value)}%)`} style={{ width: `${pct(p.value)}%`, background: SERIES[i % SERIES.length] }} />
            ) : null,
          )}
      </div>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[12.5px]">
        {parts.map((p, i) => (
          <span key={p.name} className="inline-flex items-center gap-1.5">
            <i className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: SERIES[i % SERIES.length] }} />
            <span className="text-muted-foreground">{p.name}</span>
            <b className="tnum">{p.value.toLocaleString("ko-KR")}</b>
            <span className="tnum text-muted-foreground">{pct(p.value)}%</span>
          </span>
        ))}
      </div>
    </div>
  );
}

/* ───────── 기간 고르기 ───────── */

export type PeriodPreset = "1" | "7" | "14" | "30" | "90" | "custom";

/** 최근 N일 / 직접 고르기 — from·to 는 한국 날짜 YYYY-MM-DD(to 포함) */
export function PeriodPicker({
  preset, from, to, today, onChange, presets = ["1", "7", "30"],
}: {
  preset: PeriodPreset;
  from: string;
  to: string;
  today: string;
  onChange: (v: { preset: PeriodPreset; from: string; to: string }) => void;
  presets?: Exclude<PeriodPreset, "custom">[];
}) {
  const back = (d: string, n: number) => {
    const t = new Date(`${d}T00:00:00Z`);
    t.setUTCDate(t.getUTCDate() - n);
    return t.toISOString().slice(0, 10);
  };
  const btn = (on: boolean) =>
    `h-8 rounded-md px-2.5 text-[12.5px] font-medium transition-colors ${on ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent"}`;
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <div className="flex items-center gap-0.5 rounded-lg border bg-card p-0.5">
        {presets.map((p) => (
          <button key={p} type="button" className={btn(preset === p)} onClick={() => onChange({ preset: p, from: back(today, Number(p) - 1), to: today })}>
            {p === "1" ? "오늘" : `${p}일`}
          </button>
        ))}
        <button type="button" className={btn(preset === "custom")} onClick={() => onChange({ preset: "custom", from, to })}>
          직접
        </button>
      </div>
      {preset === "custom" && (
        <span className="flex items-center gap-1 text-[12.5px] text-muted-foreground">
          <input type="date" value={from} max={to} onChange={(e) => e.target.value && onChange({ preset, from: e.target.value, to })} className="h-8 rounded-md border bg-card px-2 text-[12.5px] text-foreground" />
          ~
          <input type="date" value={to} min={from} max={today} onChange={(e) => e.target.value && onChange({ preset, from, to: e.target.value })} className="h-8 rounded-md border bg-card px-2 text-[12.5px] text-foreground" />
        </span>
      )}
    </div>
  );
}
