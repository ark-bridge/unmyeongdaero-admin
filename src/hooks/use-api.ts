import { useCallback, useEffect, useRef, useState } from "react";
import { adminFetch, AdminApiError } from "@/utils/api";

/** 한 번 불러오는 GET - path 가 null 이면 부르지 않는다. 바뀌면 다시 부른다. */
export function useApi<T>(path: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const seq = useRef(0);

  useEffect(() => {
    if (!path) { setData(null); setError(null); return; }
    const my = ++seq.current;
    setLoading(true);
    setError(null);
    adminFetch<T>(path)
      .then((d) => { if (my === seq.current) setData(d); })
      .catch((e) => { if (my === seq.current) { setData(null); setError(errorText(e)); } })
      .finally(() => { if (my === seq.current) setLoading(false); });
  }, [path, tick]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { data, loading, error, reload, setData };
}

/** 오류를 사람 말로 - 서버가 아직 없거나 그 기능이 아직 없을 때를 구분한다 */
export function errorText(e: unknown): string {
  if (e instanceof AdminApiError) {
    if (e.code === 404 || e.code === 405) return "아직 서버에 이 기능이 없어요. (관리자 API 준비 중)";
    return e.message;
  }
  if (e instanceof Error) {
    if (/해석하지 못했|Failed to fetch|NetworkError/i.test(e.message)) return "관리자 서버에 닿지 못했어요. 서버가 켜져 있는지, 이 기능이 만들어졌는지 확인해 주세요.";
    return e.message;
  }
  return "불러오지 못했어요.";
}
