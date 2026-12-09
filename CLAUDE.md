# CLAUDE.md

운명대로(unmyeongdaero.co.kr) 관리자 웹. 운명대로 앱(`D:\workspace\sajutalktalk`)과 같은 DB 를 쓰는
**관리자 API**(`D:\workspace\saju-backend\saju-admin-api`)를 부른다. 화면과 API 의 약속은
`D:\workspace\saju-backend\docs\admin-api.md` 하나뿐이다. 끝의 "바뀐 것" 절을 먼저 읽고, 고칠 일이 생기면 거기에 적는다
(백엔드 코드는 이 저장소에서 고치지 않는다).

레이아웃(사이드바, 상단 바, 표, 오른쪽 서랍, 통계 칸)은 다른 관리자 프로젝트(`D:\workspace\sajumong-admin`)를 그대로 가져와
운명대로 파랑으로 바꿨다. 화면 문구는 쉬운 한국어, "·" 와 "—" 금지(쉼표, 줄바꿈, 필요하면 "-"), 예전 브랜드 이름 금지.

## 명령어

```bash
npm install
npm run dev     # vite → http://localhost:3002 (앱 3000 과 분리)
npm run build   # vite build → build/ (검증은 이것. tsc 는 components/ui 의 버전 붙은 import 때문에 오류가 나지만 무시)
```

API 를 같이 띄우려면 `saju-backend` 의 `run-local.bat`(관리자 API 는 8287). 첫 로그인 정보는 `saju-backend/data/admin-first-login.txt`
(커밋, 보고에 쓰지 말 것). 로그인 뒤 오른쪽 위 이름 단추로 비밀번호를 바꾼다.

## 백엔드 연동

- 모든 호출은 상대경로 `/api/admin/*`. 개발은 vite proxy → `http://localhost:8287/client/v1/api/admin/*`.
  proxy 가 브라우저의 `Origin` 헤더를 떼서 보낸다(안 떼면 API 가 "Invalid CORS request" 로 거절).
- 배포(아직 안 함): `vercel.json` 에 `/api/admin/:path*` → 관리자 API 서버 rewrite 를 더해야 한다. 그때 API 쪽 CORS 도 확인.
- 응답 `{ code, message, data }`, 성공 `code === 100`. `src/utils/api.ts` 의 `adminFetch`(821/856 이면 `/auth/refresh` 한 번 후 로그인 화면으로).
- 로그인: `POST /auth/login {loginId, password}` → httpOnly 쿠키 `adminAccessToken`/`adminRefreshToken`. 로그인 여부는 localStorage `admin-authed`.
- 목록 `AdminPage {total, page(1부터), size, items}` 는 `useAdminList`(화면 page 는 0부터), 한 번 부르는 GET 은 `useApi`(`src/hooks/use-api.ts`).
  `errorText` 가 "서버에 이 기능이 없음(404)", "서버에 닿지 못함" 을 사람 말로 바꾼다.
- 통계 GET 은 테스트 계정을 기본으로 뺀다. 기간 고르기 옆 "테스트 계정 포함" 을 켜면 `includeTest=1` 을 보낸다.
- 권한: ROLE_ADMIN / ROLE_SUPER_ADMIN. 설정 변경, 관리자 계정은 최고관리자만(`isSuperAdmin()`).

## 구조

- 라우터 없음: `src/App.tsx` 의 `PAGES` (경로 → 화면). 메뉴 `src/lib/menu.ts` (그룹, 아이콘, 문서 절 번호).
- 화면 `src/app/<메뉴>/page.tsx`, API 타입과 호출 `src/services/<도메인>.ts`.
- 공용 부품 `src/components/admin/kit.tsx`
  (PageHeader, StatTile, FilterChips, SearchInput, DataTable, DetailDrawer, Section, Field, ConfirmDialog, StatusBadge,
  ErrorBox, Panel, EmptyBox, CopyButton, Delta, MiniStats, DrawerTabs, useDebounced).
- 추적 부품 `src/components/admin/track-kit.tsx`: `FunnelBars`(단계 막대, 처음 대비 %, 앞 단계 대비 남은 %, 가장 많이 빠지는 단계 빨강),
  `StepCell`(표 칸 숫자 + 앞 단계 대비 %), `AttrBlock`(처음/마지막 들어온 길), `PeriodBar`(공통 기간 + 테스트 계정 포함 + 새로고침).
- 기간은 모든 통계 화면이 같이 쓴다: `src/lib/period.ts` 의 `usePeriod()` (오늘, 7일, 30일, 직접. 탭 안에서 기억).
- 차트는 라이브러리 없이 `src/components/admin/charts.tsx`(BarTrend, LineTrend, HBarList, SplitBar, PeriodPicker).
- 상세는 오른쪽 서랍 한 벌을 모든 화면이 같이 쓴다: `openDrawer(kind, id)` (`src/lib/drawer-store.ts`),
  `DrawerHost`(`src/components/admin/drawer-host.tsx`, App 에 한 번). kind = user, order, link, share, reading.
  서랍 안에서 다른 것을 누르면 위에 쌓이고 "뒤로" 단추로 돌아간다. 목록에서 열 때는 `{ fresh: true }`.
  서랍에서 무언가 바꾸면 `notifyChanged()` → 목록 화면은 `DRAWER_CHANGED` 이벤트를 듣고 다시 부른다.
- 서랍: `drawers/UserDrawer`(기본, 주문, 결과지, 후기, 로그인, 공유, 쿠폰, 관리 기록, 정지/해제),
  `OrderDrawer`(항목, 결제사(엠투넷 TID, 취소 가능 기한 = 결제 +7일), 엠투넷 알림, 쿠폰, 들어온 길, 결과지, 환불: 전액/상품 골라, 사유, 마지막 확인), `LinkDrawer`(주소 복사, 멈춤/켜기, 고치기, 기간 숫자, 퍼널, 날짜별, 결제 목록),
  `ShareDrawer`, `ReadingDrawer`(장 목록, 실패/일부만 됨 다시 시도). 링크 만들기/고치기는 `LinkFormDialog`.
- 색은 토큰만(`bg-primary` 파랑 #1d3a94 + `text-primary-foreground` 흰색). 흰 바탕 강조 글자는 `text-gold`(값은 파랑).

## 메뉴 (18, 문서 절 번호)

- 홈: 대시보드(2)
- 추적: 단계 퍼널(3-1), 방 안 단계(3-2), 유입 경로(3-3), 한 사람 여정(3-4)
- 링크: 뿌리는 링크(4, 최종 주소 `https://www.unmyeongdaero.co.kr/go/{code}`), 공유 링크 성과(5, 공유한 사람 순위 탭)
- 회원과 결제: 회원(6), 결제(7), 풀이 결과지(8), 1:1 문의(9-1, 목록 + 오른쪽 서랍에서 답변 쓰기, 고치기, 닫기)
- 엠투넷: 결제 알림(/app/m2net/events, 원문 보기, [다시 처리]), 연결 상태(/app/m2net/status, 키는 있음/없음만). 약속은 `saju-backend/docs/m2net-pay-contract.md` 관리자 API 절
- 상품과 운영: 상품, 쿠폰, 후기, 무료 방 통계(9)
- 설정: 운영 설정, 관리자 계정, 관리자 활동 기록(10)

## 화면 점검

헤드리스 크롬(`--headless=new --mute-audio`)으로 캡처하고 끝나면 꼭 닫는다. 캡처는 `docs/shots/`.
GitHub push, Vercel 배포는 사용자가 시킬 때만. 그 전엔 로컬 커밋까지.
