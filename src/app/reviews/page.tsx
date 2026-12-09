import { useEffect, useState } from "react";
import { Eye, EyeOff, Star } from "lucide-react";
import { toast } from "sonner";
import AdminLayout from "@/components/admin/AdminLayout";
import { ConfirmDialog, DataTable, FilterChips, PageHeader, SearchInput, StatusBadge, useDebounced, type Column, ProductName } from "@/components/admin/kit";
import { LinkText } from "@/components/admin/drawer-host";
import { Button } from "@/components/ui/button";
import { useAdminList } from "@/hooks/use-admin-list";
import { errorText } from "@/hooks/use-api";
import { DRAWER_CHANGED, openDrawer } from "@/lib/drawer-store";
import { fmtDateTime, truthy } from "@/lib/format";
import { catalogApi, reviewId, type Review } from "@/services/catalog";

type St = "" | "visible" | "hidden";
const isHidden = (r: Review) => String(r.status ?? "").toLowerCase() === "hidden" || truthy(r.hidden);

/** 9절 후기 - 숨기기, 다시 보이기 */
export default function ReviewsPage() {
  const [status, setStatus] = useState<St>("");
  const [slug, setSlug] = useState("");
  const dslug = useDebounced(slug.trim());
  const [target, setTarget] = useState<Review | null>(null);
  const [busy, setBusy] = useState(false);
  const list = useAdminList<Review>("/reviews", { status, slug: dslug, size: 20 }, [status, dslug]);

  useEffect(() => {
    const on = () => list.reload();
    window.addEventListener(DRAWER_CHANGED, on);
    return () => window.removeEventListener(DRAWER_CHANGED, on);
  }, [list]);

  const act = async () => {
    if (!target) return;
    setBusy(true);
    try {
      if (isHidden(target)) await catalogApi.showReview(reviewId(target));
      else await catalogApi.hideReview(reviewId(target));
      toast.success(isHidden(target) ? "다시 보이게 했어요" : "숨겼어요");
      setTarget(null);
      list.reload();
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const columns: Column<Review>[] = [
    { key: "slug", header: "상품", cell: (r) => (r.slug ? <ProductName slug={r.slug} /> : r.productName ?? "-") },
    { key: "user", header: "회원", cell: (r) => (r.userIdx ? <LinkText onClick={() => openDrawer("user", r.userIdx!, { fresh: true })}>{r.displayName ?? r.userName ?? `#${r.userIdx}`}</LinkText> : "-") },
    { key: "rating", header: "별점", cell: (r) => (r.rating != null ? <span className="inline-flex items-center gap-0.5 tnum"><Star className="h-3.5 w-3.5 fill-current text-warning" />{r.rating}</span> : "-") },
    { key: "content", header: "내용", cell: (r) => <span className="line-clamp-2 max-w-[460px] whitespace-pre-line">{r.body ?? r.content ?? "-"}</span> },
    { key: "order", header: "주문", cell: (r) => (r.orderNo ? <LinkText onClick={() => openDrawer("order", r.orderNo!, { fresh: true })}>{r.orderNo}</LinkText> : "-") },
    { key: "at", header: "때", cell: (r) => fmtDateTime(r.regDate) },
    { key: "status", header: "상태", cell: (r) => (isHidden(r) ? <StatusBadge>숨김</StatusBadge> : <StatusBadge tone="success">보임</StatusBadge>) },
    {
      key: "act", header: "", align: "right", cell: (r) => (
        <Button size="sm" variant="outline" className="h-7" onClick={(e: React.MouseEvent) => { e.stopPropagation(); setTarget(r); }}>
          {isHidden(r) ? <><Eye className="mr-1 h-3.5 w-3.5" />보이기</> : <><EyeOff className="mr-1 h-3.5 w-3.5" />숨기기</>}
        </Button>
      ),
    },
  ];

  return (
    <AdminLayout activeTab="reviews">
      <PageHeader title="후기" count={list.total} description="사이트에 보이는 후기를 숨기거나 다시 보이게 해요. 줄을 누르면 산 주문, 읽은 때, 숨김 기록이 나와요." />
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <FilterChips value={status} onChange={setStatus} options={[{ value: "", label: "전체" }, { value: "visible", label: "보임" }, { value: "hidden", label: "숨김" }]} />
        <SearchInput value={slug} onChange={setSlug} placeholder="상품 코드(slug)" className="w-56" />
      </div>
      <DataTable columns={columns} rows={list.items} rowKey={(r) => reviewId(r)} onRowClick={(r) => openDrawer("review", reviewId(r), { fresh: true })} loading={list.loading} error={list.error} empty="후기가 없어요." page={list.page} totalPages={list.totalPages} total={list.total} onPage={list.setPage} />
      <ConfirmDialog
        open={!!target}
        onClose={() => setTarget(null)}
        title={target && isHidden(target) ? "이 후기를 다시 보이게 할까요?" : "이 후기를 숨길까요?"}
        description={target?.body ?? target?.content ? <span className="line-clamp-3">{target?.body ?? target?.content}</span> : undefined}
        confirmText={target && isHidden(target) ? "보이기" : "숨기기"}
        danger={!!target && !isHidden(target)}
        busy={busy}
        onConfirm={act}
      />
    </AdminLayout>
  );
}
