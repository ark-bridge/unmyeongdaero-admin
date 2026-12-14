/**
 * 사람이 읽는 이름표 - 서버가 주는 코드(상품 slug, 방 안 단계, 유입 값)를 한글로 바꾼다.
 * 상품 이름은 GET /products 에서 한 번 받아 두고(앱 전체가 같이 씀), 모르는 코드는 코드를 그대로 보여 준다.
 */
import { useSyncExternalStore } from "react";
import { adminFetch } from "@/utils/api";

/* ---------------- 상품 이름 ---------------- */

/** 무료 방과 상품 표에 없는 코드 */
const EXTRA_NAMES: Record<string, string> = {
  free_fortune: "무료 오늘의 운세",
  free_tarot: "무료 타로",
  free_lotto: "무료 로또 뽑기",
  free_manse: "무료 만세력",
  free_food: "무료 음식 운세",
  fortune: "무료 오늘의 운세",
  tarot: "무료 타로",
  manse: "만세력 책 뒷장",
  food: "무료 음식 운세",
  "manse-book": "만세력 책 뒷장",
};

let names: Record<string, string> = { ...EXTRA_NAMES };
let version = 0;
let loading: Promise<void> | null = null;
const subs = new Set<() => void>();

/** 상품 이름 받아 두기 - 로그인 뒤 한 번. 실패하면 코드 그대로 보인다 */
export function loadProductNames(force = false) {
  if (loading && !force) return loading;
  loading = adminFetch<unknown>("/products")
    .then((d) => {
      const arr = (Array.isArray(d) ? d : (d as { items?: unknown[] })?.items ?? []) as { slug?: string; name?: string }[];
      const next: Record<string, string> = { ...EXTRA_NAMES };
      for (const p of arr) if (p?.slug && p.name) next[p.slug] = p.name;
      names = next;
      version++;
      subs.forEach((f) => f());
    })
    .catch(() => { loading = null; });
  return loading;
}

/** 이름이 들어오면 다시 그리기 */
export function useProductNames() {
  useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => version);
  if (!loading) void loadProductNames();
  return names;
}

/** slug → 한글 이름(모르면 slug) */
export const productName = (slug?: string | null) => {
  if (!slug) return "-";
  return names[slug] ?? names[slug.replace(/^free_/, "")] ?? slug;
};
/** 이름표가 있는 코드인지 */
export const knownProduct = (slug?: string | null) => !!slug && (slug in names || slug.replace(/^free_/, "") in names);

/* ---------------- 방 안 단계 ---------------- */

/** 방마다 단계 코드가 다르지만 뜻이 같은 것이 많아서 한 표로 묶는다 */
const STEP_NAMES: Record<string, string> = {
  // 들어오기
  door: "문 앞", curtain: "커튼 앞", frost: "서리 창 앞", key_turn: "열쇠 돌리기", landing: "첫 화면",
  return: "다시 찾아옴", seat: "자리에 앉음", enter: "들어감",
  hello: "주인 인사", greet: "주인 인사", greet1: "주인 인사 1", greet2: "주인 인사 2", greeting: "주인 인사",
  intro: "방 소개", intro2: "방 소개 2", teaser: "맛보기", profile_intro: "소개 듣기", questions_intro: "질문 안내",
  lift: "가리개 걷기", status: "지금 상황", reveal: "공개", plate: "이름표", fan: "부채", eve: "크리스마스 이브",
  // 정보 넣기
  info: "정보 넣기", ask: "묻기", name: "이름", gender: "성별", birth: "생일", birth_date: "생일", birth_time: "태어난 시",
  time: "태어난 시", confirm: "입력 확인", review: "입력 확인", input_done: "입력 끝", check: "입력 확인",
  pname: "상대 이름", pbirth: "상대 생일", partner_name: "상대 이름", partner_gender: "상대 성별",
  partner_birth: "상대 생일", partner_birth_date: "상대 생일", partner_time: "상대 태어난 시", partner_birth_time: "상대 태어난 시",
  fix_name: "이름 고치기", fix_gender: "성별 고치기", fix_birth: "생일 고치기", fix_wish: "소원 고치기", fix_partner_gender: "상대 성별 고치기",
  relationship: "관계", relationship_status: "연애 상태", relationship_status_custom: "연애 상태 직접 쓰기",
  duration: "만난 기간", concern: "고민", question: "질문", focus: "궁금한 것", focus_topic: "궁금한 주제", focus_topic_custom: "주제 직접 쓰기",
  topic: "주제", custom: "직접 쓰기", wish: "소원", job: "하는 일", worry: "걱정", reason: "헤어진 이유", since: "헤어진 때",
  contact: "연락 여부", want: "바라는 것", pask: "상대 묻기", profile_reaction: "정보 듣고 반응", manse: "만세력",
  // 의식, 놀이
  ritual: "의식", ritual_rub: "문지르기", ritual_knot: "매듭 짓기", candles: "촛불 켜기", geese: "기러기", meet: "만남",
  shake: "흔들기", shuffle: "카드 섞기", draw: "뽑기", flip: "뒤집기", press: "찍기", pressed: "찍음", lantern: "등불",
  tree: "나무", fill: "채우기", ribbon: "리본", ornament: "장식", ornament_gate: "장식 문", act: "놀이", ready: "준비",
  shoot: "촬영", frame: "액자 고르기", sample: "견본", print: "뽑기", wait: "기다림", rest: "쉬기", read: "읽기",
  // 결과, 결제
  result: "결과", reading: "풀이", book: "결과지", book_revealed: "결과지 공개", words: "한마디", reward: "선물",
  shelf: "책장", shelf_lit: "책장 불 켜짐", shelf_full: "책장 전체", shelf_part: "책장 일부", shelf_unknot: "매듭 풀기",
  ledger: "장부", ledger_wait: "장부 기다림", ledger_paid: "장부(결제 뒤)", ledger_read1: "장부 1장", ledger_read3: "장부 3장",
  gifts: "선물 상자", gifts_unwrap: "선물 풀기", gifts_paid_end: "선물(결제 뒤 끝)", gifts_free_read: "무료 선물 읽기",
  veiled: "가려진 결과", veiled_offer: "가려진 결과 값 안내", bokchae: "복채", paying: "결제 중", paid: "결제 뒤",
  paid_say: "결제 뒤 말", paid_glow: "결제 뒤 빛", paid_done: "결제 뒤 끝", paid_read: "결제 뒤 읽기",
  paid_advice: "결제 뒤 조언", paid_adviceSay: "결제 뒤 조언 말", paid_adviceFlip: "결제 뒤 조언 카드", paid_meanSay: "결제 뒤 뜻 풀이",
  first: "첫 장", done: "끝", end: "끝", fulfill: "결과 받기",
};

