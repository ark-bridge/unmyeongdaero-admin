import { useMemo, useState } from "react";
import { DrawerFrame, LinkText, MiniTable, SubTitle } from "@/components/admin/drawer-host";
import { EmptyBox, ErrorBox, FilterChips, MiniStats, StatusBadge } from "@/components/admin/kit";
import { useApi } from "@/hooks/use-api";
import { openDrawer } from "@/lib/drawer-store";
import { fmtDateTime, fmtNum, qs } from "@/lib/format";
import { ACTION_LABEL, TYPE_LABEL, actionTone, auditDetailText, auditDrawer } from "@/lib/audit-labels";
import { asList } from "@/services/catalog";
import { ADMIN_STATUS, ROLE_LABEL, type AdminUser, type AuditRow } from "@/services/settings";

type Days = "7" | "30" | "90" | "365";
const ymd = (d: Date) => new Date(d.getTime() + 9 * 3600e3).toISOString().slice(0, 10);
const range = (n: number) => ({ from: ymd(new Date(Date.now() - (n - 1) * 86400e3)), to: ymd(new Date()) });
interface Page { total?: number; items?: AuditRow[] }

function Target({ r, self }: { r: AuditRow; self: number }) {
  if (r.targetId == null || r.targetId === "") return <span className="text-muted-foreground">-</span>;
  if (String(r.targetType).toUpperCase() === "ADMIN" && Number(r.targetId) === self) return <span className="text-muted-foreground">본인 계정</span>;
  const k = auditDrawer(r.targetType);
  const label = `${TYPE_LABEL[String(r.targetType ?? "").toUpperCase()] ?? r.targetType ?? ""} ${r.targetId}`;
  return k ? <LinkText onClick={() => openDrawer(k, String(r.targetId))}>{label}</LinkText> : <span>{label}</span>;
}

