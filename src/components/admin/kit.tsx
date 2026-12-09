

/**
 * 어드민 공통 부품(2026-09-22 개편). 모든 화면이 이 5~6개로만 그린다:
 *  PageHeader · StatTile · FilterChips · DataTable · DetailDrawer · ConfirmDialog · StatusBadge · Empty
 * 색은 index.css 토큰(bg-card/text-muted-foreground …)만 쓴다 — 다크/라이트가 자동으로 맞는다.
 */
import { ReactNode, useEffect, useState, type HTMLAttributes } from "react";
import { AlertTriangle, ArrowDown, ArrowUp, ArrowUpDown, Check, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Copy, Inbox, Loader2, Minus, Search, TrendingDown, TrendingUp, X } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/components/ui/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { productName, useProductNames } from "@/lib/labels";

/* ───────── 페이지 헤더 ───────── */
export function PageHeader({ title, count, description, actions, children }: { title: ReactNode; count?: number | null; description?: ReactNode; actions?: ReactNode; children?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
      <div className="min-w-0">
        <h1 className="flex items-baseline gap-2 text-xl font-bold tracking-tight">
          {title}
          {count != null && <span className="text-sm font-medium text-muted-foreground tnum">{count.toLocaleString()}</span>}
        </h1>
        {description && <p className="mt-1 text-[13px] text-muted-foreground">{description}</p>}
        {children}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  );
}

/* ───────── 지표 타일 ───────── */
export function StatTile({ label, value, sub, icon, tone = "default", onClick }: { label: string; value: ReactNode; sub?: ReactNode; icon?: ReactNode; tone?: "default" | "primary" | "warning" | "success" | "danger"; onClick?: () => void }) {
  const toneCls = {
    default: "bg-muted text-muted-foreground",
    primary: "bg-primary/20 text-gold",
    warning: "bg-warning/12 text-warning",
    success: "bg-success/12 text-success",
    danger: "bg-destructive/12 text-destructive",
  }[tone];
  const Tag = onClick ? "button" : "div";
  return (
    <Tag type={onClick ? "button" : undefined} onClick={onClick} className={cn("flex items-center gap-3 rounded-xl border bg-card p-4 text-left", onClick && "transition-colors hover:border-primary/40 hover:bg-accent/40")}>
      {icon && <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-lg", toneCls)}>{icon}</span>}
      <div className="min-w-0">
        <div className="text-[12px] text-muted-foreground">{label}</div>
        <div className="text-xl font-bold tnum leading-tight">{value}</div>
        {sub && <div className="text-[11px] text-muted-foreground">{sub}</div>}
      </div>
    </Tag>
  );
}

/* ───────── 필터 칩(상태 탭) ───────── */
export function FilterChips<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { value: T; label: string; count?: number | null }[] }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            onClick={() => onChange(o.value)}
            className={cn(
              "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[12.5px] font-medium transition-colors",
              on ? "border-primary bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            {o.label}
            {o.count != null && <span className={cn("rounded-full px-1.5 text-[11px] tnum", on ? "bg-white/20" : "bg-muted")}>{o.count}</span>}
          </button>
        );
      })}
    </div>
  );
}

/* ───────── 검색 인풋 ───────── */
export function SearchInput({ value, onChange, placeholder, className }: { value: string; onChange: (v: string) => void; placeholder?: string; className?: string }) {
  return (
    <div className={cn("relative", className)}>
      <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      <Input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="h-9 bg-card pl-8 pr-8" />
      {value && (
        <button type="button" onClick={() => onChange("")} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground" aria-label="지우기"><X className="h-3.5 w-3.5" /></button>
      )}
    </div>
  );
}

/* ───────── 상태 배지 ───────── */
export type BadgeTone = "neutral" | "primary" | "success" | "warning" | "danger" | "info";
const TONE: Record<BadgeTone, string> = {
  neutral: "bg-muted text-muted-foreground",
  primary: "bg-primary/20 text-gold",
  success: "bg-success/12 text-success",
  warning: "bg-warning/14 text-warning",
  danger: "bg-destructive/12 text-destructive",
  info: "bg-info/12 text-info",
};
export function StatusBadge({ tone = "neutral", children, dot }: { tone?: BadgeTone; children: ReactNode; dot?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-0.5 text-[11.5px] font-semibold", TONE[tone])}>
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" />}
      {children}
    </span>
  );
}