/** 단계 뒤에 붙는 꼬리 - "result:login" 은 결과 화면에서 로그인 창 */
const STEP_TAIL: Record<string, string> = {
  login: "로그인 창", exit: "나가기 확인", sealed: "봉인(결제 안내)", back: "뒤로", other: "다른 사람",
  next_knot: "다음 매듭", pay_sheet: "결제 안내", login_sheet: "로그인 창", more_sheet: "더 보기 창", room: "방 안내",
  return: "다시 찾아옴", ask: "묻기", name: "이름", gender: "성별", birth: "생일", check: "확인", time: "태어난 시", topic: "주제",
  shake: "흔들기", lever: "손잡이", stick: "제비", grade: "등급", crank: "손잡이 돌리기", pick: "고르기", book: "책", flip: "넘기기",
  writing: "쓰는 중", big: "크게", final: "마지막", slip1: "쪽지 1", slip2: "쪽지 2", slip3: "쪽지 3",
};

/** "result:login" → "결과, 로그인 창" (모르는 조각은 코드 그대로) */
export const stepName = (code?: string | null) => {
  if (!code) return "-";
  const [head, ...tail] = code.split(":");
  const h = STEP_NAMES[head] ?? head;
  const t = tail.map((x) => STEP_TAIL[x] ?? STEP_NAMES[x] ?? (/^\d+$/.test(x) ? `${x}번` : /^gift_/.test(x) ? "선물 하나" : x));
  return [h, ...t].join(", ");
};

/* ---------------- 들어온 길 ---------------- */

const SOURCE_NAMES: Record<string, string> = {
  share: "공유 링크", kakao: "카카오", kakaotalk: "카카오톡", instagram: "인스타그램", ig: "인스타그램", facebook: "페이스북", fb: "페이스북",
  threads: "스레드", naver: "네이버", google: "구글", youtube: "유튜브", tiktok: "틱톡", daum: "다음", x: "X(트위터)", twitter: "X(트위터)",
  test: "시험", direct: "직접 방문", link: "뿌린 링크", go: "뿌린 링크", blog: "블로그", band: "밴드",
  naver_blog: "네이버 블로그", naver_cafe: "네이버 카페", naver_powerlink: "파워링크", naver_powercontent: "파워컨텐츠",
};
const MEDIUM_NAMES: Record<string, string> = {
  free: "무료", cpc: "검색 광고", paid: "유료 광고", social: "SNS", organic: "검색", referral: "다른 사이트", email: "메일", sms: "문자",
  share: "공유", dm: "DM", story: "스토리", reels: "릴스", feed: "피드", bio: "프로필 링크", influencer: "인플루언서",
};
const CONTENT_NAMES: Record<string, string> = {
  free_result_share: "무료 결과 공유", result_share: "결과 공유", invite: "초대", gift: "선물",
};

