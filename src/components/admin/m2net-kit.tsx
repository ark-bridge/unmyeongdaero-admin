import { useCallback, useEffect, useState } from "react";
import { PlugZap } from "lucide-react";
import { navigate } from "@/lib/nav";
import { m2netApi, type M2netStatus } from "@/services/m2net";

/** 엠투넷 연결 상태 - 화면마다 위에 한 번 불러 쓴다. 못 불러오면 status 는 null, error 에 까닭 */
export function useM2netStatus() {
  const [status, setStatus] = useState<M2netStatus | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [loading, setLoading] = useState(false);
  const load = useCallback(() => {
    setLoading(true);
    m2netApi.status()
      .then((s) => { setStatus(s); setError(null); })
      .catch((e) => { setStatus(null); setError(e); })
      .finally(() => setLoading(false));
  }, []);
  useEffect(() => { load(); }, [load]);
  return { status, error, loading, reload: load };
}

/** 키가 다 있는지(값은 모른다, 있음/없음만) */
export const m2netReady = (s: M2netStatus) => !!(s.cpid && s.apiKey && s.payKey && s.baseUrl && s.payBaseUrl);

/**
 * 엠투넷이 꺼져 있으면 "지금은 가짜 결제 모드" 안내. 켜져 있는데 빠진 설정이 있으면 그것도 알린다.
 * 켜져 있고 다 갖춰졌거나, 상태를 못 불러오면(서버에 아직 기능 없음 등) 아무것도 안 그린다.
 */
export function M2netModeBanner({ status, link = true }: { status: M2netStatus | null; link?: boolean }) {
  if (!status) return null;
  if (status.enabled && m2netReady(status)) return null;
  return (
    <div className="mb-4 flex items-start gap-2 rounded-lg border border-warning/40 bg-warning/10 px-3 py-2.5 text-[13px] text-warning">
      <PlugZap className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="space-y-0.5">
        <b>{status.enabled ? "엠투넷 연결 설정이 덜 됐어요" : "지금은 가짜 결제 모드"}</b>
        <p className="text-foreground/80">
          {status.enabled
            ? "엠투넷은 켜졌는데 빠진 키나 주소가 있어요. 손님 결제가 실패할 수 있어요."
            : "엠투넷이 꺼져 있어 손님 결제는 돈이 오가지 않는 가짜 결제로 처리돼요. 지난 기록은 그대로 볼 수 있어요."}
          {link && <button type="button" className="ml-1.5 font-semibold text-gold hover:underline" onClick={() => navigate("/app/m2net/status")}>연결 상태 보기</button>}
        </p>
      </div>
    </div>
  );
}
