import Link from "next/link";
import { db, insensitive } from "@/lib/db";
import { ORDER_STATUSES } from "@/lib/order-status";
import { OrderStatusBadge, PaymentStatusLabel } from "@/components/admin/status-badge";
import { cn, formatDate, formatOre } from "@/lib/utils";

export default async function AdminOrders({ searchParams }: { searchParams: Promise<{ status?: string; q?: string }> }) {
  const { status, q } = await searchParams;
  const validStatus = status && status in ORDER_STATUSES ? status : undefined;
  const orders = await db.order.findMany({
    where: {
      status: validStatus,
      ...(q
        ? { OR: [
              { number: { contains: q, ...insensitive } },
              { customerName: { contains: q, ...insensitive } },
              { email: { contains: q.toLowerCase() } },
            ] }
        : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 200,
    include: { _count: { select: { items: true } } },
  });

  const tabs = [{ value: undefined, label: "Alle" }, ...Object.entries(ORDER_STATUSES).map(([value, label]) => ({ value, label }))];

  return (
    <div className="space-y-8">
      <div>
        <p className="eyebrow text-gold">Salg</p>
        <h1 className="heading-serif mt-2 text-4xl">Ordrer</h1>
      </div>
      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => (
          <Link
            key={t.label}
            href={t.value ? `/admin/ordrer?status=${t.value}` : "/admin/ordrer"}
            className={cn(
              "border px-3 py-1.5 text-xs",
              validStatus === t.value ? "border-ink bg-ink text-paper" : "border-line bg-paper hover:border-ink",
            )}
          >
            {t.label}
          </Link>
        ))}
      </div>
      <form className="max-w-sm">
        {validStatus && <input type="hidden" name="status" value={validStatus} />}
        <input name="q" defaultValue={q} placeholder="Ordrenr., navn eller e-post …" className="input-luxe" aria-label="Søk i ordrer" />
      </form>
      <div className="overflow-x-auto border border-line bg-paper">
        <table className="w-full min-w-[760px] text-sm">
          <thead className="border-b border-line text-left text-xs text-muted">
            <tr>
              <th className="p-4 font-normal">Ordre</th>
              <th className="p-4 font-normal">Kunde</th>
              <th className="p-4 font-normal">Dato</th>
              <th className="p-4 font-normal">Status</th>
              <th className="p-4 font-normal">Betaling</th>
              <th className="p-4 text-right font-normal">Sum</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {orders.map((o) => (
              <tr key={o.id} className="hover:bg-cream">
                <td className="p-4">
                  <Link href={`/admin/ordrer/${o.id}`} className="font-medium hover:text-gold">{o.number}</Link>
                  <p className="text-xs text-muted">{o._count.items} varelinjer</p>
                </td>
                <td className="p-4">
                  {o.customerName}
                  <p className="text-xs text-muted">{o.email}</p>
                </td>
                <td className="p-4 text-xs text-muted">{formatDate(o.createdAt)}</td>
                <td className="p-4"><OrderStatusBadge status={o.status} /></td>
                <td className="p-4">
                  <span className="text-xs capitalize">{o.paymentProvider === "stripe" ? "Kort" : "Vipps"}</span>
                  <br />
                  <PaymentStatusLabel status={o.paymentStatus} />
                </td>
                <td className="p-4 text-right">{formatOre(o.totalOre)}</td>
              </tr>
            ))}
            {orders.length === 0 && (
              <tr><td colSpan={6} className="p-8 text-center text-muted">Ingen ordrer.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
