import { cn, formatNOK } from "@/lib/utils";

export function Price({
  price,
  compareAtPrice,
  className,
}: {
  price: number;
  compareAtPrice?: number | null;
  className?: string;
}) {
  const onSale = compareAtPrice && compareAtPrice > price;
  return (
    <span className={cn("inline-flex items-baseline gap-2", className)}>
      <span className={cn(onSale && "text-gold")}>{formatNOK(price)}</span>
      {onSale ? (
        <span className="text-[0.85em] text-muted line-through">{formatNOK(compareAtPrice)}</span>
      ) : null}
    </span>
  );
}
