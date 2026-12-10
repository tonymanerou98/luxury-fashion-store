import { ORDER_STATUSES, PAYMENT_STATUSES } from "@/lib/order-status";
import { cn } from "@/lib/utils";

const ORDER_COLORS: Record<string, string> = {
  PENDING_PAYMENT: "bg-amber-50 text-amber-800 border-amber-200",
  PAID: "bg-emerald-50 text-emerald-800 border-emerald-200",
  PROCESSING: "bg-sky-50 text-sky-800 border-sky-200",
  SHIPPED: "bg-indigo-50 text-indigo-800 border-indigo-200",
  DELIVERED: "bg-stone-100 text-stone-800 border-stone-200",
  CANCELLED: "bg-red-50 text-red-800 border-red-200",
  REFUNDED: "bg-red-50 text-red-800 border-red-200",
};

export function OrderStatusBadge({ status }: { status: string }) {
  return (
    <span className={cn("inline-block border px-2 py-0.5 text-[11px] font-medium", ORDER_COLORS[status] ?? "bg-stone-100")}>
      {ORDER_STATUSES[status as keyof typeof ORDER_STATUSES] ?? status}
    </span>
  );
}

export function PaymentStatusLabel({ status }: { status: string }) {
  return <span className="text-xs text-muted">{PAYMENT_STATUSES[status as keyof typeof PAYMENT_STATUSES] ?? status}</span>;
}
