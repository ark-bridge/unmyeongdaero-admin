import { useMemo, useState } from "react";
import { Pause, Pencil, Play } from "lucide-react";
import { toast } from "sonner";
import { DrawerFrame, LinkText, MiniTable, SubTitle } from "@/components/admin/drawer-host";
import { CopyButton, EmptyBox, ErrorBox, MiniStats, StatusBadge, ProductName } from "@/components/admin/kit";
import { BarTrend } from "@/components/admin/charts";
import { FunnelBars, PeriodBar } from "@/components/admin/track-kit";
import LinkFormDialog from "@/components/admin/LinkFormDialog";
import { Lightbox, MediaUpload, MediaView } from "@/components/admin/LinkMedia";
import type { MediaKind } from "@/services/links";
import { Button } from "@/components/ui/button";
import { useApi, errorText } from "@/hooks/use-api";
import { notifyChanged, openDrawer } from "@/lib/drawer-store";
import { fmtDate, fmtDateTime, fmtNum, fmtWon, num, pct, qs } from "@/lib/format";
import { usePeriod } from "@/lib/period";
import { channelLabel, goUrl, landingPreview, linksApi, type CampaignLink, type LinkStats } from "@/services/links";

/** 링크 성과 서랍 - 링크 정보(목록 검색으로), GET /links/{code}/stats */
export default function LinkDrawer({ code }: { code: string }) {
  const [p] = usePeriod();
  const info = useApi<CampaignLink | { link?: CampaignLink }>(`/links/${encodeURIComponent(code)}`);
  const stats = useApi<LinkStats>(`/links/${encodeURIComponent(code)}/stats${qs({ from: p.from, to: p.to, includeTest: p.test })}`);
  const [editOpen, setEditOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [box, setBox] = useState<MediaKind | null>(null);

  const link = useMemo(() => {
    const fromStats = stats.data?.link;
    const d = info.data as (CampaignLink & { link?: CampaignLink }) | null;
    return fromStats ?? d?.link ?? (d?.code ? d : null);
  }, [info.data, stats.data]);

  const daily = stats.data?.daily ?? [];
  const sum = (k: "clicks" | "visitors" | "signups" | "payers" | "revenue") => daily.reduce((a, d) => a + num(d[k]), 0);
  // 기간 합은 서버 summary(서로 다른 사람 수)가 맞다. 날짜별 합은 같은 사람을 여러 날 세므로 summary 가 없을 때만 쓴다.
  const sm = stats.data?.summary;
  // 이미 회원인데 이 링크로 다시 온 사람(가입에는 안 셈, 12/12)
  const back = num(sm?.returners ?? link?.returners);
  const t = sm ? { clicks: num(sm.clicks), visitors: num(sm.visitors), signups: num(sm.signups), payers: num(sm.payers), revenue: num(sm.revenue) }
    : daily.length ? { clicks: sum("clicks"), visitors: sum("visitors"), signups: sum("signups"), payers: sum("payers"), revenue: sum("revenue") }
    : link ? { clicks: num(link.clicks), visitors: num(link.visitors), signups: num(link.signups), payers: num(link.payers), revenue: num(link.revenue) } : null;

  const toggle = async () => {
    if (!link) return;
    setBusy(true);
    try {
      if (link.status === "PAUSED") await linksApi.resume(code); else await linksApi.pause(code);
      toast.success(link.status === "PAUSED" ? "다시 켰어요" : "멈췄어요");
      info.reload();
      stats.reload();
      notifyChanged();
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const url = link?.url ?? goUrl(code);

  return (
    <DrawerFrame
      title={<span className="flex items-center gap-2">{link?.name ?? code}{link && (link.status === "PAUSED" ? <StatusBadge>멈춤</StatusBadge> : <StatusBadge tone="success">켜짐</StatusBadge>)}</span>}
      description={link ? `${channelLabel(link.channel)}, 만든 날 ${fmtDate(link.regDate)}` : `링크 ${code}`}
      footer={link ? (
        <>
          <Button variant="outline" size="sm" onClick={() => setEditOpen(true)}><Pencil className="mr-1 h-4 w-4" />고치기</Button>
          <Button variant="outline" size="sm" disabled={busy} onClick={toggle}>
            {link.status === "PAUSED" ? <><Play className="mr-1 h-4 w-4" />다시 켜기</> : <><Pause className="mr-1 h-4 w-4" />멈추기</>}
          </Button>
        </>
      ) : undefined}
    >
      <div className="mb-4 rounded-lg border bg-card p-3">
        <div className="flex items-center gap-2">
          <code className="min-w-0 flex-1 break-all text-[13.5px] font-semibold text-gold">{url}</code>
          <CopyButton text={url} />
        </div>
        {link && <div className="mt-1.5 break-all text-[11.5px] text-muted-foreground">도착: {landingPreview(link, code)}</div>}
        {link?.memo && <div className="mt-1.5 text-[12px] text-muted-foreground">메모: {link.memo}</div>}
      </div>

      {link && (
        <div className="mb-4 grid grid-cols-2 gap-3">
          {(["creative", "shot"] as const).map((k) => (
            <div key={k} className="rounded-lg border bg-card p-2">
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-[12px] font-semibold">{k === "creative" ? "광고 소재" : "노출 화면"}</span>
                <MediaUpload code={code} kind={k} label={(k === "creative" ? link.creativeFile : link.shotFile) ? "바꾸기" : "올리기"} onDone={() => { info.reload(); stats.reload(); notifyChanged(); }} />
              </div>
              <MediaView link={link} kind={k} className="h-[180px] w-full rounded-md" onOpen={(k === "creative" ? link.creativeFile : link.shotFile) ? () => setBox(k) : undefined} />
            </div>
          ))}
        </div>
      )}
      <Lightbox link={box ? link : null} kind={box ?? "creative"} onClose={() => setBox(null)} />

      <div className="mb-3 flex justify-end"><PeriodBar /></div>
      <ErrorBox error={stats.error ?? info.error} onRetry={() => { stats.reload(); info.reload(); }} />

      {t ? (
        <MiniStats items={[
          { label: "클릭", value: fmtNum(t.clicks) },
          { label: "들어온 사람", value: fmtNum(t.visitors), sub: `클릭의 ${pct(t.visitors, t.clicks)}` },
          { label: "가입", value: fmtNum(t.signups), sub: `들어온 사람의 ${pct(t.signups, t.visitors)}${back ? `, 다시 온 회원 ${fmtNum(back)}명 따로` : ""}` },
          { label: "결제한 사람", value: fmtNum(t.payers), sub: `들어온 사람의 ${pct(t.payers, t.visitors, 2)}` },
          { label: "매출", value: fmtWon(t.revenue) },
          { label: "들어온 1명당", value: fmtWon(t.visitors ? Math.round(t.revenue / t.visitors) : 0) },
        ]} />
      ) : !stats.error && <EmptyBox loading={stats.loading || info.loading} />}

      {stats.data && (
        <>
          <SubTitle>단계별로 어디까지 왔나</SubTitle>
          <div className="rounded-lg border bg-card p-3">
            <FunnelBars steps={stats.data.funnel ?? []} revenue={t?.revenue} />
          </div>

          <SubTitle>날짜별</SubTitle>
          {daily.length > 1 && (
            <div className="mb-2 rounded-lg border bg-card p-3">
              <BarTrend data={daily.map((d) => ({ date: d.date, value: num(d.clicks) }))} height={120} label="클릭" fmt={(v) => `${fmtNum(v)}번`} />
            </div>
          )}
          <MiniTable rows={[...daily].reverse()} empty="이 기간에 들어온 사람이 없어요." cols={[
            { h: "날짜", c: (d) => d.date },
            { h: "클릭", right: true, c: (d) => fmtNum(d.clicks) },
            { h: "들어옴", right: true, c: (d) => fmtNum(d.visitors) },
            { h: "가입", right: true, c: (d) => fmtNum(d.signups) },
            { h: "결제", right: true, c: (d) => <>{fmtNum(d.payers)}<span className="ml-1 text-[11px] text-muted-foreground">{pct(d.payers, d.visitors)}</span></> },
            { h: "매출", right: true, c: (d) => fmtWon(d.revenue) },
          ]} />

          {(stats.data.keywords?.length ?? 0) > 0 && (
            <>
              <SubTitle>검색어별 (파워링크, 파워컨텐츠)</SubTitle>
              <MiniTable rows={stats.data.keywords!} empty="" cols={[
                { h: "검색어", c: (k) => k.keyword },
                { h: "들어옴", right: true, c: (k) => fmtNum(k.visitors) },
                { h: "가입", right: true, c: (k) => <>{fmtNum(k.signups)}<span className="ml-1 text-[11px] text-muted-foreground">{pct(k.signups, k.visitors)}</span></> },
                { h: "결제", right: true, c: (k) => <>{fmtNum(k.payers)}<span className="ml-1 text-[11px] text-muted-foreground">{pct(k.payers, k.visitors)}</span></> },
                { h: "매출", right: true, c: (k) => fmtWon(k.revenue) },
              ]} />
            </>
          )}

          <SubTitle>이 링크로 들어와 결제한 주문</SubTitle>
          <MiniTable rows={stats.data.orders} empty="아직 결제가 없어요." onRow={(o) => openDrawer("order", o.orderNo)} cols={[
            { h: "주문", c: (o) => <LinkText onClick={() => openDrawer("order", o.orderNo)}>{o.orderNo}</LinkText> },
            { h: "회원", c: (o) => (o.userIdx ? <LinkText onClick={() => openDrawer("user", o.userIdx!)}>{o.userName ?? `#${o.userIdx}`}</LinkText> : "-") },
            { h: "상품", c: (o) => <ProductName slug={o.slug} /> },
            { h: "금액", right: true, c: (o) => fmtWon(o.amount) },
            { h: "때", c: (o) => fmtDateTime(o.paidAt) },
          ]} />
        </>
      )}

      <LinkFormDialog open={editOpen} onClose={() => setEditOpen(false)} edit={link} onSaved={() => { info.reload(); notifyChanged(); }} />
    </DrawerFrame>
  );
}
