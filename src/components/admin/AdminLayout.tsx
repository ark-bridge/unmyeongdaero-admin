import { ReactNode, useEffect, useState } from "react";
import { KeyRound, LogOut, Menu, X, PanelLeftClose, PanelLeftOpen, ChevronRight } from "lucide-react";
import { navigate, logout } from "@/lib/nav";
import { GROUPS, type AdminTab, type NavLeaf } from "@/lib/menu";
import { cn } from "@/components/ui/utils";
import MyPasswordDialog from "@/components/admin/MyPasswordDialog";
import { useProductNames } from "@/lib/labels";
import { adminFetch, type AdminPage } from "@/utils/api";

export type { AdminTab };

const COLLAPSED_KEY = "admin-sidebar-collapsed";

interface Props {
  children: ReactNode;
  activeTab: AdminTab;
  /** 상단 바 제목(없으면 메뉴 라벨) */
  title?: string;
  /** 상단 바 오른쪽 액션 */
  actions?: ReactNode;
  /** 콘텐츠 영역 패딩 제거(풀블리드 화면) */
  flush?: boolean;
}

/**
 * 메뉴 옆 점: 새로 볼 것이 있을 때만. 답을 기다리는 1:1 문의, 처리에 실패한 엠투넷 결제 알림.
 * 1분마다 다시 본다(창이 안 보일 때는 쉰다). 못 받아 와도 점만 안 뜬다.
 */
function useMenuNews(): Partial<Record<AdminTab, number>> {
  const [news, setNews] = useState<Partial<Record<AdminTab, number>>>({});
  useEffect(() => {
    let alive = true;
    const load = async () => {
      if (typeof document !== "undefined" && document.hidden) return;
      const [inq, m2] = await Promise.all([
        adminFetch<{ waiting?: number }>("/inquiries/summary").catch(() => null),
        adminFetch<AdminPage<unknown>>("/m2net/events?status=ERROR&size=1").catch(() => null),
      ]);
      if (!alive) return;
      setNews({ inquiries: Number(inq?.waiting) || 0, "m2net-events": Number(m2?.total) || 0 });
    };
    load();
    const t = setInterval(load, 60_000);
    return () => { alive = false; clearInterval(t); };
  }, []);
  return news;
}

