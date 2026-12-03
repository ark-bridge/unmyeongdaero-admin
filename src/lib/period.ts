import { useEffect, useState } from "react";
import { addDays, todayKST } from "@/lib/format";
import type { PeriodPreset } from "@/components/admin/charts";

/**
 * 모든 통계 화면이 같이 쓰는 기간(오늘, 7일, 30일, 직접).
 * 한 화면에서 고르면 다른 화면으로 가도 그대로다(이 탭 안에서만 기억, sessionStorage).
 */
/** test: 테스트 계정의 가입, 주문도 셀지(서버 includeTest=1). 기본은 뺀다. */
export interface Period { preset: PeriodPreset; from: string; to: string; test?: boolean }

const KEY = "admin-period";
const listeners = new Set<(p: Period) => void>();

function fresh(preset: PeriodPreset, from?: string, to?: string): Period {
  const today = todayKST();
  if (preset === "custom" && from && to) return { preset, from, to };
  const n = preset === "custom" ? 7 : Number(preset);
  return { preset, from: addDays(today, -(n - 1)), to: today };
}

function read(): Period {
  try {
    const v = JSON.parse(sessionStorage.getItem(KEY) || "null") as Period | null;
    if (v && v.preset) return v.preset === "custom" ? v : { ...fresh(v.preset), test: v.test }; // 날짜가 바뀌었으면 다시 계산
  } catch { /* 기본값 */ }
  return fresh("7");
}

export function setPeriod(p: Period) {
  try { sessionStorage.setItem(KEY, JSON.stringify(p)); } catch { /* 기억 못 해도 됨 */ }
  listeners.forEach((l) => l(p));
}

export function usePeriod(): [Period, (p: Period) => void] {
  const [p, setP] = useState<Period>(read);
  useEffect(() => {
    listeners.add(setP);
    return () => { listeners.delete(setP); };
  }, []);
  return [p, setPeriod];
}

/** 기간 글자 - "12/1 ~ 12/7 (7일)" */
export function periodLabel(p: Period) {
  const days = Math.round((new Date(`${p.to}T00:00:00Z`).getTime() - new Date(`${p.from}T00:00:00Z`).getTime()) / 86400000) + 1;
  const md = (d: string) => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;
  return p.from === p.to ? `${md(p.from)} 하루` : `${md(p.from)} ~ ${md(p.to)} (${days}일)`;
}
