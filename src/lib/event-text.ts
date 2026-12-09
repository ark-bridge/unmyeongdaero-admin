import { knownProduct, productName, roomName, stepName, attrValue, referrerName, sourceName } from "@/lib/labels";

/**
 * 추적 기록 한 줄을 사람 말로(12/09 사용자: "추적이 너무 후지다, 가독성 좋게").
 * "/manse/room door free_manse idx=1" 대신 "만세력 방: 문 앞".
 */

const PAGES: Record<string, string> = {
  "/": "첫 화면", "/gift": "무료 방 목록", "/my": "내 정보", "/box": "보관함", "/my/box": "보관함", "/login": "로그인 화면", "/signup": "가입 화면",
  "/products": "상품 목록", "/terms": "약관", "/privacy": "개인정보 처리방침", "/refund": "환불 정책", "/pay/return": "결제 돌아옴", "/coupons": "쿠폰함",
  "/inquiry": "1:1 문의", "/my/inquiry": "1:1 문의", "/my/saju": "내 사주 정보", "/notice": "공지",
  "/lotto/room": "이번주 로또 방", "/manse/room": "만세력 방", "/tarot/room": "무료 타로 방", "/today/room": "오늘의 운세 방", "/food/room": "뭐 먹지 돌림판",
};
const FREE: Record<string, string> = { lotto: "이번주 로또", manse: "만세력", tarot: "무료 타로", today: "오늘의 운세", fortune: "오늘의 운세", food: "뭐 먹지 돌림판" };

/** 사이트 주소 → 화면 이름(괄호 주소 없이) */
export function pageName(p?: string | null): string {
  if (!p) return "-";
  const path = p.split("?")[0];
  if (PAGES[path]) return PAGES[path];
  if (path.startsWith("/s/")) return "공유받은 결과";
  if (path.startsWith("/go/")) return "뿌린 링크";
  const m = /^\/([^/]+)(?:\/([^/]+))?/.exec(path);
  if (m) {
    const [, a, b] = m;
    const name = knownProduct(a) ? productName(a) : FREE[a] ?? null;
    if (name) {
      if (!b) return `${name} 상세`;
      if (b === "room") return `${name} 방`;
      if (b === "checkout") return `${name} 결제 화면`;
      if (b === "result" || b === "r") return `${name} 결과`;
      return `${name} ${b}`;
    }
  }
  return path;
}

/** 방 이름(oneline, free_lotto) → 한글 */
export function roomLabel(room?: string | null) {
  if (!room) return "-";
  const r = room.replace(/^free_/, "");
  if (room.startsWith("free_") && FREE[r]) return FREE[r];
  return roomName(room);
}

const slugName = (s?: unknown) => (s ? (knownProduct(String(s)) ? productName(String(s)) : FREE[String(s)] ?? String(s)) : "");
const sec = (ms?: unknown) => {
  const n = Math.round(Number(ms ?? 0) / 1000);
  if (!n) return "";
  return n >= 60 ? `${Math.floor(n / 60)}분 ${n % 60}초` : `${n}초`;
};
const PLACE: Record<string, string> = { home: "첫 화면", list: "상품 목록", detail: "상품 상세", gift: "무료 방 목록", box: "보관함", room: "방", result: "결과" };
const SECTION: Record<string, string> = { hero: "맨 위 큰 배너", pick: "추천 칸", free_explore: "무료 방 칸", rank: "인기 순위", grid: "상품 칸", banner: "배너", list: "목록", new: "새로 나온 것" };
const PROVIDER: Record<string, string> = { kakao: "카카오", naver: "네이버", google: "구글", apple: "애플" };
const LOGIN_AT: Record<string, string> = { room: "방 안", my: "내 정보", free_result: "무료 결과", checkout: "결제 화면", box: "보관함" };
const CTA: Record<string, string> = {
  home_fan: "첫 화면 부채", room_return_restart: "처음부터 다시", oneline_end_pay: "한마디 끝에서 결제", oneline_room_paid_open: "결제한 결과 열기",
};

export type Tone = "money" | "step" | "login" | "leave" | "plain" | "bad";
export interface EventText { text: string; sub?: string; tone: Tone }

type P = Record<string, unknown>;

