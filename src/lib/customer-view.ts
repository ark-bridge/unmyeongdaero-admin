import { toast } from "sonner";
import { readingsApi } from "@/services/readings";
import { errorText } from "@/hooks/use-api";

/** 손님 앞쪽 /r/admin-view 와 주고받는 말(sajutalktalk components/product/AdminResultView.tsx 와 같게) */
const READY = "udr-admin-view-ready";
const DATA = "udr-admin-view";

/** 손님 앞쪽 주소 - VITE_SITE_URL 이 있으면 그것, 없으면 개발은 로컬 3010, 배포는 운영 */
export const SITE_URL = ((import.meta.env.VITE_SITE_URL as string | undefined) || (import.meta.env.DEV ? "http://localhost:3010" : "https://www.unmyeongdaero.co.kr")).replace(/\/$/, "");

/**
 * 결과지를 손님 화면 그대로 보기 - 새 창으로 손님 앞쪽 /r/admin-view 를 열고(팝업 막힘을 피하려고 누른 즉시),
 * 관리자 API GET /readings/{id}/customer-view 로 받은 {result, item, viewKey} 를 그 창이 "준비됐다"고 하면 넘긴다.
 * 받는 쪽은 손님 앞쪽 출처에서 온 READY 만, 보내는 쪽은 손님 앞쪽 출처로만.
 */
export async function openCustomerView(readingId: string | number) {
  const target = new URL(SITE_URL).origin;
  const win = window.open(`${SITE_URL}/r/admin-view`, "_blank");
  if (!win) {
    toast.error("새 창이 막혔어요. 브라우저에서 팝업을 허용해 주세요.");
    return;
  }
  let data: unknown;
  try {
    data = await readingsApi.customerView(readingId);
  } catch (e) {
    win.close();
    toast.error(errorText(e));
    return;
  }
  const send = () => win.postMessage({ type: DATA, data }, target);
  const onMsg = (e: MessageEvent) => {
    if (e.origin !== target || e.source !== win) return;
    if ((e.data as { type?: string } | null)?.type === READY) send();
  };
  window.addEventListener("message", onMsg);
  // 창이 먼저 준비돼 READY 를 이미 보냈을 수 있다 - 한 번 바로 보내 본다(아직 안 떴으면 브라우저가 버린다)
  try {
    send();
  } catch {
    // 아직 다른 출처로 넘어가기 전(about:blank)이면 출처가 달라 버려진다
  }
  // 창이 닫히면(또는 30분 뒤) 듣기를 멈춘다. 다시 불러도(새로 고침) 그동안은 다시 넘긴다
  const started = Date.now();
  const t = window.setInterval(() => {
    if (win.closed || Date.now() - started > 30 * 60 * 1000) {
      window.removeEventListener("message", onMsg);
      window.clearInterval(t);
    }
  }, 2000);
}
