import { useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { adminFetch } from "@/utils/api";
import { errorText } from "@/hooks/use-api";

/** 내 비밀번호 바꾸기 - POST /admins/me/password {current, next} (10자 이상) */
export default function MyPasswordDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [cur, setCur] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const ok = cur.length > 0 && next.length >= 10 && next === again;

  const save = async () => {
    setBusy(true);
    setErr(null);
    try {
      await adminFetch("/admins/me/password", { method: "POST", body: { current: cur, next } });
      toast.success("비밀번호를 바꿨어요");
      setCur(""); setNext(""); setAgain("");
      onClose();
    } catch (e) {
      setErr(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o: boolean) => !o && !busy && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>내 비밀번호 바꾸기</DialogTitle>
          <DialogDescription>새 비밀번호는 10자 이상이어야 해요.</DialogDescription>
        </DialogHeader>
        <div className="space-y-2.5">
          <Input type="password" autoComplete="current-password" placeholder="지금 비밀번호" value={cur} onChange={(e) => setCur(e.target.value)} />
          <Input type="password" autoComplete="new-password" placeholder="새 비밀번호 (10자 이상)" value={next} onChange={(e) => setNext(e.target.value)} />
          <Input type="password" autoComplete="new-password" placeholder="새 비밀번호 한 번 더" value={again} onChange={(e) => setAgain(e.target.value)} />
          {again && next !== again && <p className="text-[12px] text-destructive">새 비밀번호가 서로 달라요.</p>}
          {err && <p className="rounded-md bg-destructive/10 px-3 py-2 text-[12.5px] text-destructive">{err}</p>}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={busy}>취소</Button>
          <Button onClick={save} disabled={!ok || busy}>{busy ? "바꾸는 중…" : "바꾸기"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