/** 기록 한 줄 → 문장 */
export function eventText(name: string, screen?: string | null, target?: string | null, props?: unknown): EventText {
  const p: P = props && typeof props === "object" ? (props as P) : {};
  const step = p.step != null ? String(p.step) : "";
  switch (name) {
    case "page_view":
    case "pageview":
      return { text: `${pageName(screen)} 봄`, tone: "plain" };
    case "room_step":
      return { text: `${roomLabel(String(p.room ?? target ?? ""))} 방: ${stepName(step)}`, tone: "step" };
    case "room_exit": {
      const how = p.how === "back" ? "뒤로 가서" : p.how === "close" ? "창을 닫아서" : "";
      return { text: `${roomLabel(String(p.room ?? target ?? ""))} 방에서 나감`, sub: [`${stepName(step)}에서`, how, sec(p.dwell_ms) && `${sec(p.dwell_ms)} 머묾`].filter(Boolean).join(", "), tone: "leave" };
    }
    case "room_done":
      return { text: `${roomLabel(String(p.room ?? target ?? ""))} 방 ${p.part === "paid" ? "결제한 부분" : "무료 부분"} 끝까지 봄`, tone: "step" };
    case "room_return":
      return { text: `${roomLabel(String(p.room ?? target ?? ""))} 방에 다시 옴`, sub: p.choice === "restart" ? "처음부터 다시 고름" : p.choice ? `고른 것: ${String(p.choice)}` : undefined, tone: "step" };
    case "funnel_view":
      return { text: `${slugName(p.slug ?? target)} ${p.page === "input" ? "정보 입력" : p.page === "checkout" ? "결제 화면" : "상세"} 봄`, tone: "plain" };
    case "funnel_leave":
      return { text: `${slugName(p.slug ?? target)} ${p.page === "detail" ? "상세" : String(p.page ?? "")}에서 나감`, sub: [p.scroll_pct != null && `스크롤 ${p.scroll_pct}%`, sec(p.dwell_ms) && `${sec(p.dwell_ms)} 머묾`].filter(Boolean).join(", "), tone: "leave" };
    case "place_open":
      return { text: `${slugName(target)} 눌러서 열어 봄`, sub: [PLACE[String(p.from)] ?? p.from, SECTION[String(p.section)] ?? p.section, p.pos != null && `${Number(p.pos) + 1}번째`].filter(Boolean).join(", "), tone: "step" };
    case "cta_click": {
      const t = String(target ?? "");
      const free = /^more_free_(.+)$/.exec(t);
      const label = free ? `${FREE[free[1]] ?? free[1]} 더 해 보기` : CTA[t] ?? t;
      return { text: `'${label}' 단추 누름`, sub: p.slug ? slugName(p.slug) : undefined, tone: "step" };
    }
    case "free_play":
      return { text: `${FREE[String(p.play)] ?? p.play} 놀이 함`, tone: "step" };
    case "login_prompt":
      return { text: "로그인하라는 창이 뜸", sub: LOGIN_AT[String(p.placement)] ?? (p.placement ? String(p.placement) : undefined), tone: "login" };
    case "login_click":
      return { text: `${PROVIDER[String(target)] ?? target ?? ""} 로그인 단추 누름`, sub: LOGIN_AT[String(p.placement)], tone: "login" };
    case "login_success":
      return { text: p.newUser ? "처음 로그인(새 회원)" : "로그인 함", sub: PROVIDER[String(p.provider ?? p.method)] ?? undefined, tone: "login" };
    case "login_fail":
      return { text: "로그인 실패", sub: p.error === "expired" ? "로그인이 풀림" : p.error ? String(p.error) : undefined, tone: "bad" };
    case "signup_step":
      return { text: `가입 화면: ${step === "view" ? "봄" : step}`, tone: "login" };
    case "signup_complete":
      return { text: "가입 끝", sub: p.coupons ? `쿠폰 ${p.coupons}장 받음` : undefined, tone: "login" };
    case "consent_view":
      return { text: "약관 동의 화면 봄", tone: "login" };
    case "consent_submit":
      return { text: "약관 동의함", sub: `광고 받기 ${p.marketing ? "예" : "아니오"}`, tone: "login" };
    case "checkout_open":
      return { text: `${slugName(p.slug)} 결제 화면 열림`, sub: p.from === "room" ? "방에서 넘어옴" : undefined, tone: "money" };
    case "pay_click":
      return { text: `결제 단추 누름${p.amount != null ? ` ${Number(p.amount).toLocaleString("ko-KR")}원` : ""}`, sub: [slugName(p.slug), p.coupon ? "쿠폰 씀" : ""].filter(Boolean).join(", ") || undefined, tone: "money" };
    case "order_created":
      return { text: `주문 만듦${p.payAmount != null ? ` ${Number(p.payAmount).toLocaleString("ko-KR")}원` : ""}`, sub: p.orderNo ? String(p.orderNo) : undefined, tone: "money" };
    case "pay_success":
    case "order_paid":
      return { text: `결제 완료${p.payAmount ?? p.amount ? ` ${Number(p.payAmount ?? p.amount).toLocaleString("ko-KR")}원` : ""}`, sub: p.orderNo ? String(p.orderNo) : undefined, tone: "money" };
    case "pay_fail":
      return { text: "결제 실패 또는 취소", sub: [p.r === "fail" ? "결제창에서 실패, 취소" : p.r ? String(p.r) : "", p.orderNo ? String(p.orderNo) : ""].filter(Boolean).join(", "), tone: "bad" };
    case "reading_ready":
      return { text: `${slugName(p.slug)} 결과지 다 됨`, tone: "money" };
    case "share_open":
      return { text: "공유 링크 열어 봄", tone: "step" };
    default:
      return { text: name, sub: screen ? pageName(screen) : undefined, tone: "plain" };
  }
}

/** 첫 유입 한 줄: "카카오톡, 캠페인 겨울, 링크 abc" / 없으면 이전 사이트 / 없으면 "바로 들어옴" */
export function attrLine(a?: { source?: string | null; medium?: string | null; campaign?: string | null; content?: string | null; ref?: string | null; referrer?: string | null; landing?: string | null } | null) {
  if (!a) return { from: "기록 없음", landing: null as string | null };
  const parts: string[] = [];
  if (a.source) parts.push(sourceName(a.source));
  if (a.medium) parts.push(attrValue("medium", a.medium));
  if (a.campaign) parts.push(`캠페인 ${attrValue("campaign", a.campaign)}`);
  if (a.ref) parts.push(`링크 ${a.ref}`);
  if (!parts.length && a.referrer) parts.push(`${referrerName(a.referrer)}에서`);
  return { from: parts.length ? parts.join(", ") : "바로 들어옴(주소, 즐겨찾기)", landing: a.landing ? pageName(a.landing) : null };
}

/** 초 → "1시간 10분" */
export function spanText(s?: number | null) {
  const n = Math.max(0, Math.round(Number(s ?? 0)));
  if (n < 60) return n ? `${n}초` : "잠깐";
  const h = Math.floor(n / 3600), m = Math.floor((n % 3600) / 60);
  return h ? `${h}시간 ${m}분` : `${m}분`;
}
