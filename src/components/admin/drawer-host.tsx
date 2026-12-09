import { useEffect, type ReactNode } from "react";
import { ChevronLeft } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { backDrawer, closeDrawers, useDrawerStack } from "@/lib/drawer-store";
import UserDrawer from "@/components/admin/drawers/UserDrawer";
import OrderDrawer from "@/components/admin/drawers/OrderDrawer";
import LinkDrawer from "@/components/admin/drawers/LinkDrawer";
import ShareDrawer from "@/components/admin/drawers/ShareDrawer";
import ReadingDrawer from "@/components/admin/drawers/ReadingDrawer";
import ProductDrawer from "@/components/admin/drawers/ProductDrawer";
import InquiryDrawer from "@/components/admin/drawers/InquiryDrawer";
import CouponDrawer from "@/components/admin/drawers/CouponDrawer";
import ReviewDrawer from "@/components/admin/drawers/ReviewDrawer";
import AdminDrawer from "@/components/admin/drawers/AdminDrawer";
import FreeRoomDrawer from "@/components/admin/drawers/FreeRoomDrawer";

const KIND_LABEL = { user: "회원", order: "주문", link: "링크", share: "공유 링크", reading: "결과지", product: "상품", inquiry: "문의", coupon: "쿠폰", review: "후기", admin: "관리자", freeroom: "무료 방" } as const;

/** App 에 한 번만 둔다. 쌓인 서랍 중 맨 위 것을 보여 준다. */
export default function DrawerHost() {
  const stack = useDrawerStack();
  const top = stack[stack.length - 1];
  // 화면을 옮기면 서랍은 닫는다
  useEffect(() => {
    const onPop = () => closeDrawers();
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  return (
    <Sheet open={!!top} onOpenChange={(o: boolean) => !o && closeDrawers()}>
      <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-none" style={{ maxWidth: 680 }}>
        {top?.kind === "user" && <UserDrawer key={`u${top.id}`} userIdx={Number(top.id)} />}
        {top?.kind === "order" && <OrderDrawer key={`o${top.id}`} orderNo={top.id} />}
        {top?.kind === "link" && <LinkDrawer key={`l${top.id}`} code={top.id} />}
        {top?.kind === "share" && <ShareDrawer key={`s${top.id}`} shareId={top.id} />}
        {top?.kind === "reading" && <ReadingDrawer key={`r${top.id}`} id={top.id} />}
        {top?.kind === "product" && <ProductDrawer key={`p${top.id}`} slug={top.id} />}
        {top?.kind === "inquiry" && <InquiryDrawer key={`i${top.id}`} id={Number(top.id)} />}
        {top?.kind === "coupon" && <CouponDrawer key={`c${top.id}`} id={Number(top.id)} />}
        {top?.kind === "review" && <ReviewDrawer key={`v${top.id}`} id={Number(top.id)} />}
        {top?.kind === "admin" && <AdminDrawer key={`a${top.id}`} id={Number(top.id)} />}
        {top?.kind === "freeroom" && <FreeRoomDrawer key={`f${top.id}`} play={top.id} />}
      </SheetContent>
    </Sheet>
  );
}

/** 서랍 틀 - 머리(뒤로 단추) + 스크롤 본문 + 아래 단추 줄 */
export function DrawerFrame({ title, description, children, footer }: { title: ReactNode; description?: ReactNode; children: ReactNode; footer?: ReactNode }) {
  const stack = useDrawerStack();
  const prev = stack.length > 1 ? stack[stack.length - 2] : null;
  return (
    <>
      <SheetHeader className="border-b px-5 py-4 pr-12 text-left">
        {prev && (
          <button type="button" onClick={backDrawer} className="-ml-1 mb-1 inline-flex w-fit items-center gap-0.5 rounded px-1 text-[12px] text-muted-foreground hover:bg-muted hover:text-foreground">
            <ChevronLeft className="h-3.5 w-3.5" />뒤로 ({KIND_LABEL[prev.kind]} {prev.id})
          </button>
        )}
        <SheetTitle className="text-base">{title}</SheetTitle>
        {description ? <SheetDescription asChild><div className="text-[12.5px]">{description}</div></SheetDescription> : <SheetDescription className="sr-only">상세</SheetDescription>}
      </SheetHeader>
      <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
      {footer && <div className="flex flex-wrap items-center justify-end gap-2 border-t bg-card px-5 py-3">{footer}</div>}
    </>
  );
}

/** 서랍 안 작은 표 */
export function MiniTable<T>({ rows, cols, empty = "없어요.", onRow }: { rows: T[] | undefined | null; cols: { h: ReactNode; c: (r: T) => ReactNode; right?: boolean }[]; empty?: ReactNode; onRow?: (r: T) => void }) {
  if (!rows || rows.length === 0) return <p className="rounded-lg border bg-card py-5 text-center text-[12.5px] text-muted-foreground">{empty}</p>;
  return (
    <div className="overflow-x-auto rounded-lg border bg-card">
      <table className="w-full text-[12.5px]">
        <thead className="bg-muted/50 text-[11.5px] text-muted-foreground">
          <tr>{cols.map((c, i) => <th key={i} className={`whitespace-nowrap px-3 py-2 font-semibold ${c.right ? "text-right" : "text-left"}`}>{c.h}</th>)}</tr>
        </thead>
        <tbody className="divide-y">
          {rows.map((r, ri) => (
            <tr key={ri} onClick={onRow ? () => onRow(r) : undefined} className={onRow ? "cursor-pointer hover:bg-accent/40" : undefined}>
              {cols.map((c, i) => <td key={i} className={`px-3 py-2 align-top ${c.right ? "text-right tnum" : ""}`}>{c.c(r)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** 서랍 안 제목 */
export function SubTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-2 mt-5 flex items-center justify-between first:mt-0">
      <h3 className="text-[12.5px] font-semibold text-muted-foreground">{children}</h3>
      {right}
    </div>
  );
}

/** 다른 서랍을 여는 글자 단추 */
export function LinkText({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={(e) => { e.stopPropagation(); onClick(); }} className="text-left text-gold underline-offset-2 hover:underline">
      {children}
    </button>
  );
}
