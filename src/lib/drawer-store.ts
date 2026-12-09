import { useSyncExternalStore } from "react";

/**
 * 오른쪽 서랍 한 벌을 모든 화면이 같이 쓴다.
 * 서랍 안에서 다른 것을 누르면 위에 쌓이고(뒤로 단추로 돌아감), 닫으면 다 닫힌다.
 * 예: 주문 서랍에서 회원 누르기 → 회원 서랍, 링크 성과의 결제 목록 → 주문 서랍.
 */
export type DrawerKind = "user" | "order" | "link" | "share" | "reading" | "product" | "inquiry" | "coupon" | "review" | "admin" | "freeroom";
export interface DrawerItem { kind: DrawerKind; id: string }

let stack: DrawerItem[] = [];
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function openDrawer(kind: DrawerKind, id: string | number, opts?: { fresh?: boolean }) {
  const item = { kind, id: String(id) };
  const top = stack[stack.length - 1];
  if (top && top.kind === item.kind && top.id === item.id) return;
  stack = opts?.fresh ? [item] : [...stack, item].slice(-8);
  emit();
}
export function backDrawer() {
  stack = stack.slice(0, -1);
  emit();
}
export function closeDrawers() {
  stack = [];
  emit();
}
/** 서랍 안에서 무언가 바꾼 뒤 목록 화면이 다시 부르도록 */
export const DRAWER_CHANGED = "admin:drawer-changed";
export function notifyChanged() {
  window.dispatchEvent(new Event(DRAWER_CHANGED));
}

export function useDrawerStack(): DrawerItem[] {
  return useSyncExternalStore(
    (l) => { listeners.add(l); return () => { listeners.delete(l); }; },
    () => stack,
    () => stack,
  );
}
