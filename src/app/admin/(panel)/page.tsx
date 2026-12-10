import Link from "next/link";
import { db } from "@/lib/db";
import { paymentAvailability } from "@/lib/config";
import { carrierStatus } from "@/lib/carriers";
import { OrderStatusBadge } from "@/components/admin/status-badge";
import { formatDate, formatOre } from "@/lib/utils";

export default async function AdminDashboard() {
  const carriers = carrierStatus();
  const [productCount, activeCount, lowStock, orderCount, pendingCount, revenue, recent, unreadMessages] =
    await Promise.all([
      db.product.count(),
      db.product.count({ where: { active: true } }),
      db.product.findMany({ where: { stock: { lte: 5 }, active: true }, orderBy: { stock: "asc" }, take: 5 }),
      db.order.count(),
      db.order.count({ where: { status: { in: ["PAID", "PROCESSING"] } } }),
      db.order.aggregate({
        _sum: { totalOre: true },
        where: { status: { in: ["PAID", "PROCESSING", "SHIPPED", "DELIVERED"] } },
      }),
      db.order.findMany({ orderBy: { createdAt: "desc" }, take: 6 }),
      db.contactMessage.count({ where: { handled: false } }),
    ]);
  const payments = paymentAvailability();

  const stats = [
    { label: "Omsetning (betalte ordrer)", value: formatOre(revenue._sum.totalOre ?? 0) },
    { label: "Ordrer totalt", value: orderCount },
    { label: "Til behandling", value: pendingCount },
    { label: "Aktive produkter", value: `${activeCount} / ${productCount}` },
  ];

  return (
    <div className="space-y-10">
      <div>
        <p className="eyebrow text-gold">Administrasjon</p>
        <h1 className="heading-serif mt-2 text-4xl">Oversikt</h1>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="border border-line bg-paper p-6">
            <p className="text-xs text-muted">{s.label}</p>
            <p className="mt-2 font-serif text-3xl">{s.value}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <section className="border border-line bg-paper p-6 xl:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-2xl">Siste ordrer</h2>
            <Link href="/admin/ordrer" className="text-xs underline underline-offset-4">Se alle</Link>
          </div>
          {recent.length === 0 ? (
            <p className="mt-6 text-sm text-muted">Ingen ordrer ennå.</p>
          ) : (
            <table className="mt-4 w-full text-sm">
              <tbody className="divide-y divide-line">
                {recent.map((o) => (
                  <tr key={o.id}>
                    <td className="py-3">
                      <Link href={`/admin/ordrer/${o.id}`} className="font-medium hover:text-gold">{o.number}</Link>
                      <p className="text-xs text-muted">{o.customerName}</p>
                    </td>
                    <td className="hidden py-3 text-xs text-muted sm:table-cell">{formatDate(o.createdAt)}</td>
                    <td className="py-3"><OrderStatusBadge status={o.status} /></td>
                    <td className="py-3 text-right">{formatOre(o.totalOre)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <div className="space-y-6">
          <section className="border border-line bg-paper p-6">
            <h2 className="font-serif text-2xl">Betaling</h2>
            <ul className="mt-4 space-y-2 text-sm">
              <li className="flex justify-between">
                Stripe (Visa / Mastercard)
                <span className={payments.stripe ? "text-success" : "text-gold"}>{payments.stripe ? "Aktiv" : "Ikke konfigurert"}</span>
              </li>
              <li className="flex justify-between">
                Vipps
                <span className={payments.vipps ? "text-success" : "text-gold"}>{payments.vipps ? "Aktiv" : "Ikke konfigurert"}</span>
              </li>
            </ul>
            {(!payments.stripe || !payments.vipps) && (
              <p className="mt-4 text-xs text-muted">Legg inn API-nøkler i miljøvariablene for å aktivere. Se README.</p>
            )}
          </section>
          <section className="border border-line bg-paper p-6">
            <h2 className="font-serif text-2xl">Frakt</h2>
            <ul className="mt-4 space-y-2 text-sm">
              {(
                [
                  ["Avsenderadresse", carriers.shipFrom],
                  ["Posten / Bring", carriers.bring],
                  ["PostNord", carriers.postnord],
                  ["Helthjem", carriers.helthjem],
                ] as const
              ).map(([name, ok]) => (
                <li key={name} className="flex justify-between">
                  {name}
                  <span className={ok ? "text-success" : "text-gold"}>{ok ? "Aktiv" : "Ikke konfigurert"}</span>
                </li>
              ))}
              {carriers.fixed && (
                <li className="flex justify-between">
                  Faste fraktpriser
                  <span>På</span>
                </li>
              )}
            </ul>
            {!(carriers.bring || carriers.postnord || carriers.helthjem) && (
              <p className="mt-4 text-xs text-muted">
                Kunder kan ikke velge levering før minst én transportør er koblet til. Se README.
              </p>
            )}
          </section>
          <section className="border border-line bg-paper p-6">
            <h2 className="font-serif text-2xl">Lavt lager</h2>
            {lowStock.length === 0 ? (
              <p className="mt-4 text-sm text-muted">Alt er godt på lager.</p>
            ) : (
              <ul className="mt-4 space-y-2 text-sm">
                {lowStock.map((p) => (
                  <li key={p.id} className="flex justify-between gap-3">
                    <Link href={`/admin/produkter/${p.id}`} className="truncate hover:text-gold">{p.name}</Link>
                    <span className={p.stock === 0 ? "text-danger" : "text-gold"}>{p.stock} stk.</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className="border border-line bg-paper p-6">
            <h2 className="font-serif text-2xl">Meldinger</h2>
            <p className="mt-4 text-sm">
              {unreadMessages} ubehandlede.{" "}
              <Link href="/admin/meldinger" className="underline underline-offset-4">Åpne</Link>
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