/** 관리자 서랍 - 계정 정보(GET /admins), 이 사람이 한 일과 이 계정에 생긴 일(GET /audit) */
export default function AdminDrawer({ id }: { id: number }) {
  const [days, setDays] = useState<Days>("30");
  const [withLogin, setWithLogin] = useState(false);
  const rg = range(Number(days));
  const admins = useApi<unknown>("/admins");
  const me = useMemo(() => asList<AdminUser>(admins.data).find((a) => Number(a.adminIdx) === id), [admins.data, id]);
  const did = useApi<Page>(`/audit${qs({ adminIdx: id, from: rg.from, to: rg.to, size: 100 })}`);
  const got = useApi<Page>(`/audit${qs({ targetType: "ADMIN", targetId: id, from: range(400).from, to: rg.to, size: 50 })}`);
  const rows = did.data?.items ?? [];
  const byAction = useMemo(() => {
    const m = new Map<string, number>();
    rows.forEach((r) => m.set(r.action, (m.get(r.action) ?? 0) + 1));
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [rows]);
  const shown = withLogin ? rows : rows.filter((r) => !String(r.action).startsWith("LOGIN"));
  const logins = rows.filter((r) => r.action === "LOGIN").length;
  const fails = rows.filter((r) => r.action === "LOGIN_FAIL").length;
  const ips = new Set(rows.filter((r) => r.ip).map((r) => r.ip)).size;
  const s = me ? ADMIN_STATUS[String(me.status)] : null;

  return (
    <DrawerFrame
      title={<span className="flex items-center gap-2">{me?.name ?? me?.loginId ?? `관리자 #${id}`}{s && <StatusBadge tone={s.tone}>{s.label}</StatusBadge>}</span>}
      description={me ? `아이디 ${me.loginId}, 번호 ${id}` : `관리자 번호 ${id}`}
    >
      <ErrorBox error={admins.error} onRetry={admins.reload} />
      {!me ? !admins.error && <EmptyBox loading={admins.loading}>이 관리자를 찾지 못했어요.</EmptyBox> : (
        <div className="mb-4 grid grid-cols-2 gap-x-4 gap-y-2 rounded-lg border bg-card p-4 text-[13px]">
          <div><div className="text-[11.5px] text-muted-foreground">권한</div><StatusBadge tone={me.role === "ROLE_SUPER_ADMIN" ? "primary" : "neutral"}>{ROLE_LABEL[String(me.role)] ?? me.role ?? "-"}</StatusBadge></div>
          <div><div className="text-[11.5px] text-muted-foreground">상태</div>{s ? <StatusBadge tone={s.tone}>{s.label}</StatusBadge> : me.status ?? "-"}</div>
          <div><div className="text-[11.5px] text-muted-foreground">마지막 로그인</div><b className="tnum">{fmtDateTime(me.lastLoginAt)}</b></div>
          <div><div className="text-[11.5px] text-muted-foreground">만든 때</div><b className="tnum">{fmtDateTime(me.regDate)}</b></div>
        </div>
      )}

      <div className="mb-3 flex justify-end">
        <FilterChips value={days} onChange={setDays} options={[{ value: "7", label: "7일" }, { value: "30", label: "30일" }, { value: "90", label: "90일" }, { value: "365", label: "1년" }]} />
      </div>
      <ErrorBox error={did.error} onRetry={did.reload} />
      <MiniStats items={[
        { label: "한 일 전체", value: `${fmtNum(did.data?.total ?? 0)}건`, sub: `${rg.from} ~ ${rg.to}` },
        { label: "로그인", value: `${fmtNum(logins)}번`, sub: fails ? <span className="font-semibold text-destructive">실패 {fmtNum(fails)}번</span> : "실패 없음" },
        { label: "쓴 IP", value: `${fmtNum(ips)}곳`, sub: "아래 목록 기준" },
      ]} />

      {byAction.length > 0 && (
        <>
          <SubTitle>무엇을 했나</SubTitle>
          <div className="flex flex-wrap gap-2">
            {byAction.map(([a, n]) => (
              <span key={a} className="inline-flex items-center gap-1.5 rounded-lg border bg-card px-3 py-1.5 text-[12.5px]">
                <StatusBadge tone={actionTone(a)}>{ACTION_LABEL[a] ?? a}</StatusBadge><b className="tnum">{fmtNum(n)}</b>
              </span>
            ))}
          </div>
        </>
      )}

      <SubTitle right={
        <label className="flex cursor-pointer items-center gap-1.5 text-[12px] text-muted-foreground">
          <input type="checkbox" checked={withLogin} onChange={(e) => setWithLogin(e.target.checked)} />로그인 기록도 보기
        </label>
      }>한 일 (최근 {fmtNum(shown.length)}건{withLogin ? "" : ", 로그인 뺌"})</SubTitle>
      {did.loading && !did.data ? <EmptyBox loading /> : (
        <MiniTable rows={shown} empty={withLogin ? "이 기간에 한 일이 없어요." : "로그인 말고 한 일이 없어요."} cols={[
          { h: "때", c: (r) => <span className="tnum whitespace-nowrap">{fmtDateTime(r.regDate ?? r.at)}</span> },
          { h: "행동", c: (r) => <StatusBadge tone={actionTone(r.action)}>{ACTION_LABEL[r.action] ?? r.action}</StatusBadge> },
          { h: "대상", c: (r) => <Target r={r} self={id} /> },
          { h: "내용", c: (r) => { const t = auditDetailText(r.detail, r.memo); return <span className="line-clamp-2 max-w-[220px] break-all text-[11.5px] text-muted-foreground" title={t}>{t || "-"}</span>; } },
          { h: "IP", c: (r) => <span className="font-mono text-[11px] text-muted-foreground">{r.ip ?? "-"}</span> },
        ]} />
      )}

      <SubTitle>이 계정에 생긴 일 (만들기, 고치기, 비밀번호)</SubTitle>
      <MiniTable rows={(got.data?.items ?? []).filter((r) => !String(r.action).startsWith("LOGIN"))} empty="기록이 없어요." cols={[
        { h: "때", c: (r) => <span className="tnum whitespace-nowrap">{fmtDateTime(r.regDate ?? r.at)}</span> },
        { h: "누가", c: (r) => (r.adminIdx && Number(r.adminIdx) !== id ? <LinkText onClick={() => openDrawer("admin", r.adminIdx!)}>{r.adminName ?? r.adminLoginId ?? `#${r.adminIdx}`}</LinkText> : "본인") },
        { h: "행동", c: (r) => ACTION_LABEL[r.action] ?? r.action },
        { h: "내용", c: (r) => { const t = auditDetailText(r.detail, r.memo); return <span className="line-clamp-2 max-w-[260px] break-all text-[11.5px] text-muted-foreground" title={t}>{t || "-"}</span>; } },
      ]} />
    </DrawerFrame>
  );
}
