import { adminFetch } from "@/utils/api";
import { qs } from "@/lib/format";

export interface DayNums { visitors: number; signups: number; orders: number; payers: number; revenue: number }
export interface Dashboard {
  today: DayNums;
  prev: DayNums;
  daily: { date: string; visitors: number; signups: number; orders: number; revenue: number }[];
  topProducts: { slug: string; name: string; orders: number; revenue: number }[];
  topSources: { source: string; visitors: number; payers: number; revenue: number }[];
  funnel: { key: string; label: string; count: number }[];
}

export const dashboardApi = {
  path: (from: string, to: string, includeTest?: boolean) => `/dashboard${qs({ from, to, includeTest })}`,
  get: (from: string, to: string) => adminFetch<Dashboard>(`/dashboard${qs({ from, to })}`),
};
