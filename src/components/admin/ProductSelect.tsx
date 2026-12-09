import { useProductNames } from "@/lib/labels";
import { selectCls } from "@/components/admin/kit";
import { cn } from "@/components/ui/utils";

/** 상품 고르기 - 코드 대신 한글 이름으로 고른다. 값은 slug. free 면 무료 방도 넣는다 */
export function ProductSelect({ value, onChange, all = "상품 전체", free = false, className }: {
  value: string; onChange: (slug: string) => void; all?: string; free?: boolean; className?: string;
}) {
  const names = useProductNames();
  const seen = new Set<string>();
  const opts = Object.entries(names).filter(([slug, name]) => {
    if (!free && /^free_|^(fortune|tarot|food|manse-book)$/.test(slug)) return false;
    if (seen.has(name)) return false;
    seen.add(name);
    return true;
  });
  return (
    <select className={cn(selectCls, "min-w-[150px]", className)} value={value} onChange={(e) => onChange(e.target.value)} aria-label="상품">
      <option value="">{all}</option>
      {opts.map(([slug, name]) => <option key={slug} value={slug}>{name}</option>)}
      {value && !names[value] && <option value={value}>{value}</option>}
    </select>
  );
}
