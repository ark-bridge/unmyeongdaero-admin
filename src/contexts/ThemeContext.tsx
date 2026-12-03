'use client'

import React, { ReactNode } from 'react';

/**
 * 테마 — 2026-09-22 결정: 라이트 단일. 다크모드·전환 제거.
 * 레거시 화면이 useTheme()/useCardCls().dark 를 참조하므로 시그니처만 남긴다(항상 light, toggle 은 no-op).
 */
type Theme = 'light';

export function ThemeProvider({ children }: { children: ReactNode }) {
  if (typeof document !== 'undefined') document.documentElement.classList.remove('dark');
  return <>{children}</>;
}

export function useTheme(): { theme: Theme; toggleTheme: () => void } {
  return { theme: 'light', toggleTheme: () => {} };
}
