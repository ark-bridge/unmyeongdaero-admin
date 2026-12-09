import { DrawerFrame, LinkText, MiniTable, SubTitle } from "@/components/admin/drawer-host";
import { EmptyBox, ErrorBox, MiniStats, ProductName } from "@/components/admin/kit";
import { productName } from "@/lib/labels";
import { useApi } from "@/hooks/use-api";
import { openDrawer } from "@/lib/drawer-store";
import { fmtDateTime, fmtNum, fmtWon, num, pct } from "@/lib/format";
import { SITE } from "@/services/links";
import type { ShareDetail } from "@/services/shares";
import { CopyButton } from "@/components/admin/kit";

/** 공유 링크 서랍 - GET /shares/{shareId}: 연 사람, 가입한 사람, 결제 */
export default function ShareDrawer({ shareId }: { shareId: string }) {
  const { data, loading, error, reload } = useApi<ShareDetail>(`/shares/${encodeURIComponent(shareId)}`);
  const s = data?.share ?? data;
  const sx = (s ?? {}) as Record<string, unknown>;
  const sharer = s?.sharer ?? data?.sharer ?? (sx.userIdx ? { userIdx: Number(sx.userIdx), name: sx.sharerName as string | undefined } : null);
  const opens = data?.opens ?? [];
  const signups = data?.signups ?? [];
  const orders = data?.orders ?? [];
  const revenue = orders.reduce((a, o) => a + num(o.amount ?? o.payAmount), 0);
  const uniq = new Set(opens.map((o) => o.anonId ?? o.userIdx ?? Math.random())).size;
  const url = `${SITE}/s/${shareId}`;

  return (
    <DrawerFrame
      title={`공유 링크 ${shareId}`}
      description={<>{s?.slug ? `${productName(s.slug)}, ` : ""}{fmtDateTime(s?.createdAt)}{sharer && <> 공유한 사람 <LinkText onClick={() => openDrawer("user", sharer.userIdx)}>{sharer.name ?? `#${sharer.userIdx}`}</LinkText></>}</>}
    >
      <div className="mb-4 flex items-center gap-2 rounded-lg border bg-card p-3">
        <code className="min-w-0 flex-1 break-all text-[13px] text-gold">{url}</code>
        <CopyButton text={url} />
      </div>
      <ErrorBox error={error} onRetry={reload} />
      {!data && !error && <EmptyBox loading={loading} />}
      {data && (
        <>
          <MiniStats items={[
            { label: "열어 본 횟수", value: fmtNum(opens.length) },
            { label: "열어 본 사람", value: fmtNum(uniq) },
            { label: "가입", value: fmtNum(signups.length), sub: `연 사람의 ${pct(signups.length, uniq)}` },
            { label: "결제", value: `${fmtNum(orders.length)}건`, sub: `연 사람의 ${pct(new Set(orders.map((o) => o.userIdx)).size, uniq)}` },
            { label: "매출", value: fmtWon(revenue) },
          ]} />
          <SubTitle>결제</SubTitle>
          <MiniTable rows={orders} empty="아직 결제가 없어요." onRow={(o) => openDrawer("order", o.orderNo)} cols={[
            { h: "주문", c: (o) => <LinkText onClick={() => openDrawer("order", o.orderNo)}>{o.orderNo}</LinkText> },
            { h: "회원", c: (o) => (o.userIdx ? <LinkText onClick={() => openDrawer("user", o.userIdx!)}>{o.userName ?? `#${o.userIdx}`}</LinkText> : "-") },
            { h: "상품", c: (o) => <ProductName slug={o.slug} /> },
            { h: "금액", right: true, c: (o) => fmtWon(o.amount ?? o.payAmount) },
            { h: "때", c: (o) => fmtDateTime(o.paidAt) },
          ]} />
          <SubTitle>가입한 사람</SubTitle>
          <MiniTable rows={signups} empty="아직 가입이 없어요." onRow={(u) => openDrawer("user", u.userIdx)} cols={[
            { h: "회원", c: (u) => <LinkText onClick={() => openDrawer("user", u.userIdx)}>{u.name ?? `#${u.userIdx}`}</LinkText> },
            { h: "가입한 때", c: (u) => fmtDateTime(u.regDate ?? u.createdAt ?? u.at) },
          ]} />
          <SubTitle>열어 본 기록</SubTitle>
          <MiniTable rows={opens.slice(0, 200)} empty="아직 열어 본 사람이 없어요." cols={[
            { h: "때", c: (o) => fmtDateTime(o.openedAt ?? o.at) },
            { h: "누구", c: (o) => (o.userIdx ? <LinkText onClick={() => openDrawer("user", o.userIdx!)}>{o.userName ?? `#${o.userIdx}`}</LinkText> : <span className="font-mono text-[11px] text-muted-foreground">{o.anonId ?? "-"}</span>) },
            { h: "", c: (o) => (o.isSelf ? <span className="text-[11.5px] text-muted-foreground">본인</span> : o.referrer ? <span className="line-clamp-1 max-w-[200px] text-[11.5px] text-muted-foreground">{o.referrer}</span> : "") },
          ]} />
        </>
      )}
    </DrawerFrame>
  );
}
