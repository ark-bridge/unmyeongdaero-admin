import { useState, useEffect, useRef, type ReactElement } from "react";
import { Toaster } from "./components/ui/sonner";
import { ThemeProvider } from "./contexts/ThemeContext";
import { isAuthed, popBlocked } from "./lib/nav";
import DrawerHost from "./components/admin/drawer-host";

import AdminLogin from "./app/login/page";
import DashboardPage from "./app/dashboard/page";
import FunnelPage from "./app/funnel/page";
import RoomStepsPage from "./app/room-steps/page";
import SourcesPage from "./app/sources/page";
import JourneyPage from "./app/journey/page";
import SignupsPage from "./app/signups/page";
import InsightsPage from "./app/insights/page";
import LinksPage from "./app/links/page";
import SharesPage from "./app/shares/page";
import MagazinePage from "./app/magazine/page";
import UsersPage from "./app/users/page";
import OrdersPage from "./app/orders/page";
import ReadingsPage from "./app/readings/page";
import InquiriesPage from "./app/inquiries/page";
import M2netEventsPage from "./app/m2net/events/page";
import M2netStatusPage from "./app/m2net/status/page";
import ProductsPage from "./app/products/page";
import CouponsPage from "./app/coupons/page";
import ReviewsPage from "./app/reviews/page";
import PromoPage from "./app/promo/page";
import FreeRoomsPage from "./app/free-rooms/page";
import ConfigPage from "./app/config/page";
import AdminsPage from "./app/admins/page";
import AuditPage from "./app/audit/page";

/** 화면 - 경로: 컴포넌트 (라우터 없음, window.history) */
const PAGES: Record<string, () => ReactElement> = {
  "/app/dashboard": DashboardPage,
  "/app/funnel": FunnelPage,
  "/app/room-steps": RoomStepsPage,
  "/app/sources": SourcesPage,
  "/app/journey": JourneyPage,
  "/app/signups": SignupsPage,
  "/app/insights": InsightsPage,
  "/app/links": LinksPage,
  "/app/shares": SharesPage,
  "/app/magazine": MagazinePage,
  "/app/users": UsersPage,
  "/app/orders": OrdersPage,
  "/app/readings": ReadingsPage,
  "/app/inquiries": InquiriesPage,
  "/app/m2net/events": M2netEventsPage,
  "/app/m2net/status": M2netStatusPage,
  "/app/products": ProductsPage,
  "/app/coupons": CouponsPage,
  "/app/reviews": ReviewsPage,
  "/app/promo": PromoPage,
  "/app/free-rooms": FreeRoomsPage,
  "/app/config": ConfigPage,
  "/app/admins": AdminsPage,
  "/app/audit": AuditPage,
};

export default function App() {
  const [path, setPath] = useState<string>(window.location.pathname);
  const lastUrl = useRef(window.location.pathname + window.location.search);

  useEffect(() => {
    const p = window.location.pathname;
    const authed = isAuthed();
    if (!authed && p !== "/app/login") {
      window.history.replaceState({}, "", "/app/login");
      setPath("/app/login");
      return;
    }
    if (p === "/" || p === "/app" || p === "/app/") {
      const next = authed ? "/app/dashboard" : "/app/login";
      window.history.replaceState({}, "", next);
      setPath(next);
    }
  }, []);

  useEffect(() => {
    const onChange = () => {
      const p = window.location.pathname;
      if (!isAuthed() && p !== "/app/login") {
        window.history.replaceState({}, "", "/app/login");
        setPath("/app/login");
        return;
      }
      if (popBlocked(p + window.location.search)) {
        window.history.pushState({}, "", lastUrl.current);
        return;
      }
      lastUrl.current = p + window.location.search;
      setPath(p);
    };
    window.addEventListener("popstate", onChange);
    return () => window.removeEventListener("popstate", onChange);
  }, []);

  const render = () => {
    if (path === "/app/login" || path === "/") return <AdminLogin />;
    const Page = PAGES[path] ?? DashboardPage;
    return <Page key={path} />;
  };

  return (
    <ThemeProvider>
      <div className="size-full">
        {render()}
        {path !== "/app/login" && <DrawerHost />}
        <Toaster position="top-center" />
      </div>
    </ThemeProvider>
  );
}
