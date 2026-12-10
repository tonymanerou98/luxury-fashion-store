import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { db } from "@/lib/db";
import { shippingLabel } from "@/lib/orders";
import { OrderStatusBadge, PaymentStatusLabel } from "@/components/admin/status-badge";
import { OrderStatusForm } from "@/components/admin/order-status-form";
import { ProductImage } from "@/components/ui/product-image";
import { formatDate, formatOre } from "@/lib/utils";
import { conditionInfo } from "@/lib/catalog";

export default async function AdminOrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const order = await db.order.findUnique({ where: { id }, include: { items: true } });
  if (!order) notFound();

  return (
    <div className="max-w-5xl space-y-8">
      <Link href="/admin/ordrer" className="inline-flex items-center gap-2 text-xs text-muted hover:text-ink">
        <ArrowLeft className="size-3.5" /> Alle ordrer
      </Link>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow text-gold">Ordre</p>
          <h1 className="heading-serif mt-2 text-4xl">{order.number}</h1>
          <p className="mt-1 text-xs text-muted">{formatDate(order.createdAt)}</p>
        </div>
        <OrderStatusBadge status={order.status} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="border border-line bg-paper p-6 lg:col-span-2">
          <h2 className="font-serif text-2xl">Varer</h2>
          <ul className="mt-4 divide-y divide-line">
            {order.items.map((i) => (
              <li key={i.id} className="flex items-center gap-4 py-4 text-sm">
                <div className="relative aspect-[4/5] w-12 shrink-0 overflow-hidden bg-sand">
                  {i.image && <ProductImage src={i.image} alt="" fill sizes="48px" className="object-cover" />}
                </div>
                <div className="flex-1">
                  {i.productId ? (
                    <Link href={`/admin/produkter/${i.productId}`} className="hover:text-gold">{i.name}</Link>
                  ) : (
                    i.name
                  )}
                  <p className="text-xs text-muted">
                    {i.color} · Str. {i.size} · {formatOre(i.unitPriceOre)}
                    {conditionInfo(i.condition) ? ` · Brukt, ${conditionInfo(i.condition)!.label.toLowerCase()}` : ""}
                  </p>
                </div>
                <span className="text-muted">× {i.quantity}</span>
                <span className="w-24 text-right">{formatOre(i.unitPriceOre * i.quantity)}</span>
              </li>
            ))}
          </ul>
          <dl className="mt-4 space-y-2 border-t border-line pt-4 text-sm">
            <div className="flex justify-between"><dt className="text-muted">Delsum</dt><dd>{formatOre(order.subtotalOre)}</dd></div>
            <div className="flex justify-between"><dt className="text-muted">Frakt – {shippingLabel(order.shippingMethod)}</dt><dd>{formatOre(order.shippingOre)}</dd></div>
            <div className="flex justify-between text-base"><dt>Totalt</dt><dd className="font-serif text-2xl">{formatOre(order.totalOre)}</dd></div>
          </dl>
          {order.notes && (
            <div className="mt-6 bg-cream p-4 text-sm">
              <p className="eyebrow text-stone">Kommentar fra kunden</p>
              <p className="mt-2">{order.notes}</p>
            </div>
          )}
        </section>

        <div className="space-y-6">
          <section className="border border-line bg-paper p-6">
            <h2 className="font-serif text-2xl">Behandle</h2>
            <div className="mt-4">
              <OrderStatusForm
                orderId={order.id}
                status={order.status}
                trackingNumber={order.trackingNumber}
                provider={order.paymentProvider}
              />
            </div>
          </section>
          <section className="border border-line bg-paper p-6 text-sm">
            <h2 className="font-serif text-2xl">Kunde</h2>
            <p className="mt-4">{order.customerName}</p>
            <p><a href={`mailto:${order.email}`} className="hover:text-gold">{order.email}</a></p>
            <p><a href={`tel:${order.phone}`} className="hover:text-gold">{order.phone}</a></p>
            <p className="mt-4 text-muted">
              {order.addressLine1}
              {order.addressLine2 && <><br />{order.addressLine2}</>}
              <br />
              {order.postalCode} {order.city}, Norge
            </p>
          </section>
          <section className="border border-line bg-paper p-6 text-sm">
            <h2 className="font-serif text-2xl">Betaling</h2>
            <p className="mt-4">{order.paymentProvider === "stripe" ? "Kort (Stripe)" : "Vipps"}</p>
            <PaymentStatusLabel status={order.paymentStatus} />
            {order.paymentReference && <p className="mt-2 break-all font-mono text-[11px] text-muted">{order.paymentReference}</p>}
          </section>
        </div>
      </div>
    </div>
  );
}