/** 사이드바 + 상단 바. 본보기 관리자 레이아웃 그대로. */
export default function AdminLayout({ children, activeTab, title, actions, flush }: Props) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [pwOpen, setPwOpen] = useState(false);
  useProductNames(); // 상품 이름표를 먼저 받아 두고, 오면 화면을 다시 그린다
  const news = useMenuNews();
  useEffect(() => {
    try { setCollapsed(localStorage.getItem(COLLAPSED_KEY) === "1"); } catch { /* 기본 펼침 */ }
  }, []);
  const toggleCollapsed = () => {
    setCollapsed((v) => { try { localStorage.setItem(COLLAPSED_KEY, v ? "0" : "1"); } catch { /* 기억 못 해도 됨 */ } return !v; });
  };

  const active = GROUPS.flatMap((g) => g.items.map((i) => ({ ...i, group: g.label }))).find((i) => i.key === activeTab);
  const adminName = (typeof window !== "undefined" && localStorage.getItem("admin-name")) || "관리자";

  const go = (item: NavLeaf) => {
    setMobileOpen(false);
    navigate(item.path);
  };

  const sidebar = (
    <aside
      className={cn(
        "flex h-full flex-col bg-sidebar text-sidebar-foreground border-r border-sidebar-border transition-[width] duration-200",
        collapsed ? "w-[68px]" : "w-60",
      )}
    >
      <div className={cn("flex items-center gap-2.5 h-14 px-3 border-b border-sidebar-border", collapsed && "justify-center px-0")}>
        <img src="/logo-mark.png" alt="" className="h-9 w-9 shrink-0 rounded-lg border border-sidebar-border bg-white object-contain" />
        {!collapsed && (
          <div className="min-w-0 leading-tight">
            <div className="text-[13px] font-bold text-foreground">운명대로 관리자</div>
            <div className="text-[11px] text-muted-foreground truncate">유입부터 결제까지</div>
          </div>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto px-2 py-3">
        {GROUPS.map((g) => (
          <div key={g.key} className="mb-3">
            {!collapsed && <div className="px-2.5 mb-1 text-[11px] font-semibold tracking-wide text-muted-foreground/80">{g.label}</div>}
            <ul className="space-y-0.5">
              {g.items.map((it) => {
                const on = it.key === activeTab;
                const Icon = it.icon;
                const n = news[it.key] ?? 0;
                const tip = n > 0 ? `${it.label}: 새로 볼 것 ${n}건` : undefined;
                return (
                  <li key={it.key}>
                    <button
                      type="button"
                      onClick={() => go(it)}
                      title={tip ?? (collapsed ? it.label : undefined)}
                      className={cn(
                        "group relative flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] font-medium transition-colors",
                        on
                          ? "bg-sidebar-accent text-sidebar-accent-foreground"
                          : "text-sidebar-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground",
                        collapsed && "justify-center px-0",
                      )}
                    >
                      <Icon className={cn("h-4 w-4 shrink-0", on ? "text-gold" : "text-muted-foreground group-hover:text-sidebar-accent-foreground")} />
                      {!collapsed && <span className="truncate">{it.label}</span>}
                      {n > 0 && !collapsed && <span className="ml-auto h-2 w-2 rounded-full bg-red-500" />}
                      {n > 0 && collapsed && <span className="absolute right-3 top-1.5 h-2 w-2 rounded-full bg-red-500" />}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-sidebar-border p-2 space-y-0.5">
        <button type="button" onClick={toggleCollapsed} className={cn("flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] text-muted-foreground hover:bg-sidebar-accent/60", collapsed && "justify-center px-0")}>
          {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
          {!collapsed && <span>메뉴 접기</span>}
        </button>
        <button type="button" onClick={logout} className={cn("flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] text-muted-foreground hover:bg-sidebar-accent/60", collapsed && "justify-center px-0")}>
          <LogOut className="h-4 w-4" />
          {!collapsed && <span>로그아웃</span>}
        </button>
      </div>
    </aside>
  );

  return (
    <div className="flex h-screen w-full overflow-hidden bg-background">
      <div className="hidden md:flex h-full shrink-0">{sidebar}</div>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={() => setMobileOpen(false)} />
          <div className="absolute left-0 top-0 h-full">{sidebar}</div>
          <button type="button" onClick={() => setMobileOpen(false)} className="absolute right-3 top-3 rounded-md bg-card p-1.5 shadow" aria-label="닫기"><X className="h-4 w-4" /></button>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center gap-3 border-b bg-card/80 backdrop-blur px-4 md:px-6">
          <button type="button" onClick={() => setMobileOpen(true)} className="md:hidden rounded-md p-1.5 hover:bg-muted" aria-label="메뉴"><Menu className="h-5 w-5" /></button>
          <div className="flex min-w-0 items-center gap-1.5 text-[13px] text-muted-foreground">
            {active?.group && <><span>{active.group}</span><ChevronRight className="h-3.5 w-3.5" /></>}
            <span className="truncate font-semibold text-foreground">{title ?? active?.label ?? ""}</span>
          </div>
          <div className="ml-auto flex items-center gap-2">
            {actions}
            <button type="button" onClick={() => setPwOpen(true)} title="내 비밀번호 바꾸기" className="hidden sm:flex items-center gap-2 rounded-full border bg-card pl-1 pr-3 py-1 text-[12px] hover:bg-accent">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-primary-foreground">{adminName.slice(0, 1)}</span>
              <span className="text-foreground">{adminName}</span>
              <KeyRound className="h-3.5 w-3.5 text-muted-foreground" />
            </button>
          </div>
        </header>
        <main className={cn("flex-1 overflow-y-auto", flush ? "" : "p-4 md:p-6")}>{children}</main>
        <MyPasswordDialog open={pwOpen} onClose={() => setPwOpen(false)} />
      </div>
    </div>
  );
}