/* ───────── 데이터 표 ─────────
   서버 페이징 목록 전용. 정렬/필터는 호출부(쿼리)가 하고 표는 그리기만 한다 — 화면마다 표를 새로 짜지 않게. */
export interface Column<T> {
  key: string;
  header: ReactNode;
  cell: (row: T) => ReactNode;
  /** 열 너비(px 또는 css). 없으면 내용 폭 */
  width?: number | string;
  align?: "left" | "right" | "center";
  /** 좁은 화면에서 숨김 */
  hideBelow?: "md" | "lg";
  className?: string;
  /** 헤더 클릭 정렬 키(서버 sort 파라미터 값). 주면 헤더가 버튼이 된다 */
  sortKey?: string;
  /** 가로로 밀어도 왼쪽에 붙어 있을 열 — 왼쪽에서 떨어진 거리(px). 앞 열들의 width 합을 넣는다 */
  sticky?: number;
}

/** 표 정렬 상태 — 서버에 sort/dir 로 넘긴다 */
export interface SortState { key: string; dir: "asc" | "desc" }
export function DataTable<T>({
  columns, rows, rowKey, loading, error, empty, onRowClick, selectedKey, page, totalPages, total, onPage, dense, footer, sort, onSort, rowClassName, rowProps,
}: {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string | number;
  loading?: boolean;
  error?: string | null;
  empty?: ReactNode;
  onRowClick?: (row: T) => void;
  selectedKey?: string | number | null;
  /** 0-based */
  page?: number;
  totalPages?: number;
  total?: number;
  onPage?: (p: number) => void;
  dense?: boolean;
  footer?: ReactNode;
  /** 정렬 상태 + 변경 콜백(둘 다 주면 sortKey 있는 헤더가 클릭 가능) */
  sort?: SortState;
  onSort?: (s: SortState) => void;
  /** 줄마다 덧붙일 색(예: 확인이 필요한 줄 강조) */
  rowClassName?: (row: T) => string | undefined;
  /** 줄(tr)에 덧붙일 속성 — 끌어 놓기 순서(useDragSort().rowProps) 등. className 은 합쳐진다 */
  rowProps?: (row: T) => HTMLAttributes<HTMLTableRowElement>;
}) {
  const hide = (c: Column<T>) => (c.hideBelow === "md" ? "hidden md:table-cell" : c.hideBelow === "lg" ? "hidden lg:table-cell" : "");
  const alignCls = (c: Column<T>) => (c.align === "right" ? "text-right" : c.align === "center" ? "text-center" : "text-left");
  // 고정 열은 뒤로 지나가는 칸이 비치지 않게 불투명 배경을 깔고, 마지막 고정 열 오른쪽에 경계선을 그린다
  const lastSticky = columns.reduce((acc, c, i) => (c.sticky != null ? i : acc), -1);
  const stickyCls = (c: Column<T>, i: number) =>
    c.sticky == null ? "" : cn("sticky", i === lastSticky && "shadow-[inset_-1px_0_0_var(--border)]");
  const stickyStyle = (c: Column<T>) => (c.sticky != null ? { left: c.sticky } : undefined);
  return (
    <div className="overflow-hidden rounded-xl border bg-card">
      <div className="overflow-x-auto">
        <table className="w-full text-[13px]">
          <thead className="bg-muted/50 text-[12px] text-muted-foreground">
            <tr>
              {columns.map((c, i) => {
                const canSort = !!c.sortKey && !!onSort;
                const on = canSort && sort?.key === c.sortKey;
                return (
                  <th
                    key={c.key}
                    style={{ ...(c.width != null ? { width: c.width, minWidth: c.width, maxWidth: c.width } : {}), ...stickyStyle(c) }}
                    className={cn("whitespace-nowrap px-3 py-2.5 font-semibold", alignCls(c), hide(c), c.className, stickyCls(c, i),
                      c.sticky != null && "z-[2] bg-[color-mix(in_srgb,var(--muted)_50%,var(--card))]")}
                  >
                    {canSort ? (
                      <button
                        type="button"
                        onClick={() => onSort!({ key: c.sortKey!, dir: on && sort!.dir === "desc" ? "asc" : "desc" })}
                        className={cn("inline-flex items-center gap-1 rounded hover:text-foreground", on && "text-foreground", c.align === "right" && "flex-row-reverse")}
                        title="클릭해서 정렬"
                      >
                        {c.header}
                        {on ? (sort!.dir === "desc" ? <ArrowDown className="h-3 w-3" /> : <ArrowUp className="h-3 w-3" />) : <ArrowUpDown className="h-3 w-3 opacity-40" />}
                      </button>
                    ) : c.header}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y">
            {loading && rows.length === 0 ? (
              <tr><td colSpan={columns.length} className="py-14 text-center text-muted-foreground"><Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin" />불러오는 중…</td></tr>
            ) : error ? (
              <tr><td colSpan={columns.length} className="py-10 text-center text-[13px] text-destructive">{error}</td></tr>
            ) : rows.length === 0 ? (
              <tr><td colSpan={columns.length} className="py-14 text-center text-muted-foreground"><Inbox className="mx-auto mb-2 h-6 w-6 opacity-50" />{empty ?? "데이터가 없습니다."}</td></tr>
            ) : (
              rows.map((r) => {
                const k = rowKey(r);
                const sel = selectedKey != null && selectedKey === k;
                const { className: extraCls, ...extra } = rowProps?.(r) ?? {};
                return (
                  <tr
                    key={k}
                    {...extra}
                    onClick={onRowClick ? () => onRowClick(r) : undefined}
                    className={cn("group transition-colors", rowClassName?.(r), onRowClick && "cursor-pointer hover:bg-accent/40", sel && "bg-accent/60", extraCls)}
                  >
                    {columns.map((c, i) => (
                      <td
                        key={c.key}
                        style={stickyStyle(c)}
                        className={cn("px-3 align-middle", dense ? "py-2" : "py-3", alignCls(c), hide(c), c.className, stickyCls(c, i),
                          c.sticky != null && (sel
                            ? "z-[1] bg-[color-mix(in_srgb,var(--accent)_60%,var(--card))]"
                            : cn("z-[1] bg-card", onRowClick && "group-hover:bg-[color-mix(in_srgb,var(--accent)_40%,var(--card))]")))}
                      >{c.cell(r)}</td>
                    ))}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
      {(footer || (totalPages != null && totalPages > 1)) && (
        <div className="flex items-center justify-between gap-3 border-t px-3 py-2 text-[12px] text-muted-foreground">
          <div>{footer ?? (total != null ? `총 ${total.toLocaleString()}건` : "")}</div>
          {totalPages != null && totalPages > 1 && page != null && onPage && (
            <Pagination page={page} totalPages={totalPages} onPage={onPage} />
          )}
        </div>
      )}
    </div>
  );
}

export function Pagination({ page, totalPages, onPage }: { page: number; totalPages: number; onPage: (p: number) => void }) {
  const win = 5;
  const start = Math.max(0, Math.min(page - Math.floor(win / 2), totalPages - win));
  const pages = Array.from({ length: Math.min(win, totalPages) }, (_, i) => start + i);
  const btn = "inline-flex h-7 min-w-7 items-center justify-center rounded-md px-1.5 text-[12px] disabled:opacity-30 hover:bg-muted";
  return (
    <div className="flex items-center gap-0.5">
      <button type="button" className={btn} disabled={page <= 0} onClick={() => onPage(0)}><ChevronsLeft className="h-3.5 w-3.5" /></button>
      <button type="button" className={btn} disabled={page <= 0} onClick={() => onPage(page - 1)}><ChevronLeft className="h-3.5 w-3.5" /></button>
      {pages.map((p) => (
        <button key={p} type="button" onClick={() => onPage(p)} className={cn(btn, "tnum", p === page && "bg-primary text-primary-foreground hover:bg-primary")}>{p + 1}</button>
      ))}
      <button type="button" className={btn} disabled={page >= totalPages - 1} onClick={() => onPage(page + 1)}><ChevronRight className="h-3.5 w-3.5" /></button>
      <button type="button" className={btn} disabled={page >= totalPages - 1} onClick={() => onPage(totalPages - 1)}><ChevronsRight className="h-3.5 w-3.5" /></button>
    </div>
  );
}

/* ───────── 우측 상세 서랍 ───────── */
export function DetailDrawer({ open, onClose, title, description, children, footer, width = 560 }: { open: boolean; onClose: () => void; title: ReactNode; description?: ReactNode; children: ReactNode; footer?: ReactNode; width?: number }) {
  return (
    <Sheet open={open} onOpenChange={(o: boolean) => !o && onClose()}>
      <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-none" style={{ maxWidth: width }}>
        <SheetHeader className="border-b px-5 py-4 text-left">
          <SheetTitle className="text-base">{title}</SheetTitle>
          {description ? <SheetDescription>{description}</SheetDescription> : <SheetDescription className="sr-only">상세</SheetDescription>}
        </SheetHeader>
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="flex items-center justify-end gap-2 border-t bg-card px-5 py-3">{footer}</div>}
      </SheetContent>
    </Sheet>
  );
}

/** 서랍 안 라벨-값 행 */
export function Field({ label, children, className }: { label: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={cn("grid grid-cols-[96px_1fr] items-start gap-3 py-2 text-[13px]", className)}>
      <div className="text-muted-foreground">{label}</div>
      <div className="min-w-0 break-words">{children ?? "-"}</div>
    </div>
  );
}
export function Section({ title, children, right }: { title: ReactNode; children: ReactNode; right?: ReactNode }) {
  return (
    <section className="mb-5">
      <div className="mb-2 flex items-center justify-between">
        <h3 className="text-[12px] font-semibold uppercase tracking-wide text-muted-foreground">{title}</h3>
        {right}
      </div>
      <div className="rounded-lg border bg-card px-4 py-1">{children}</div>
    </section>
  );
}

/* ───────── 확인 다이얼로그 ───────── */
export function ConfirmDialog({ open, onClose, title, description, confirmText = "확인", danger, busy, confirmDisabled, onConfirm, children }: { open: boolean; onClose: () => void; title: ReactNode; description?: ReactNode; confirmText?: string; danger?: boolean; busy?: boolean; /** 입력이 덜 됐을 때 확인 버튼만 막기 */ confirmDisabled?: boolean; onConfirm: () => void | Promise<void>; children?: ReactNode }) {
  return (
    <Dialog open={open} onOpenChange={(o: boolean) => !o && !busy && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        {children}
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={busy}>취소</Button>
          <Button onClick={() => onConfirm()} disabled={busy || confirmDisabled} className={cn(danger && "bg-destructive text-destructive-foreground hover:bg-destructive/90")}>
            {busy ? "처리 중…" : confirmText}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ───────── 준비 중 화면 ───────── */
export function ComingSoon({ title, desc }: { title: string; desc?: string }) {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center rounded-xl border border-dashed bg-card text-center">
      <Inbox className="mb-3 h-8 w-8 text-muted-foreground/60" />
      <div className="text-base font-semibold">{title}</div>
      <div className="mt-1 text-[13px] text-muted-foreground">{desc ?? "준비 중인 화면이에요."}</div>
    </div>
  );
}

/** 간단 토글 상태 훅(서랍/다이얼로그) */
export function useToggle(initial = false) {
  const [on, setOn] = useState(initial);
  return { on, open: () => setOn(true), close: () => setOn(false), set: setOn };
}

/* ───────── 아래는 운명대로 관리자에서 더한 것 ───────── */

/** 입력이 멈춘 뒤 값 */
export function useDebounced<T>(v: T, ms = 300) {
  const [d, setD] = useState(v);
  useEffect(() => { const t = setTimeout(() => setD(v), ms); return () => clearTimeout(t); }, [v, ms]);
  return d;
}

export const selectCls = "h-9 rounded-md border bg-card px-2.5 text-[13px] text-foreground";

/** 서랍 안 탭 */
export function DrawerTabs<T extends string>({ value, onChange, tabs }: { value: T; onChange: (t: T) => void; tabs: { key: T; label: string; count?: number | null }[] }) {
  return (
    <div className="-mx-1 mb-4 flex gap-1 overflow-x-auto border-b px-1">
      {tabs.map((t) => {
        const on = t.key === value;
        return (
          <button key={t.key} type="button" onClick={() => onChange(t.key)}
            className={cn("relative shrink-0 whitespace-nowrap px-2.5 pb-2 pt-1 text-[13px] font-medium transition-colors", on ? "text-foreground" : "text-muted-foreground hover:text-foreground")}>
            {t.label}
            {t.count != null && t.count > 0 && <span className="ml-1 text-[11px] tnum text-muted-foreground">{t.count}</span>}
            {on && <span className="absolute inset-x-1 -bottom-px h-0.5 rounded-full bg-primary" />}
          </button>
        );
      })}
    </div>
  );
}

/** 불러오기 실패 안내 */
export function ErrorBox({ error, onRetry }: { error?: string | null; onRetry?: () => void }) {
  if (!error) return null;
  return (
    <div className="mb-4 flex items-start gap-2.5 rounded-lg border border-destructive/30 bg-destructive/[0.06] px-4 py-3 text-[13px] text-destructive">
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="min-w-0 flex-1">불러오지 못했어요. {error}</div>
      {onRetry && <button type="button" onClick={onRetry} className="shrink-0 rounded-md border border-destructive/30 px-2 py-0.5 text-[12px] hover:bg-destructive/10">다시 시도</button>}
    </div>
  );
}

/** 흰 칸(제목 + 내용) */
export function Panel({ title, sub, right, children, className }: { title?: ReactNode; sub?: ReactNode; right?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-xl border bg-card p-4", className)}>
      {(title || right) && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-[14px] font-bold">{title}{sub && <span className="ml-2 text-[12px] font-normal text-muted-foreground">{sub}</span>}</h3>
          {right}
        </div>
      )}
      {children}
    </section>
  );
}

/** 빈 칸 안내 */
export function EmptyBox({ children, loading }: { children?: ReactNode; loading?: boolean }) {
  return (
    <div className="py-10 text-center text-[13px] text-muted-foreground">
      {loading ? <><Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin" />불러오는 중…</> : <><Inbox className="mx-auto mb-2 h-6 w-6 opacity-50" />{children ?? "아직 데이터가 없어요."}</>}
    </div>
  );
}

/** 복사 단추 */
export function CopyButton({ text, label = "복사", className }: { text: string; label?: string; className?: string }) {
  const [done, setDone] = useState(false);
  const copy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    setDone(true);
    toast.success("주소를 복사했어요");
    setTimeout(() => setDone(false), 1500);
  };
  return (
    <button type="button" onClick={copy} title={text}
      className={cn("inline-flex h-7 shrink-0 items-center gap-1 rounded-md border bg-card px-2 text-[12px] font-medium text-foreground hover:bg-accent", className)}>
      {done ? <Check className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5" />}{label}
    </button>
  );
}

/** 앞 값 대비 증감 */
export function Delta({ now, prev, suffix }: { now: number; prev: number; suffix?: string }) {
  if (prev === 0 && now === 0) return null;
  if (prev === 0) return <span className="inline-flex items-center gap-0.5 text-success"><TrendingUp className="h-3 w-3" />새로 생김</span>;
  const d = now - prev;
  if (d === 0) return <span className="inline-flex items-center gap-0.5"><Minus className="h-3 w-3" />같음</span>;
  const p = Math.round((d / prev) * 100);
  return d > 0
    ? <span className="inline-flex items-center gap-0.5 text-success"><TrendingUp className="h-3 w-3" />+{p}%{suffix}</span>
    : <span className="inline-flex items-center gap-0.5 text-destructive"><TrendingDown className="h-3 w-3" />{p}%{suffix}</span>;
}

/** 작은 라벨 글자 줄(서랍 위쪽 요약) */
export function MiniStats({ items }: { items: { label: string; value: ReactNode; sub?: ReactNode }[] }) {
  return (
    <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
      {items.map((it) => (
        <div key={it.label} className="rounded-lg border bg-card px-3 py-2">
          <div className="text-[11.5px] text-muted-foreground">{it.label}</div>
          <div className="text-[16px] font-bold tnum leading-tight">{it.value}</div>
          {it.sub && <div className="text-[11px] text-muted-foreground tnum">{it.sub}</div>}
        </div>
      ))}
    </div>
  );
}

/* ───────── 상품 이름 칸 ───────── */
/** slug 를 한글 이름으로(굵게) + 아래 작게 코드. small 이면 코드를 숨긴다. 여러 개면 쉼표로 */
export function ProductName({ slug, slugs, code = false, className }: { slug?: string | null; slugs?: (string | null | undefined)[] | null; code?: boolean; className?: string }) {
  useProductNames();
  const list = (slugs ?? [slug]).filter((s): s is string => !!s);
  if (!list.length) return <span className="text-muted-foreground">-</span>;
  if (list.length > 1) return <span className={cn("line-clamp-2", className)} title={list.join(", ")}>{list.map(productName).join(", ")}</span>;
  return (
    <span className={cn("inline-flex min-w-0 flex-col leading-tight", className)}>
      <span className="font-medium text-foreground">{productName(list[0])}</span>
      {code && productName(list[0]) !== list[0] && <span className="font-mono text-[11px] text-muted-foreground">{list[0]}</span>}
    </span>
  );
}
