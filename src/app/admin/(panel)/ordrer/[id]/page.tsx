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
import { Suspense } from "react";
import { ShipmentPanel } from "@/components/admin/shipment-panel";
import { TrackingTimeline } from "@/components/shop/tracking-timeline";
import { canBook, CARRIER_NAMES, defaultParcel, itemWeightGrams, type CarrierId } from "@/lib/carriers";

export default async function AdminOrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const order = await db.order.findUnique({ where: { id }, include: { items: true, shipment: true } });
  if (!order) notFound();

  const products = await db.product.findMany({
    where: { id: { in: order.items.flatMap((i) => (i.productId ? [i.productId] : [])) } },
    select: { id: true, weightGrams: true, category: true },
  });
  const byId = new Map(products.map((p) => [p.id, p]));
  const itemsGrams = order.items.reduce((sum, i) => {
    const p = i.productId ? byId.get(i.productId) : undefined;
    return sum + i.quantity * itemWeightGrams(p ?? { weightGrams: null, category: "" });
  }, 0);
  const shipment = order.shipment;
  const parcel = shipment && shipment.status !== "CANCELLED"
    ? { weightGrams: shipment.weightGrams, lengthCm: shipment.lengthCm, widthCm: shipment.widthCm, heightCm: shipment.heightCm }
    : defaultParcel(itemsGrams);
  const bookable = canBook(order.shippingCarrier);
  const carrierName = order.shippingCarrier ? (CARRIER_NAMES[order.shippingCarrier as CarrierId] ?? order.shippingCarrier) : null;
  const blockedReason = bookable
    ? null
    : order.shippingCarrier === "fixed" || !order.shippingCarrier
      ? "Ordren har fast fraktpris uten transportørintegrasjon. Bestill frakt i transportørens portal og skriv inn sporingsnummeret under «Behandle»."
      : `${carrierName}: API-nøkler eller avsenderadresse mangler (se README). Bestill i transportørens portal inntil videre.`;
  const liveShipment = shipment?.status === "BOOKED" && !shipment.testMode ? shipment : null;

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
            <div className="flex justify-between"><dt className="text-muted">Frakt – {shippingLabel(order)}</dt><dd>{formatOre(order.shippingOre)}</dd></div>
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
          <section className="border border-line bg-paper p-6">
            <h2 className="font-serif text-2xl">Forsendelse</h2>
            <div className="mt-4">
              <ShipmentPanel
                orderId={order.id}
                orderStatus={order.status}
                paymentStatus={order.paymentStatus}
                carrierName={order.shippingServiceName ?? carrierName}
                canBook={bookable}
                bookingBlockedReason={blockedReason}
                defaults={parcel}
                shipment={
                  shipment && shipment.status !== "CANCELLED"
                    ? {
                        status: shipment.status,
                        testMode: shipment.testMode,
                        shipmentNumber: shipment.shipmentNumber,
                        trackingNumber: shipment.trackingNumber,
                        trackingUrl: shipment.trackingUrl,
                        lastError: shipment.lastError,
                      }
                    : null
                }
              />
            </div>
            {liveShipment?.trackingNumber && (
              <Suspense fallback={null}>
                <TrackingTimeline carrier={liveShipment.carrier} trackingNumber={liveShipment.trackingNumber} />
              </Suspense>
            )}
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
            {order.pickupPointName && (
              <p className="mt-4">
                <span className="text-xs tracking-[0.12em] text-stone uppercase">Hentested</span>
                <br />
                {order.pickupPointName}
                {order.pickupPointAddress && <><br /><span className="text-muted">{order.pickupPointAddress}</span></>}
                {order.pickupPointId && <><br /><span className="font-mono text-[11px] text-muted">ID {order.pickupPointId}</span></>}
              </p>
            )}
          </section>
          <section className="border border-line bg-paper p-6 text-sm">
            <h2 className="font-serif text-2xl">Betaling</h2>
            <p className="mt-4">{order.paymentProvider === "stripe" ? "Kort (Stripe)" : "Vipps"}</p>
            <PaymentStatusLabel status={order.paymentStatus} />
            {order.paymentReference && <p className="mt-2 break-all font-mono text-[11px] text-muted">{order.paymentReference}</p>}
            {order.paymentStatus === "AUTHORIZED" && (
              <p className="mt-3 text-xs text-muted">
                Beløpet er reservert og trekkes når ordren merkes som sendt.
                {order.paymentProvider === "stripe" && " Kortreservasjoner varer ca. 7 dager – send innen den tid."}
              </p>
            )}
            {order.paymentCapturedAt && <p className="mt-2 text-xs text-muted">Trukket {formatDate(order.paymentCapturedAt)}</p>}
            {order.refundedAt && <p className="mt-2 text-xs text-muted">Refundert / frigitt {formatDate(order.refundedAt)}</p>}
          </section>
        </div>
      </div>
    </div>
  );
}
