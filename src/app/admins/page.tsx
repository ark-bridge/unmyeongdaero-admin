import { useEffect, useState } from "react";
import { KeyRound, Lock, Pencil, Plus } from "lucide-react";
import { toast } from "sonner";
import AdminLayout from "@/components/admin/AdminLayout";
import { ConfirmDialog, CopyButton, DataTable, ErrorBox, PageHeader, StatusBadge, selectCls, type Column } from "@/components/admin/kit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useApi, errorText } from "@/hooks/use-api";
import { fmtDateTime, isSuperAdmin } from "@/lib/format";
import { asList } from "@/services/catalog";
import { openDrawer } from "@/lib/drawer-store";
import { ADMIN_STATUS, ROLE_LABEL, settingsApi, type AdminUser } from "@/services/settings";

/** 응답에서 임시 비밀번호 찾기(문자열 그대로 또는 {tempPassword}/{password}) */
function pickTempPassword(d: unknown): string | null {
  if (typeof d === "string" && d.length >= 6) return d;
  if (d && typeof d === "object") {
    const o = d as Record<string, unknown>;
    const v = o.tempPassword ?? o.temporaryPassword ?? o.password ?? o.newPassword;
    if (typeof v === "string") return v;
  }
  return null;
}

/** 10절 관리자 계정 - 최고관리자만 추가, 고치기, 비밀번호 초기화 */
export default function AdminsPage() {
  const { data, loading, error, reload } = useApi<unknown>("/admins");
  const superAdmin = isSuperAdmin();
  const [createOpen, setCreateOpen] = useState(false);
  const [edit, setEdit] = useState<AdminUser | null>(null);
  const [reset, setReset] = useState<AdminUser | null>(null);
  const [temp, setTemp] = useState<{ name: string; pw: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const rows = asList<AdminUser>(data);

  const doReset = async () => {
    if (!reset) return;
    setBusy(true);
    try {
      const r = await settingsApi.resetPassword(reset.adminIdx);
      const pw = pickTempPassword(r);
      toast.success("비밀번호를 초기화했어요");
      if (pw) setTemp({ name: reset.name ?? reset.loginId, pw });
      setReset(null);
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const columns: Column<AdminUser>[] = [
    { key: "id", header: "아이디", cell: (a) => <span className="font-medium">{a.loginId}</span> },
    { key: "name", header: "이름", cell: (a) => a.name ?? "-" },
    { key: "role", header: "권한", cell: (a) => <StatusBadge tone={a.role === "ROLE_SUPER_ADMIN" ? "primary" : "neutral"}>{ROLE_LABEL[String(a.role)] ?? a.role ?? "-"}</StatusBadge> },
    { key: "status", header: "상태", cell: (a) => { const s = ADMIN_STATUS[String(a.status)]; return s ? <StatusBadge tone={s.tone}>{s.label}</StatusBadge> : a.status ?? "-"; } },
    { key: "last", header: "마지막 로그인", cell: (a) => fmtDateTime(a.lastLoginAt) },
    { key: "reg", header: "만든 때", hideBelow: "md", cell: (a) => fmtDateTime(a.regDate) },
    ...(superAdmin ? [{
      key: "act", header: "", align: "right" as const, cell: (a: AdminUser) => (
        <div className="flex justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
          <Button size="sm" variant="outline" className="h-7" onClick={() => setEdit(a)}><Pencil className="mr-1 h-3.5 w-3.5" />고치기</Button>
          <Button size="sm" variant="ghost" className="h-7" onClick={() => setReset(a)}><KeyRound className="mr-1 h-3.5 w-3.5" />비밀번호 초기화</Button>
        </div>
      ),
    }] : []),
  ];

  return (
    <AdminLayout activeTab="admins">
      <PageHeader title="관리자 계정" count={rows.length} description="관리자를 추가하고 권한과 상태를 바꿔요. 모든 변경은 활동 기록에 남아요."
        actions={superAdmin ? <Button onClick={() => setCreateOpen(true)}><Plus className="mr-1 h-4 w-4" />관리자 추가</Button> : undefined} />
      {!superAdmin && (
        <div className="mb-3 flex items-center gap-2 rounded-lg border bg-muted/50 px-4 py-2.5 text-[13px] text-muted-foreground">
          <Lock className="h-4 w-4" />관리자 계정은 최고관리자만 바꿀 수 있어요.
        </div>
      )}
      <ErrorBox error={error} onRetry={reload} />
      <DataTable columns={columns} rows={rows} rowKey={(a) => a.adminIdx} onRowClick={(a) => openDrawer("admin", a.adminIdx, { fresh: true })} loading={loading} error={error ? "관리자 목록을 불러오지 못했어요." : null} empty="관리자가 없어요." />

      <CreateDialog open={createOpen} onClose={() => setCreateOpen(false)} onSaved={reload} onTemp={(name, pw) => setTemp({ name, pw })} />
      <EditDialog admin={edit} onClose={() => setEdit(null)} onSaved={reload} />
      <ConfirmDialog
        open={!!reset}
        onClose={() => setReset(null)}
        title="비밀번호를 초기화할까요?"
        description={`${reset?.name ?? reset?.loginId ?? ""} 님의 비밀번호가 임시 비밀번호로 바뀌어요. 지금 쓰던 비밀번호로는 못 들어와요.`}
        confirmText="초기화"
        danger
        busy={busy}
        onConfirm={doReset}
      />
      <Dialog open={!!temp} onOpenChange={(o: boolean) => !o && setTemp(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>임시 비밀번호</DialogTitle>
            <DialogDescription>{temp?.name} 님에게 전해 주세요. 이 창을 닫으면 다시 볼 수 없어요.</DialogDescription>
          </DialogHeader>
          <div className="flex items-center gap-2 rounded-lg border bg-muted/50 p-3">
            <code className="min-w-0 flex-1 break-all text-[15px] font-bold">{temp?.pw}</code>
            {temp && <CopyButton text={temp.pw} />}
          </div>
          <DialogFooter><Button onClick={() => setTemp(null)}>닫기</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
}

const label = "mb-1 block text-[12px] font-medium text-muted-foreground";

function CreateDialog({ open, onClose, onSaved, onTemp }: { open: boolean; onClose: () => void; onSaved: () => void; onTemp: (name: string, pw: string) => void }) {
  const [f, setF] = useState({ loginId: "", name: "", role: "ROLE_ADMIN", password: "" });
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) setF({ loginId: "", name: "", role: "ROLE_ADMIN", password: "" }); }, [open]);
  const ok = /^[A-Za-z0-9_.-]{4,30}$/.test(f.loginId) && f.name.trim() && (f.password === "" || f.password.length >= 10);
  const save = async () => {
    setBusy(true);
    try {
      const r = await settingsApi.createAdmin({ ...f, name: f.name.trim(), password: f.password || undefined });
      const pw = pickTempPassword(r);
      if (pw) onTemp(f.name.trim() || f.loginId, pw);
      toast.success("관리자를 추가했어요");
      onSaved();
      onClose();
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog open={open} onOpenChange={(o: boolean) => !o && !busy && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>관리자 추가</DialogTitle>
          <DialogDescription>처음 비밀번호를 비우면 임시 비밀번호를 만들어 줘요. 받은 사람이 로그인 뒤 바꾸게 해 주세요.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div><label className={label}>아이디 (영문, 숫자 4자 이상)</label><Input value={f.loginId} onChange={(e) => setF({ ...f, loginId: e.target.value.trim() })} autoComplete="off" /></div>
          <div><label className={label}>이름</label><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></div>
          <div>
            <label className={label}>권한</label>
            <select className={`${selectCls} w-full`} value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}>
              <option value="ROLE_ADMIN">관리자</option>
              <option value="ROLE_SUPER_ADMIN">최고관리자</option>
            </select>
          </div>
          <div><label className={label}>처음 비밀번호 (10자 이상, 비우면 임시 비밀번호를 만들어 줘요)</label><Input type="password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} autoComplete="new-password" /></div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={busy}>취소</Button>
          <Button onClick={save} disabled={!ok || busy}>{busy ? "추가 중…" : "추가"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function EditDialog({ admin, onClose, onSaved }: { admin: AdminUser | null; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({ name: "", role: "ROLE_ADMIN", status: "ACTIVE" });
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (admin) setF({ name: admin.name ?? "", role: admin.role ?? "ROLE_ADMIN", status: admin.status ?? "ACTIVE" }); }, [admin]);
  const save = async () => {
    if (!admin) return;
    setBusy(true);
    try {
      await settingsApi.updateAdmin(admin.adminIdx, { ...f, name: f.name.trim() });
      toast.success("고쳤어요");
      onSaved();
      onClose();
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setBusy(false);
    }
  };
  const statuses = Array.from(new Set(["ACTIVE", "LOCKED", "DELETED", f.status]));
  return (
    <Dialog open={!!admin} onOpenChange={(o: boolean) => !o && !busy && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{admin?.loginId} 고치기</DialogTitle>
          <DialogDescription>잠그면 그 관리자는 로그인할 수 없어요.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div><label className={label}>이름</label><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></div>
          <div>
            <label className={label}>권한</label>
            <select className={`${selectCls} w-full`} value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}>
              <option value="ROLE_ADMIN">관리자</option>
              <option value="ROLE_SUPER_ADMIN">최고관리자</option>
            </select>
          </div>
          <div>
            <label className={label}>상태</label>
            <select className={`${selectCls} w-full`} value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}>
              {statuses.map((s) => <option key={s} value={s}>{ADMIN_STATUS[s]?.label ?? s}</option>)}
            </select>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={busy}>취소</Button>
          <Button onClick={save} disabled={busy || !f.name.trim()}>{busy ? "저장 중…" : "저장"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
