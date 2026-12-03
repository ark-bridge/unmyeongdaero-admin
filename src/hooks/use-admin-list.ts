import { useCallback, useEffect, useRef, useState } from "react";
import { adminFetch } from "@/utils/api";
import { errorText } from "@/hooks/use-api";

/** 다양한 목록 응답 형태 수용 */
type ListResp<T> =
  | T[]
  | { content: T[]; totalElements?: number; totalPages?: number }
  | { items: T[]; total?: number; size?: number };

export interface AdminListState<T> {
  items: T[];
  total: number;
  totalPages: number;
  page: number;
  loading: boolean;
  error: string | null;
  setPage: (p: number) => void;
  reload: () => void;
}

type Query = Record<string, string | number | undefined | null>;

function buildQs(query: Query): string {
  const usp = new URLSearchParams();
  Object.entries(query).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== "") usp.append(k, String(v));
  });
  const s = usp.toString();
  return s ? `?${s}` : "";
}

/**
 * 관리자 리스트 조회 훅 (페이지네이션).
 * - path: adminUrl 뒤 경로 (예: "/users")
 * - query: 필터/페이지 파라미터 (page 는 훅이 주입)
 * - 응답 data 가 배열이면 단일 페이지로, PageResp 형태면 그대로 사용.
 * deps 가 바뀌면 0페이지로 리셋 후 재조회.
 * - initialPage: 처음 열 쪽(0-base) — 주소에 적어 둔 쪽으로 돌아올 때. 처음 한 번만 쓴다.
 */
export function useAdminList<T = unknown>(
  path: string,
  query: Query,
  deps: unknown[],
  initialPage = 0,
): AdminListState<T> {
  const [items, setItems] = useState<T[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [page, setPage] = useState(initialPage);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const firstPageEffect = useRef(true);
  const firstDepsEffect = useRef(true);

  const load = useCallback(
    async (p: number) => {
      setLoading(true);
      setError(null);
      try {
        // 내부 page 상태는 0-base(Pager 표시는 p+1) 이지만, 서버/AdminPage 계약은 1-base.
        // curationApi 등 다른 서비스와 동일하게 요청은 1-base 로 보낸다.
        const data = await adminFetch<ListResp<T>>(`${path}${buildQs({ ...query, page: p + 1 })}`);
        if (Array.isArray(data)) {
          setItems(data);
          setTotal(data.length);
          setTotalPages(1);
        } else if ("items" in data) {
          const size = data.size ?? query.size ?? data.items.length ?? 1;
          setItems(data.items ?? []);
          setTotal(data.total ?? data.items.length ?? 0);
          setTotalPages(Math.max(1, Math.ceil((data.total ?? 0) / Number(size || 1))));
        } else {
          setItems(data.content ?? []);
          setTotal(data.totalElements ?? data.content?.length ?? 0);
          setTotalPages(data.totalPages ?? 1);
        }
      } catch (e) {
        setItems([]);
        setTotal(0);
        setTotalPages(0);
        setError(errorText(e));
      } finally {
        setLoading(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [path, ...deps],
  );

  // 필터/tick 변경 → 0페이지 로드 (page 가 0 이 아니면 setPage(0) 이 page 이펙트를 태움)
  useEffect(() => {
    // 처음엔 initialPage 를 그대로 연다
    if (firstDepsEffect.current) {
      firstDepsEffect.current = false;
      load(page);
      return;
    }
    if (page !== 0) {
      setPage(0);
    } else {
      load(0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tick, ...deps]);

  // 페이지 변경 → 로드 (첫 마운트 중복 방지)
  useEffect(() => {
    if (firstPageEffect.current) {
      firstPageEffect.current = false;
      return;
    }
    load(page);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page]);

  return {
    items,
    total,
    totalPages,
    page,
    loading,
    error,
    setPage,
    reload: () => setTick((t) => t + 1),
  };
}
