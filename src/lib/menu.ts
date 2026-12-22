import {
  LayoutDashboard, Filter, DoorOpen, Waypoints, Route, Link2, Share2, Users, CreditCard, ScrollText,
  Package, Ticket, Star, Gift, Megaphone, Settings2, ShieldCheck, History, Activity, MessageSquare, BellRing, PlugZap, UserPlus, Newspaper,
} from "lucide-react";

/** 사이드바 항목 키 - 화면이 activeTab 으로 넘긴다 */
export type AdminTab =
  | "dashboard"
  | "funnel" | "room-steps" | "sources" | "journey" | "signups" | "insights"
  | "links" | "shares" | "magazine"
  | "users" | "orders" | "readings" | "inquiries"
  | "m2net-events" | "m2net-status"
  | "products" | "coupons" | "reviews" | "promo" | "free-rooms"
  | "config" | "admins" | "audit";

export interface NavLeaf {
  key: AdminTab;
  label: string;
  path: string;
  icon: typeof Users;
  /** 가장 많이 보는 화면(작은 점) */
  star?: boolean;
  /** 화면 설명(문서 절 번호와 맞춤) */
  desc?: string;
}
export interface NavGroup {
  key: string;
  label: string;
  items: NavLeaf[];
}

/** 운명대로 관리자 메뉴. 절 번호는 saju-backend/docs/admin-api.md 와 같다. */
export const GROUPS: NavGroup[] = [
  { key: "home", label: "홈", items: [
    { key: "dashboard", label: "대시보드", path: "/app/dashboard", icon: LayoutDashboard, desc: "2절: 오늘 숫자, 날짜별 흐름, 많이 팔린 상품, 유입 경로, 전체 퍼널" },
  ] },
  { key: "track", label: "추적", items: [
    { key: "journey", label: "방문자와 여정", path: "/app/journey", icon: Route, star: true, desc: "온 사람마다: 어디서 와서 무엇을 보고 어디서 나갔나, 가입, 결제" },
    { key: "signups", label: "가입 경로", path: "/app/signups", icon: UserPlus, star: true, desc: "가입한 사람마다: 어디서 와서 어느 방 어느 단계에서 가입했고 가입 뒤 무엇을 했나" },
    { key: "funnel", label: "단계 퍼널", path: "/app/funnel", icon: Filter, star: true, desc: "3-1절: 방문부터 결제, 결과 열람까지 구분별로" },
    { key: "room-steps", label: "방 안 단계", path: "/app/room-steps", icon: DoorOpen, desc: "3-2절: 방 안에서 어느 단계에서 나가는지" },
    { key: "sources", label: "유입 경로", path: "/app/sources", icon: Waypoints, desc: "3-3절: 어디서 와서 얼마나 결제하는지" },
    { key: "insights", label: "행동 지표", path: "/app/insights", icon: Activity, desc: "3-5절: 방 값 창에서 결제 누름, 후기 작성률, 검색어, 결제 실패, 대기 이탈" },
  ] },
  { key: "link", label: "링크", items: [
    { key: "links", label: "뿌리는 링크", path: "/app/links", icon: Link2, star: true, desc: "4절: 링크 만들기, 링크별 클릭부터 결제까지" },
    { key: "shares", label: "공유 링크 성과", path: "/app/shares", icon: Share2, desc: "5절: 공유한 링크와 공유한 사람 순위" },
  ] },
  { key: "content", label: "콘텐츠", items: [
    { key: "magazine", label: "사주 매거진", path: "/app/magazine", icon: Newspaper, desc: "사이트 /magazine SEO 글: 쓰기, 고치기, 발행, 예약, 숨기기" },
  ] },
  { key: "member", label: "회원과 결제", items: [
    { key: "users", label: "회원", path: "/app/users", icon: Users, desc: "6절" },
    { key: "orders", label: "결제", path: "/app/orders", icon: CreditCard, desc: "7절" },
    { key: "readings", label: "풀이 결과지", path: "/app/readings", icon: ScrollText, desc: "8절" },
    { key: "inquiries", label: "1:1 문의", path: "/app/inquiries", icon: MessageSquare, star: true, desc: "9-1절: 회원 문의에 답하기, 닫기" },
  ] },
  { key: "m2net", label: "엠투넷", items: [
    { key: "m2net-events", label: "결제 알림", path: "/app/m2net/events", icon: BellRing, desc: "엠투넷 결제 알림 원문, 실패한 알림 다시 처리 (m2net-pay-contract.md)" },
    { key: "m2net-status", label: "연결 상태", path: "/app/m2net/status", icon: PlugZap, desc: "엠투넷 켜짐/꺼짐, 키 있음/없음, 주소 (m2net-pay-contract.md)" },
  ] },
  { key: "goods", label: "상품과 운영", items: [
    { key: "products", label: "상품", path: "/app/products", icon: Package, desc: "9절" },
    { key: "coupons", label: "쿠폰", path: "/app/coupons", icon: Ticket, desc: "9절" },
    { key: "reviews", label: "후기", path: "/app/reviews", icon: Star, desc: "9절" },
    { key: "promo", label: "화면 숫자, 후기", path: "/app/promo", icon: Megaphone, star: true, desc: "손님 화면의 오늘 본 사람, 별점, 후기 수, 배지, 순위, 정가, 누적 숫자, 견본 후기, 부적 띠" },
    { key: "free-rooms", label: "무료 방 통계", path: "/app/free-rooms", icon: Gift, desc: "9절" },
  ] },
  { key: "settings", label: "설정", items: [
    { key: "config", label: "운영 설정", path: "/app/config", icon: Settings2, desc: "10절" },
    { key: "admins", label: "관리자 계정", path: "/app/admins", icon: ShieldCheck, desc: "10절" },
    { key: "audit", label: "관리자 활동 기록", path: "/app/audit", icon: History, desc: "10절" },
  ] },
];

export const ALL_ITEMS = GROUPS.flatMap((g) => g.items);
