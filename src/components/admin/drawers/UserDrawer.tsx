import { useState } from "react";
import { Ban, Route, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { DrawerFrame, LinkText, MiniTable, SubTitle } from "@/components/admin/drawer-host";
import { ConfirmDialog, DrawerTabs, EmptyBox, ErrorBox, Field, MiniStats, StatusBadge, ProductName } from "@/components/admin/kit";
import { AttrBlock } from "@/components/admin/track-kit";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useApi, errorText } from "@/hooks/use-api";
import { closeDrawers, notifyChanged, openDrawer } from "@/lib/drawer-store";
import { fmtDateTime, fmtNum, fmtPhone, fmtWon, num, truthy } from "@/lib/format";
import { navigate } from "@/lib/nav";
import { ORDER_STATUS, SOCIAL, USER_STATUS } from "@/services/common";
import { READING_STATUS } from "@/services/readings";
import { INQUIRY_STATUS } from "@/services/inquiries";
import { ACTION_LABEL } from "@/lib/audit-labels";
import { usersApi, type UserDetail } from "@/services/users";
import UserOverview from "./UserOverview";

type Tab = "overview" | "info" | "orders" | "readings" | "reviews" | "inquiries" | "logins" | "shares" | "coupons" | "admin";

/** 회원 서랍 - GET /users/{idx} */
export default function UserDrawer({ userIdx }: { userIdx: number }) {
  const { data, loading, error, reload } = useApi<UserDetail>(`/users/${userIdx}`);
  const [tab, setTab] = useState<Tab>("overview");
  const [act, setAct] = useState<"block" | "unblock" | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  const u = (data?.user ?? data?.profile ?? (data as UserDetail["user"])) || undefined;
  const st = USER_STATUS[String(u?.status ?? "")];
  const blocked = u?.status === "BLOCKED" || u?.status === "SUSPENDED";
  const ux = (u ?? {}) as Record<string, unknown>;
  const orders = data?.orders ?? [];
  const paidSum = orders.filter((o) => o.status === "PAID" || o.status === "PARTIAL_REFUNDED").reduce((a, o) => a + num(o.payAmount ?? o.amount), 0);

  const doAct = async () => {
    if (!act) return;
    setBusy(true);
    try {
      if (act === "block") await usersApi.block(userIdx, reason.trim());
      else await usersApi.unblock(userIdx, reason.trim());
      toast.success(act === "block" ? "이용을 막았어요" : "다시 쓸 수 있게 풀었어요");
      setAct(null);
      setReason("");
      reload();
      notifyChanged();
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const name = u?.realName ?? u?.name ?? u?.nickname ?? "이름 없음";

  return (
    <DrawerFrame
      title={<span className="flex items-center gap-2">{name}<span className="text-[13px] font-normal text-muted-foreground">#{userIdx}</span>{st && <StatusBadge tone={st.tone}>{st.label}</StatusBadge>}</span>}
      description={u ? `${SOCIAL[String(u.socialType)] ?? u.socialType ?? "-"} 가입, ${fmtDateTime(u.regDate)}` : undefined}
      footer={
        <>
          <Button variant="outline" size="sm" onClick={() => { closeDrawers(); navigate(`/app/journey?user=${userIdx}`); }}><Route className="mr-1 h-4 w-4" />여정 보기</Button>
          {u && (blocked
            ? <Button variant="outline" size="sm" onClick={() => setAct("unblock")}><ShieldCheck className="mr-1 h-4 w-4" />정지 풀기</Button>
            : <Button variant="outline" size="sm" className="text-destructive" onClick={() => setAct("block")}><Ban className="mr-1 h-4 w-4" />이용 막기</Button>)}
        </>
      }
    >
      <ErrorBox error={error} onRetry={reload} />
      {!data && !error && <EmptyBox loading={loading} />}
      {data && (
        <>
          {tab !== "overview" && <MiniStats items={[
            { label: "결제", value: `${fmtNum(orders.filter((o) => o.status === "PAID" || o.status === "PARTIAL_REFUNDED").length)}건`, sub: fmtWon(paidSum) },
            { label: "결과지", value: `${fmtNum(data.readings?.length ?? 0)}개` },
            { label: "공유", value: `${fmtNum(data.shares?.length ?? 0)}번`, sub: data.shares?.length ? `결제 ${fmtWon(data.shares.reduce((a, s) => a + num(s.revenue), 0))}` : undefined },
          ]} />}
          <DrawerTabs value={tab} onChange={setTab} tabs={[
            { key: "overview", label: "한눈에" },
            { key: "info", label: "프로필" },
            { key: "orders", label: "주문", count: orders.length },
            { key: "readings", label: "결과지", count: data.readings?.length },
            { key: "reviews", label: "후기", count: data.reviews?.length },
            { key: "inquiries", label: "문의", count: data.inquiries?.length },
            { key: "logins", label: "로그인", count: data.logins?.length },
            { key: "shares", label: "공유", count: data.shares?.length },
            { key: "coupons", label: "쿠폰", count: data.coupons?.length },
            { key: "admin", label: "관리 기록", count: data.adminLogs?.length },
          ]} />

          {tab === "overview" && (
            <UserOverview userIdx={userIdx} attribution={data.attribution} readings={data.readings?.length ?? 0} shares={data.shares?.length ?? 0} />
          )}

          {tab === "info" && (
            <>
              <SubTitle>프로필</SubTitle>
              <div className="rounded-lg border bg-card px-4 py-1">
                <Field label="이름">{u?.realName ?? u?.name ?? "-"}</Field>
                <Field label="별명">{u?.nickname ?? "-"}</Field>
                <Field label="전화">{fmtPhone(u?.phone ?? u?.phoneNumber)}</Field>
                <Field label="이메일">{u?.email ?? "-"}</Field>
                <Field label="생일, 성별">{[u?.birth ?? [ux.kakaoBirthyear, ux.kakaoBirthday].filter(Boolean).join(" "), u?.gender ?? ux.kakaoGender, ux.ageRange].filter(Boolean).map(String).join(", ") || "-"}</Field>
                <Field label="동의">{[truthy(ux.termsAgreed) && "약관", truthy(ux.privacyAgreed) && "개인정보", truthy(ux.marketingAgreed) && "광고 받기", truthy(ux.nightAdAgreed) && "밤 광고", truthy(ux.channelAdded) && "카카오 채널"].filter(Boolean).join(", ") || "-"}</Field>
                {truthy(ux.isTest) && <Field label="표시"><StatusBadge tone="info">테스트 계정</StatusBadge></Field>}
                <Field label="마지막 로그인">{fmtDateTime(u?.lastLoginAt)}</Field>
              </div>
              <SubTitle>들어온 길</SubTitle>
              <AttrBlock first={data.attribution?.first} last={data.attribution?.last} />
              <SubTitle>사주 정보</SubTitle>
              <MiniTable rows={data.sajuProfiles} empty="저장한 사주 정보가 없어요." cols={[
                { h: "이름", c: (p) => p.name ?? "-" },
                { h: "관계", c: (p) => p.relation ?? "-" },
                { h: "생년월일시", c: (p) => [p.birth ?? p.birthDate, p.birthTime, p.calendar].filter(Boolean).join(" ") || "-" },
                { h: "성별", c: (p) => p.gender ?? "-" },
              ]} />
              <SubTitle>동의 기록</SubTitle>
              <MiniTable rows={data.consents} empty="동의 기록이 없어요." cols={[
                { h: "항목", c: (c) => c.consent ?? c.type ?? c.consentType ?? "-" },
                { h: "동의", c: (c) => (truthy(c.agreed) || c.agreed == null ? <StatusBadge tone="success">동의</StatusBadge> : <StatusBadge>안 함</StatusBadge>) },
                { h: "버전", c: (c) => c.termsVersion ?? c.version ?? "-" },
                { h: "때", c: (c) => fmtDateTime(c.at ?? c.regDate) },
              ]} />
              {!!data.anonIds?.length && (
                <>
                  <SubTitle>방문자 번호(기기, 브라우저)</SubTitle>
                  <div className="flex flex-wrap gap-1.5">
                    {data.anonIds.map((a) => (
                      <button key={a} type="button" onClick={() => { closeDrawers(); navigate(`/app/journey?anon=${encodeURIComponent(a)}`); }} className="rounded-md border bg-card px-2 py-0.5 font-mono text-[11.5px] hover:bg-accent">{a}</button>
                    ))}
                  </div>
                </>
              )}
            </>
          )}

          {tab === "orders" && (
            <MiniTable rows={orders} empty="주문이 없어요." onRow={(o) => openDrawer("order", o.orderNo)} cols={[
              { h: "주문번호", c: (o) => <LinkText onClick={() => openDrawer("order", o.orderNo)}>{o.orderNo}</LinkText> },
              { h: "상품", c: (o) => <ProductName slugs={o.items ?? (o.slugs ? o.slugs.split(",") : [o.slug])} /> },
              { h: "상태", c: (o) => { const s = ORDER_STATUS[String(o.status)]; return s ? <StatusBadge tone={s.tone}>{s.label}</StatusBadge> : o.status ?? "-"; } },
              { h: "금액", right: true, c: (o) => fmtWon(o.payAmount ?? o.amount) },
              { h: "때", c: (o) => fmtDateTime(o.paidAt ?? o.regDate) },
            ]} />
          )}

          {tab === "readings" && (
            <MiniTable rows={data.readings} empty="결과지가 없어요." onRow={(r) => openDrawer("reading", String(r.id ?? r.readingId))} cols={[
              { h: "번호", c: (r) => String(r.id ?? r.readingId ?? "-") },
              { h: "상품", c: (r) => <ProductName slug={r.slug} /> },
              { h: "상태", c: (r) => { const s = READING_STATUS[String(r.status)]; return s ? <StatusBadge tone={s.tone}>{s.label}</StatusBadge> : r.status ?? "-"; } },
              { h: "장", c: (r) => (r.chapterTotal != null ? `${r.chapterDone ?? 0}/${r.chapterTotal}` : "-") },
              { h: "줄 선 때", c: (r) => fmtDateTime(r.queuedAt ?? r.createdAt ?? r.regDate) },
            ]} />
          )}

          {tab === "reviews" && (
            <MiniTable rows={data.reviews} empty="후기가 없어요." onRow={(r) => r.id && openDrawer("review", r.id)} cols={[
              { h: "상품", c: (r) => <ProductName slug={r.slug} /> },
              { h: "별점", c: (r) => (r.rating != null ? `${r.rating}점` : "-") },
              { h: "내용", c: (r) => <span className="line-clamp-2">{r.body ?? r.content ?? "-"}</span> },
              { h: "보임", c: (r) => (truthy(r.hidden) ? <StatusBadge>숨김</StatusBadge> : <StatusBadge tone="success">보임</StatusBadge>) },
              { h: "때", c: (r) => fmtDateTime(r.regDate) },
            ]} />
          )}

          {tab === "inquiries" && (
            <MiniTable rows={data.inquiries} empty="문의가 없어요." onRow={(q) => openDrawer("inquiry", q.id)} cols={[
              { h: "분류", c: (q) => q.category ?? "-" },
              { h: "제목", c: (q) => <LinkText onClick={() => openDrawer("inquiry", q.id)}><span className="line-clamp-1">{q.title ?? "-"}</span></LinkText> },
              { h: "상태", c: (q) => { const s = INQUIRY_STATUS[String(q.status)]; return s ? <StatusBadge tone={s.tone}>{s.label}</StatusBadge> : q.status ?? "-"; } },
              { h: "주문", c: (q) => (q.relatedOrderNo ? <LinkText onClick={() => openDrawer("order", q.relatedOrderNo!)}>{q.relatedOrderNo}</LinkText> : "-") },
              { h: "때", c: (q) => fmtDateTime(q.regDate) },
            ]} />
          )}

          {tab === "logins" && (
            <MiniTable rows={data.logins} empty="로그인 기록이 없어요." cols={[
              { h: "때", c: (l) => fmtDateTime(l.at ?? l.loginAt) },
              { h: "방법", c: (l) => SOCIAL[String(l.type ?? l.socialType)] ?? l.type ?? l.socialType ?? "-" },
              { h: "결과", c: (l) => (l.success == null || truthy(l.success) ? "성공" : <span className="text-destructive">실패 {l.failCode ?? ""}</span>) },
              { h: "기기", c: (l) => <span className="line-clamp-1 max-w-[200px]" title={l.ua ?? l.userAgent}>{l.device ?? l.ua ?? l.userAgent ?? "-"}</span> },
              { h: "IP", c: (l) => l.ip ?? "-" },
            ]} />
          )}

          {tab === "coupons" && (
            <MiniTable rows={data.coupons} empty="받은 쿠폰이 없어요." onRow={(c) => c.couponIdx && openDrawer("coupon", c.couponIdx)} cols={[
              { h: "쿠폰", c: (c) => (c.couponIdx ? <LinkText onClick={() => openDrawer("coupon", c.couponIdx!)}>{c.title ?? c.couponKey ?? "-"}</LinkText> : c.title ?? c.couponKey ?? "-") },
              { h: "상태", c: (c) => (c.usedAt ? <StatusBadge tone="success">씀</StatusBadge> : <StatusBadge>{c.status ?? "-"}</StatusBadge>) },
              { h: "받은 이유", c: (c) => c.issueReason ?? "-" },
              { h: "끝나는 때", c: (c) => fmtDateTime(c.expiresAt) },
            ]} />
          )}

          {tab === "admin" && (
            <MiniTable rows={data.adminLogs} empty="관리자 기록이 없어요." cols={[
              { h: "때", c: (l) => fmtDateTime(l.at) },
              { h: "관리자", c: (l) => (l.adminIdx ? <LinkText onClick={() => openDrawer("admin", l.adminIdx!)}>{l.adminName ?? l.adminLoginId ?? `#${l.adminIdx}`}</LinkText> : l.adminLoginId ?? "-") },
              { h: "한 일", c: (l) => ACTION_LABEL[String(l.action)] ?? l.action ?? "-" },
              { h: "내용", c: (l) => <span className="line-clamp-2 break-all text-[11.5px] text-muted-foreground">{typeof l.detail === "string" ? l.detail : l.detail ? JSON.stringify(l.detail) : ""}</span> },
            ]} />
          )}

          {tab === "shares" && (
            <MiniTable rows={data.shares} empty="공유한 적이 없어요." onRow={(s) => openDrawer("share", s.shareId)} cols={[
              { h: "공유", c: (s) => <LinkText onClick={() => openDrawer("share", s.shareId)}>{s.shareId}</LinkText> },
              { h: "상품", c: (s) => <ProductName slug={s.slug} /> },
              { h: "열어 봄", right: true, c: (s) => fmtNum(s.opens ?? s.openCount) },
              { h: "가입", right: true, c: (s) => fmtNum(s.signups) },
              { h: "결제", right: true, c: (s) => fmtWon(s.revenue) },
            ]} />
          )}
        </>
      )}

      <ConfirmDialog
        open={!!act}
        onClose={() => setAct(null)}
        title={act === "block" ? "이 회원의 이용을 막을까요?" : "정지를 풀까요?"}
        description={act === "block" ? "로그인과 결제를 못 하게 돼요. 사유는 활동 기록에 남아요." : "다시 로그인하고 결제할 수 있어요."}
        confirmText={act === "block" ? "이용 막기" : "정지 풀기"}
        danger={act === "block"}
        busy={busy}
        confirmDisabled={reason.trim().length < 2}
        onConfirm={doAct}
      >
        <Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="사유 (2자 이상)" rows={3} />
      </ConfirmDialog>
    </DrawerFrame>
  );
}
