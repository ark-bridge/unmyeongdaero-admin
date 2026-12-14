import { useMemo, useState } from "react";
import { CopyButton, FilterChips, StatusBadge } from "@/components/admin/kit";
import { Lightbox, MediaUpload, MediaView } from "@/components/admin/LinkMedia";
import { openDrawer, notifyChanged } from "@/lib/drawer-store";
import { fmtNum, fmtWon, num, pct } from "@/lib/format";
import { channelLabel, goUrl, type CampaignLink, type MediaKind } from "@/services/links";

/** utm_source 로 묶을 때 보일 이름 - 모르는 값은 그대로 */
const SOURCE_LABEL: Record<string, string> = { fansub: "팬서브", glcon: "글콘", instagram: "인스타그램", youtube: "유튜브", naver_blog: "네이버 블로그", naver_cafe: "네이버 카페", naver_powerlink: "파워링크", naver_powercontent: "파워컨텐츠", kakao: "카카오톡" };
export const sourceLabel = (s?: string) => (s ? (SOURCE_LABEL[s] ?? s) : "출처 없음");
const MEDIUM_LABEL: Record<string, string> = { banner: "배너", interstitial: "전면", card: "추천 카드", cpc: "클릭 광고", display: "배너", social: "소셜", video: "영상", message: "메시지" };
const TARGET_LABEL: Record<string, string> = {
  "/": "홈",
  "/lotto/room": "로또방",
  "/compatibility": "궁합(월묘)",
  "/marriage": "혼인서(홍매)",
  "/reunion": "재회밀서(사연)",
  "/wealth": "재물운(하율)",
  "/love": "연애금서(미호)",
  "/oneline": "한마디 사주",
  "/four-cut": "사주 네컷",
  "/today/room": "오늘의 운세",
  "/tarot/room": "타로",
};

/**
 * 뿌리는 링크 카드 목록(12/10) - 소재 이미지로 어디에 무슨 광고를 거는지 한눈에.
 * 유입처(utm_source)별로 묶고, 카드 안에 위치(utm_content, 메모), 도착 화면, 성과를 둔다.
 */
export default function LinkCards({ rows, onChanged }: { rows: CampaignLink[]; onChanged: () => void }) {
  const [box, setBox] = useState<{ link: CampaignLink; kind: MediaKind } | null>(null);
  const groups = useMemo(() => {
    const m = new Map<string, CampaignLink[]>();
    for (const r of rows) {
      const k = r.utmSource || "";
      m.set(k, [...(m.get(k) ?? []), r]);
    }
    return [...m.entries()].sort((x, y) => y[1].length - x[1].length);
  }, [rows]);
  // 유입처(팬서브, 블로그 …)별 탭 - 고른 것은 기억해 둔다(12/12 사용자: "팬서브면 팬서브, 블로그면 블로그 카테고리를 나눠야")
  const [cat, setCatState] = useState<string>(() => {
    try { return localStorage.getItem("links_cat") ?? ""; } catch { return ""; }
  });
  const setCat = (v: string) => { setCatState(v); try { localStorage.setItem("links_cat", v); } catch { /* 무시 */ } };
  const known = cat === "*" || groups.some(([k]) => k === cat);
  const active = known ? cat : groups[0]?.[0] ?? "*";
  const shown = active === "*" ? groups : groups.filter(([k]) => k === active);

  return (
    <div className="space-y-8">
      {groups.length > 1 && (
        <FilterChips value={active} onChange={setCat} options={[
          ...groups.map(([k, l]) => ({ value: k, label: sourceLabel(k), count: l.length })),
          { value: "*", label: "전체", count: rows.length },
        ]} />
      )}
      {shown.map(([src, list]) => {
        const t = list.reduce((a, r) => ({ v: a.v + num(r.visitors), p: a.p + num(r.payers), w: a.w + num(r.revenue) }), { v: 0, p: 0, w: 0 });
        return (
          <section key={src}>
            <div className="mb-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <h2 className="text-[16px] font-bold">{sourceLabel(src)}</h2>
              <span className="text-[12.5px] text-muted-foreground">
                링크 {list.length}개, 들어온 사람 {fmtNum(t.v)}, 결제 {fmtNum(t.p)}, 매출 {fmtWon(t.w)}
              </span>
            </div>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(215px,1fr))] gap-2.5">
              {list.map((r) => (
                <Card
                  key={r.code}
                  r={r}
                  onOpen={(kind) => setBox({ link: r, kind })}
                  onUploaded={() => {
                    onChanged();
                    notifyChanged();
                  }}
                />
              ))}
            </div>
          </section>
        );
      })}
      <Lightbox link={box?.link ?? null} kind={box?.kind ?? "creative"} onClose={() => setBox(null)} />
    </div>
  );
}