/** 유입 기록 값 → 사람 말. key 는 source, medium, campaign, content 등 */
export function attrValue(key: string, v: unknown): string {
  const s = String(v ?? "");
  const k = key.replace(/^utm_?/i, "").toLowerCase();
  if (k === "source") return SOURCE_NAMES[s.toLowerCase()] ?? s;
  if (k === "medium") return MEDIUM_NAMES[s.toLowerCase()] ?? s;
  if (k === "content") return CONTENT_NAMES[s] ?? s;
  if (k === "campaign" || k === "place_slug") return knownProduct(s) ? productName(s) : s;
  if (k === "device") return ({ WEB: "웹", APP: "앱", ANDROID: "안드로이드 폰", IOS: "아이폰", PC: "컴퓨터", MOBILE: "휴대폰" } as Record<string, string>)[s.toUpperCase()] ?? s;
  if (k === "place_from") return PLACE_FROM[s] ?? s;
  if (k === "place_section") return PLACE_SECTION[s] ?? s;
  if (k === "place_category") return s === "all" ? "전체" : s;
  if (k === "referrer") return referrerName(s);
  if (k === "landing" || k === "landingpath") return pathName(s);
  if (/^(at|touchedAt|firstAt|lastAt|regDate)$/i.test(key)) return fmtAnyTime(s);
  return s;
}

const PLACE_FROM: Record<string, string> = { home: "첫 화면", list: "상품 목록", detail: "상품 상세", room: "방", result: "결과", search: "검색", share: "공유 화면" };
const PLACE_SECTION: Record<string, string> = { hero: "맨 위 큰 배너", banner: "배너", list: "목록", grid: "상품 칸", rank: "인기 순위", new: "새로 나온 것", rec: "추천" };

