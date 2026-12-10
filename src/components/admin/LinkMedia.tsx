import { useRef, useState } from "react";
import { ImageOff, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { errorText } from "@/hooks/use-api";
import { isVideo, linksApi, mediaUrl, type CampaignLink, type MediaKind } from "@/services/links";

/**
 * 뿌리는 링크 광고 소재, 노출 화면(12/10).
 * MediaView: 이미지면 img, mp4 면 소리 없이 반복. 없으면 빈 칸.
 * MediaUpload: 고르면 바로 올림(jpg, png, gif, webp, mp4, 15MB 까지).
 * Lightbox: 크게 보기.
 */
export function MediaView({ link, kind, className = "", fit = "contain", onOpen }: { link: CampaignLink; kind: MediaKind; className?: string; fit?: "contain" | "cover"; onOpen?: () => void }) {
  const file = kind === "creative" ? link.creativeFile : link.shotFile;
  const src = mediaUrl(link.code, kind, file);
  const obj = fit === "cover" ? "object-cover object-top" : "object-contain";
  if (!src) {
    return (
      <div className={`flex flex-col items-center justify-center gap-1 bg-muted/60 text-[12px] text-muted-foreground ${className}`}>
        <ImageOff className="h-5 w-5" />
        {kind === "creative" ? "소재 없음" : "노출 화면 없음"}
      </div>
    );
  }
  const media = isVideo(file) ? (
    <video src={src} muted loop autoPlay playsInline className={`h-full w-full ${obj}`} />
  ) : (
    <img src={src} alt={kind === "creative" ? `${link.name} 광고 소재` : `${link.name} 노출 화면`} loading="lazy" className={`h-full w-full ${obj}`} />
  );
  return onOpen ? (
    <button
      type="button"
      className={`block overflow-hidden bg-muted/40 ${className}`}
      onClick={(e) => {
        e.stopPropagation();
        onOpen();
      }}
    >
      {media}
    </button>
  ) : (
    <div className={`overflow-hidden bg-muted/40 ${className}`}>{media}</div>
  );
}

export function MediaUpload({ code, kind, onDone, label }: { code: string; kind: MediaKind; onDone: (l: CampaignLink) => void; label?: string }) {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  return (
    <>
      <input
        ref={ref}
        type="file"
        accept="image/jpeg,image/png,image/gif,image/webp,video/mp4"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (!f) return;
          if (f.size > 15 * 1024 * 1024) return toast.error("15MB 까지 올릴 수 있어요.");
          setBusy(true);
          try {
            const l = await linksApi.uploadMedia(code, kind, f);
            toast.success(kind === "creative" ? "광고 소재를 올렸어요" : "노출 화면을 올렸어요");
            onDone(l);
          } catch (err) {
            toast.error(errorText(err));
          } finally {
            setBusy(false);
          }
        }}
      />
      <button
        type="button"
        disabled={busy}
        onClick={(e) => {
          e.stopPropagation();
          ref.current?.click();
        }}
        className="inline-flex items-center gap-1 rounded-md border bg-background px-2 py-1 text-[12px] font-medium hover:bg-muted disabled:opacity-50"
      >
        <Upload className="h-3.5 w-3.5" />
        {busy ? "올리는 중" : (label ?? (kind === "creative" ? "소재 올리기" : "노출 화면 올리기"))}
      </button>
    </>
  );
}

export function Lightbox({ link, kind, onClose }: { link: CampaignLink | null; kind: MediaKind; onClose: () => void }) {
  if (!link) return null;
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-6" onClick={onClose} role="dialog" aria-label="크게 보기">
      <button type="button" onClick={onClose} className="absolute right-4 top-4 rounded-full bg-white/10 p-2 text-white hover:bg-white/20" aria-label="닫기">
        <X className="h-5 w-5" />
      </button>
      <div className="flex max-h-full max-w-[min(960px,100%)] flex-col items-center gap-3" onClick={(e) => e.stopPropagation()}>
        <MediaView link={link} kind={kind} className="max-h-[80vh] w-auto rounded-lg [&_img]:max-h-[80vh] [&_video]:max-h-[80vh]" />
        <div className="text-center text-[13px] text-white/90">
          {link.name}, {kind === "creative" ? "광고 소재" : "노출 화면"}
        </div>
      </div>
    </div>
  );
}