function Card({ r, onOpen, onUploaded }: { r: CampaignLink; onOpen: (k: MediaKind) => void; onUploaded: () => void }) {
  const url = r.url ?? goUrl(r.code);
  const paused = r.status === "PAUSED";
  return (
    <article
      onClick={() => openDrawer("link", r.code, { fresh: true })}
      className={`flex cursor-pointer flex-col overflow-hidden rounded-xl border bg-card shadow-sm transition hover:border-gold/60 hover:shadow ${paused ? "opacity-60" : ""}`}
    >
      <div className="relative">
        <MediaView link={r} kind="creative" className="aspect-[4/3] w-full" onOpen={r.creativeFile ? () => onOpen("creative") : undefined} />
        <div className="absolute left-2 top-2 flex flex-wrap gap-1">
          <span className="rounded-md bg-black/65 px-1.5 py-0.5 text-[11px] font-semibold text-white">{MEDIUM_LABEL[r.utmMedium ?? ""] ?? r.utmMedium ?? channelLabel(r.channel)}</span>
          {paused && <StatusBadge>멈춤</StatusBadge>}
        </div>
        {r.shotFile ? (
          <div className="absolute bottom-2 right-2 h-[72px] w-[48px] overflow-hidden rounded-md border-2 border-white shadow-md" title="노출 화면 크게 보기">
            <MediaView link={r} kind="shot" fit="cover" className="h-full w-full" onOpen={() => onOpen("shot")} />
          </div>
        ) : null}
        {!r.creativeFile ? (
          <div className="absolute bottom-2 left-2">
            <MediaUpload code={r.code} kind="creative" onDone={onUploaded} />
          </div>
        ) : null}
      </div>

      <div className="flex flex-1 flex-col gap-1.5 p-2.5">
        <div>
          <div className="line-clamp-2 text-[13px] font-semibold leading-snug" title={r.name}>{r.name}</div>
          {r.memo ? <div className="mt-0.5 line-clamp-1 text-[11.5px] text-muted-foreground" title={r.memo}>{r.memo}</div> : null}
        </div>

        <dl className="grid grid-cols-[38px_1fr] gap-x-1.5 gap-y-0.5 text-[11.5px]">
          <dt className="text-muted-foreground">위치</dt>
          <dd className="truncate font-medium">{r.utmContent || "-"}</dd>
          <dt className="text-muted-foreground">도착</dt>
          <dd className="truncate font-medium">
            {TARGET_LABEL[r.targetPath] ?? r.targetPath}
            {TARGET_LABEL[r.targetPath] ? <span className="ml-1 text-muted-foreground">{r.targetPath}</span> : null}
          </dd>
          <dt className="text-muted-foreground">캠페인</dt>
          <dd className="truncate">{r.utmCampaign || "-"}</dd>
        </dl>

        <div className="flex items-center gap-1 rounded-md bg-muted/50 px-1.5 py-0.5">
          <code className="min-w-0 flex-1 truncate text-[11.5px] text-gold" title={url}>
            /go/{r.code}
          </code>
          <CopyButton text={url} />
        </div>

        <div className="mt-auto grid grid-cols-4 gap-0.5 border-t pt-1.5 text-center">
          <Stat label="클릭" v={fmtNum(r.clicks)} />
          <Stat label="들어온" v={fmtNum(r.visitors)} sub={pct(r.visitors, r.clicks)} />
          <Stat label="결제" v={fmtNum(r.payers)} sub={pct(r.payers, r.visitors, 1)} strong />
          <Stat label="매출" v={fmtWon(r.revenue)} strong />
        </div>
      </div>
    </article>
  );
}

function Stat({ label, v, sub, strong }: { label: string; v: string; sub?: string; strong?: boolean }) {
  return (
    <div className="min-w-0">
      <div className="text-[10.5px] text-muted-foreground">{label}</div>
      <div className={`tnum truncate text-[12px] ${strong ? "font-bold" : "font-semibold"}`}>{v}</div>
      {sub ? <div className="tnum text-[10.5px] text-muted-foreground">{sub}</div> : null}
    </div>
  );
}
