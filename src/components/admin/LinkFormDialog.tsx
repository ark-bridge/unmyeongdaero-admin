import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { CopyButton } from "@/components/admin/kit";
import { cn } from "@/components/ui/utils";
import { errorText } from "@/hooks/use-api";
import { CHANNELS, goUrl, landingPreview, linksApi, type CampaignLink, type LinkForm } from "@/services/links";

const EMPTY: LinkForm = { name: "", channel: "instagram", targetPath: "/", utmSource: "instagram", utmMedium: "social", utmCampaign: "", utmContent: "", memo: "", code: "" };

/** 자주 쓰는 도착 화면 */
const TARGETS = [
  { path: "/", label: "홈" },
  { path: "/love", label: "연애 방" },
  { path: "/oneline", label: "한마디 방" },
  { path: "/four-cut", label: "네컷 방" },
];

/** 뿌리는 링크 만들기 / 고치기. 만들면 복사할 수 있는 최종 주소를 바로 보여 준다. */
export default function LinkFormDialog({ open, onClose, edit, onSaved }: { open: boolean; onClose: () => void; edit?: CampaignLink | null; onSaved?: (l: CampaignLink) => void }) {
  const [f, setF] = useState<LinkForm>(EMPTY);
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState<CampaignLink | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setCreated(null);
    setErr(null);
    setF(edit ? {
      name: edit.name ?? "", channel: edit.channel ?? "etc", targetPath: edit.targetPath ?? "/",
      utmSource: edit.utmSource ?? "", utmMedium: edit.utmMedium ?? "", utmCampaign: edit.utmCampaign ?? "", utmContent: edit.utmContent ?? "",
      memo: edit.memo ?? "", code: edit.code,
    } : EMPTY);
  }, [open, edit]);

  const set = <K extends keyof LinkForm>(k: K, v: LinkForm[K]) => setF((p) => ({ ...p, [k]: v }));
  const pickChannel = (v: string) => {
    const c = CHANNELS.find((x) => x.value === v);
    setF((p) => ({ ...p, channel: v, utmSource: c?.source ?? p.utmSource, utmMedium: c?.medium ?? p.utmMedium }));
  };
  const codeOk = !f.code || /^[A-Za-z0-9_-]{6,12}$/.test(f.code);
  const ok = f.name.trim().length > 0 && f.targetPath.trim().startsWith("/") && codeOk;

  const save = async () => {
    setBusy(true);
    setErr(null);
    try {
      const body = { ...f, name: f.name.trim(), targetPath: f.targetPath.trim(), utmCampaign: f.utmCampaign.trim(), utmContent: f.utmContent.trim() };
      if (edit) {
        const r = await linksApi.update(edit.code, body);
        toast.success("링크를 고쳤어요");
        onSaved?.({ ...edit, ...body, ...(r ?? {}) } as CampaignLink);
        onClose();
      } else {
        const r = await linksApi.create(body);
        toast.success("링크를 만들었어요");
        setCreated(r);
        onSaved?.(r);
      }
    } catch (e) {
      setErr(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const label = "mb-1 block text-[12px] font-medium text-muted-foreground";

  return (
    <Dialog open={open} onOpenChange={(o: boolean) => !o && !busy && onClose()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{created ? "링크가 만들어졌어요" : edit ? "링크 고치기" : "뿌리는 링크 만들기"}</DialogTitle>
          <DialogDescription>
            {created ? "아래 주소를 복사해서 뿌리세요. 이 주소로 들어온 사람은 결제까지 따로 셉니다." : "이 주소로 들어온 사람이 어디까지 가서 결제했는지 링크별로 셉니다. utm 을 나중에 바꿔도 링크별 숫자는 그대로예요."}
          </DialogDescription>
        </DialogHeader>

        {created ? (
          <div className="space-y-3">
            <div className="rounded-xl border-2 border-primary/30 bg-primary/[0.04] p-4">
              <div className="mb-1 text-[12px] text-muted-foreground">뿌릴 주소</div>
              <div className="flex items-center gap-2">
                <code className="min-w-0 flex-1 break-all text-[15px] font-bold text-gold">{created.url ?? goUrl(created.code)}</code>
                <CopyButton text={created.url ?? goUrl(created.code)} className="h-9 px-3 text-[13px]" />
              </div>
            </div>
            <div className="rounded-lg bg-muted px-3 py-2 text-[12px] text-muted-foreground">
              누르면 이리로 가요: <span className="break-all text-foreground">{landingPreview(created, created.code)}</span>
            </div>
            <DialogFooter>
              <Button onClick={onClose}>닫기</Button>
            </DialogFooter>
          </div>
        ) : (
          <div className="space-y-4">
            <div>
              <label className={label}>이름 (관리용) *</label>
              <Input value={f.name} onChange={(e) => set("name", e.target.value)} placeholder="예: 12월 인스타 릴스 연애운" />
            </div>
            <div>
              <label className={label}>뿌릴 곳</label>
              <div className="flex flex-wrap gap-1.5">
                {CHANNELS.map((c) => (
                  <button key={c.value} type="button" onClick={() => pickChannel(c.value)}
                    className={cn("h-8 rounded-full border px-3 text-[12.5px]", f.channel === c.value ? "border-primary bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:bg-muted")}>
                    {c.label}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className={label}>도착 화면 *</label>
              <div className="mb-1.5 flex flex-wrap gap-1.5">
                {TARGETS.map((t) => (
                  <button key={t.path} type="button" onClick={() => set("targetPath", t.path)}
                    className={cn("h-7 rounded-md border px-2.5 text-[12px]", f.targetPath === t.path ? "border-primary text-gold" : "bg-card text-muted-foreground hover:bg-muted")}>
                    {t.label} <span className="opacity-60">{t.path}</span>
                  </button>
                ))}
              </div>
              <Input value={f.targetPath} onChange={(e) => set("targetPath", e.target.value)} placeholder="/love" />
              {!f.targetPath.startsWith("/") && <p className="mt-1 text-[12px] text-destructive">/ 로 시작하는 우리 사이트 안 주소만 돼요.</p>}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><label className={label}>utm_source (유입처)</label><Input value={f.utmSource} onChange={(e) => set("utmSource", e.target.value)} /></div>
              <div><label className={label}>utm_medium (매체)</label><Input value={f.utmMedium} onChange={(e) => set("utmMedium", e.target.value)} /></div>
              <div><label className={label}>utm_campaign (캠페인)</label><Input value={f.utmCampaign} onChange={(e) => set("utmCampaign", e.target.value)} placeholder="예: 2612_love" /></div>
              <div><label className={label}>utm_content (소재)</label><Input value={f.utmContent} onChange={(e) => set("utmContent", e.target.value)} placeholder="예: reel_a" /></div>
            </div>
            {!edit && (
              <div>
                <label className={label}>짧은 코드 (비우면 서버가 8자로 만들어요)</label>
                <Input value={f.code} onChange={(e) => set("code", e.target.value.trim())} placeholder="영문, 숫자 6~12자" />
                {!codeOk && <p className="mt-1 text-[12px] text-destructive">영문, 숫자, -, _ 로 6~12자만 돼요.</p>}
              </div>
            )}
            <div>
              <label className={label}>메모</label>
              <Textarea value={f.memo} onChange={(e) => set("memo", e.target.value)} rows={2} placeholder="누가 어디에 올렸는지 등" />
            </div>

            <div className="rounded-lg border bg-muted/40 px-3 py-2.5 text-[12px]">
              <div className="mb-1 text-muted-foreground">뿌릴 주소</div>
              <div className="flex items-center gap-2">
                <code className="min-w-0 flex-1 break-all text-[13px] font-semibold text-gold">{goUrl(f.code || (edit?.code ?? "{만들면 생김}"))}</code>
                {(edit?.code || f.code) && <CopyButton text={goUrl(edit?.code ?? f.code ?? "")} />}
              </div>
              <div className="mt-1.5 text-muted-foreground">누르면 이리로 가요: <span className="break-all text-foreground">{landingPreview(f, edit?.code ?? f.code ?? "")}</span></div>
            </div>

            {err && <p className="rounded-md bg-destructive/10 px-3 py-2 text-[12.5px] text-destructive">{err}</p>}

            <DialogFooter>
              <Button variant="outline" onClick={onClose} disabled={busy}>취소</Button>
              <Button onClick={save} disabled={!ok || busy}>{busy ? "저장 중…" : edit ? "고치기" : "링크 만들기"}</Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