/** 이전 사이트 주소 → 이름 */
export function referrerName(r: string) {
  if (!r) return "-";
  if (/googlequicksearchbox|google\./i.test(r)) return `구글 (${r.includes("android-app") ? "안드로이드 검색 앱" : "검색"})`;
  if (/naver/i.test(r)) {
    const host = (/^[a-z]+:\/\/([^/?#]+)/i.exec(r)?.[1] ?? "").toLowerCase();
    if (/blog\.naver\.com$/.test(host)) return "네이버 블로그";
    if (/search\.naver\.com$/.test(host)) return "네이버 검색";
    if (/cafe\.naver\.com$/.test(host)) return "네이버 카페";
    return "네이버";
  }
  if (/daum|kakao/i.test(r)) return /kakao/i.test(r) ? "카카오" : "다음";
  if (/instagram/i.test(r)) return "인스타그램";
  if (/facebook|fb\./i.test(r)) return "페이스북";
  if (/threads/i.test(r)) return "스레드";
  if (/youtube/i.test(r)) return "유튜브";
  if (/unmyeongdaero/i.test(r)) return "운명대로 안";
  return r;
}

/** 유입 기록 키 이름 (ATTR_LABEL 에 없는 것) */
export const EXTRA_ATTR_LABEL: Record<string, string> = {
  place_pos: "누른 자리 순서", place_from: "누른 화면", place_slug: "누른 상품", place_section: "누른 구역", place_category: "누른 분류",
};

/** "2026-12-04T15:11:31Z" 나 "2026-12-04 15:11:31" → "2026-12-05 00:11" (한국 시각) */
export function fmtAnyTime(s?: string | null) {
  if (!s) return "-";
  if (/T.*(Z|[+-]\d\d:?\d\d)$/.test(s)) {
    const d = new Date(s);
    if (!Number.isNaN(d.getTime())) return new Date(d.getTime() + 9 * 3600 * 1000).toISOString().slice(0, 16).replace("T", " ");
  }
  return s.slice(0, 16).replace("T", " ");
}

/** 유입처 한 줄 - groupName 이 "직접 방문" 같은 빈 값만 다뤄서, 아는 값이면 이름으로 */
export const sourceName = (s?: string | null) => (s ? SOURCE_NAMES[s.toLowerCase()] ?? s : "직접 방문");

/** 종류를 모르는 묶음 값(퍼널 "구분" 칸 등) - 상품, 유입처, 매체, 소재 순으로 아는 이름을 찾고 없으면 그대로 */
export function anyLabel(g: string) {
  if (knownProduct(g)) return productName(g);
  const l = g.toLowerCase();
  return SOURCE_NAMES[l] ?? MEDIUM_NAMES[l] ?? CONTENT_NAMES[g] ?? (g === "WEB" ? "웹" : g === "APP" ? "앱" : /^https?:\/\//.test(g) ? referrerName(g) : g);
}

/** 사이트 안 주소 → 사람 말 ("/" → "첫 화면", "/s/abc" → "공유 결과 (/s/abc)") */
export function pathName(p: string) {
  if (!p) return "-";
  if (p === "/") return "첫 화면 (/)";
  if (p.startsWith("/s/")) return `공유 결과 (${p})`;
  if (p.startsWith("/go/")) return `뿌린 링크 (${p})`;
  const m = /^\/([^/?#]+)(?:\/(room))?/.exec(p);
  if (m && knownProduct(m[1])) return `${productName(m[1])}${m[2] ? " 방" : " 상세"} (${p})`;
  return p;
}

/** 방 기록의 방 이름 → 상품 코드 (앱 useRoomFunnel 첫 인자). 서버 activity 의 rooms[].slug 와 같은 표 */
const ROOM_SLUG: Record<string, string> = {
  compat: "compatibility", four_cut: "four-cut", jeongtong: "jeongtong-saju", newyear: "2027-newyear", tarot: "tarot-reading", xmas: "christmas-2026",
};
/** 방 이름(newyear, free_lotto …) → 한글 */
export const roomName = (room?: string | null) => {
  if (!room) return "-";
  if (room.startsWith("free_")) return EXTRA_NAMES[room] ?? room;
  return productName(ROOM_SLUG[room] ?? room);
};

/** 무료 방 놀이(free_play_uses.play) → 한글 */
const PLAY_NAMES: Record<string, string> = {
  ROOM_FORTUNE: "오늘의 운세", ROOM_LOTTO: "로또 번호", ROOM_TAROT: "무료 타로", ROOM_MANSE: "만세력", ROOM_FOOD: "음식 운세", TODAY: "오늘의 한마디",
};
export const playName = (p?: string | null) => (p ? PLAY_NAMES[p] ?? p : "-");

/** 무료 방 결과 한 줄 */
export function playResult(play: string, r: unknown): string {
  if (!r || typeof r !== "object") return "";
  const o = r as Record<string, unknown>;
  if (Array.isArray(o.nums)) return `${(o.nums as unknown[]).join(", ")}${o.drawNo ? ` (${o.drawNo}회)` : ""}`;
  if (play === "ROOM_TAROT" && o.slug) {
    const topic: Record<string, string> = { today: "오늘", love: "연애", money: "돈", work: "일", study: "공부" };
    return [`${o.slug}${o.rev ? " (거꾸로)" : ""} 카드`, topic[String(o.topic)] ?? o.topic, o.q ? `"${o.q}"` : null].filter(Boolean).map(String).join(", ");
  }
  const parts = [o.grade, o.head ?? o.title, o.card ?? o.cardName, o.score != null ? `${o.score}점` : null].filter((x) => x != null && x !== "");
  if (parts.length) return parts.map(String).join(", ");
  return JSON.stringify(o).slice(0, 80);
}

/* ---------------- 상품 썸네일 ---------------- */
/** 운명대로 사이트의 상품 카드 그림(앱 lib/data/products.live.json media.card, 없는 것은 방 그림) */
const SITE = "https://www.unmyeongdaero.co.kr";
const THUMBS: Record<string, string> = {
  "jeongtong-saju": "/media/v3/jeongtong/room/J-card.webp",
  love: "/media/v3/miho/room/L-card.webp",
  solo: "/media/uploads/product-thumbnails/solo/fe9154a5-83c8-4100-bf52-1fe7a46239e3.png",
  charm: "/media/uploads/product-thumbnails/charm/61b88035-2b1d-4a93-b0a8-aab1f76a2baf.png",
  compatibility: "/media/v3/compat/room/C-card.webp",
  reunion: "/media/v3/reunion/room/R-card.webp",
  marriage: "/media/v3/marriage/room/M-card.webp",
  wealth: "/media/v3/wealth/room/W-card.webp",
  suneung: "/media/uploads/product-thumbnails/suneung/946363dd-2c67-4003-a9a7-61832c8ec239.png",
  "2027-newyear": "/media/v3/newyear/room/N-card.webp",
  "christmas-2026": "/media/v3/xmas/room/X-card.webp",
  "tarot-reading": "/media/v3/tarot/room/TA-card.webp",
  "four-cut": "/media/v3/film/room/og.jpg",
  talisman: "/media/v3/talisman/room/T-card.jpg",
  oneline: "/media/v3/halmae/room/og.jpg",
  manse: "/media/v3/free/manse/tile.webp",
  lotto: "/media/v3/free/lotto/tile.webp",
};
export const productThumb = (slug?: string | null) => (slug && THUMBS[slug] ? SITE + THUMBS[slug] : null);

