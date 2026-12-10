import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeletons";
import { CheckCircle2, Clock, XCircle } from "lucide-react";
import { db } from "@/lib/db";
import { syncPaymentStatus } from "@/lib/payment-sync";
import { isValidOrderToken, shippingLabel } from "@/lib/orders";
import { ProductImage } from "@/components/ui/product-image";
import { buttonClasses } from "@/components/ui/button";
import { Reveal } from "@/components/ui/reveal";
import { ClearCart } from "@/components/shop/clear-cart";
import { formatOre } from "@/lib/utils";
import { conditionInfo } from "@/lib/catalog";
import { TrackingTimeline } from "@/components/shop/tracking-timeline";

export const metadata: Metadata = { title: "Ordrebekreftelse", robots: { index: false } };
type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ t?: string }> };

export default function OrderPage({ params, searchParams }: Props) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <OrderContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function OrderContent({ params, searchParams }: Props) {
  const [{ id }, { t }] = await Promise.all([params, searchParams]);
  // The page shows personal data: it is only served with the secret token
  // from the checkout redirect / confirmation e-mail.
  const access = await db.order.findUnique({ where: { id }, select: { accessToken: true } });
  if (!access || !isValidOrderToken(access.accessToken, t)) notFound();
  await syncPaymentStatus(id);
  const order = await db.order.findUnique({ where: { id }, include: { items: true, shipment: true } });
  if (!order) notFound();

  const paid = order.status !== "PENDING_PAYMENT" && order.status !== "CANCELLED";
  const notConfigured = order.paymentStatus === "NOT_CONFIGURED";
  const failed = order.paymentStatus === "FAILED";

  const shippedState = ["SHIPPED", "DELIVERED"].includes(order.status);
  const state = order.status === "REFUNDED"
    ? {
        icon: CheckCircle2,
        eyebrow: "Refundert",
        title: "Ordren er tilbakebetalt",
        text: "Beløpet er refundert til betalingsmåten du brukte. Det kan ta noen dager før det vises hos banken.",
      }
    : shippedState
    ? {
        icon: CheckCircle2,
        eyebrow: order.status === "DELIVERED" ? "Levert" : "Sendt",
        title: order.status === "DELIVERED" ? "Pakken er levert" : "Pakken er på vei",
        text: "Følg pakken med sporingsnummeret under.",
      }
    : paid
    ? {
        icon: CheckCircle2,
        eyebrow: "Takk for handelen",
        title: "Bestillingen er bekreftet",
        text:
          order.paymentStatus === "AUTHORIZED"
            ? `Betalingen er godkjent. Beløpet er reservert og trekkes først når pakken sendes. En bekreftelse sendes til ${order.email}.`
            : `Vi har mottatt betalingen din. En bekreftelse sendes til ${order.email}.`,
      }
    : notConfigured
      ? {
          icon: Clock,
          eyebrow: "Bestilling registrert",
          title: "Vi har mottatt bestillingen din",
          text: "Nettbetaling er ikke aktivert ennå, så ingen beløp er trukket. Vi tar kontakt med deg for å fullføre betalingen.",
        }
      : failed
        ? {
            icon: XCircle,
            eyebrow: "Betaling ikke fullført",
            title: "Betalingen ble avbrutt",
            text: "Ingen beløp er trukket. Varene ligger fortsatt i handlekurven, og du kan prøve igjen.",
          }
        : {
            icon: Clock,
            eyebrow: "Venter på betaling",
            title: "Vi venter på bekreftelse",
            text: "Betalingen behandles. Oppdater siden om et øyeblikk hvis statusen ikke endres.",
          };

  const liveShipment = order.shipment?.status === "BOOKED" && !order.shipment.testMode ? order.shipment : null;
  const trackingNumber = liveShipment?.trackingNumber ?? order.trackingNumber;
  const postenManual = !liveShipment && (!order.shippingCarrier || ["bring", "fixed"].includes(order.shippingCarrier));
  const tracking = {
    number: trackingNumber,
    url:
      liveShipment?.trackingUrl ??
      (trackingNumber && postenManual ? `https://sporing.posten.no/sporing/${encodeURIComponent(trackingNumber)}` : null),
  };

  return (
    <div className="container-luxe max-w-4xl py-16 sm:py-24">
      {(paid || notConfigured) && <ClearCart />}
      <Reveal className="text-center">
        <state.icon className="mx-auto size-12 text-gold" strokeWidth={1} />
        <p className="eyebrow mt-6 text-gold">{state.eyebrow}</p>
        <h1 className="heading-serif mt-4 text-4xl sm:text-6xl">{state.title}</h1>
        <p className="mx-auto mt-6 max-w-xl text-sm leading-relaxed text-stone">{state.text}</p>
        <p className="mt-6 text-sm">
          Ordrenummer: <strong className="font-semibold tracking-wider">{order.number}</strong>
        </p>
      </Reveal>

      <Reveal delay={0.1} className="mt-16 grid gap-10 bg-cream p-8 sm:grid-cols-2 sm:p-12">
        <div>
          <h2 className="eyebrow text-stone">Leveres til</h2>
          <p className="mt-4 text-sm leading-relaxed">
            {order.customerName}
            <br />
            {order.addressLine1}
            {order.addressLine2 && (
              <>
                <br />
                {order.addressLine2}
              </>
            )}
            <br />
            {order.postalCode} {order.city}
          </p>
          <p className="mt-4 text-xs text-muted">{shippingLabel(order)}</p>
          {shippedState && tracking.number && (
            <p className="mt-3 text-sm">
              Sporingsnummer:{" "}
              {tracking.url ? (
                <a href={tracking.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4 hover:text-gold">
                  {tracking.number}
                </a>
              ) : (
                <strong className="font-mono">{tracking.number}</strong>
              )}
            </p>
          )}
          {shippedState && liveShipment?.trackingNumber && (
            <Suspense fallback={null}>
              <TrackingTimeline carrier={liveShipment.carrier} trackingNumber={liveShipment.trackingNumber} />
            </Suspense>
          )}
          {order.pickupPointName && (
            <p className="mt-3 text-sm leading-relaxed">
              <span className="text-xs tracking-[0.12em] text-stone uppercase">Hentested</span>
              <br />
              {order.pickupPointName}
              {order.pickupPointAddress && (
                <>
                  <br />
                  <span className="text-muted">{order.pickupPointAddress}</span>
                </>
              )}
            </p>
          )}
        </div>
        <div>
          <h2 className="eyebrow text-stone">Oppsummering</h2>
          <ul className="mt-4 space-y-3">
            {order.items.map((i) => (
              <li key={i.id} className="flex items-center gap-3 text-sm">
                <div className="relative aspect-[4/5] w-12 shrink-0 overflow-hidden bg-sand">
                  {i.image && <ProductImage src={i.image} alt={i.name} fill sizes="48px" className="object-cover" />}
                </div>
                <span className="flex-1">
                  {i.quantity} × {i.name}
                  <span className="block text-xs text-muted">
                    {i.color} · Str. {i.size}
                    {conditionInfo(i.condition) ? ` · Brukt, ${conditionInfo(i.condition)!.label.toLowerCase()}` : ""}
                  </span>
                </span>
                <span>{formatOre(i.unitPriceOre * i.quantity)}</span>
              </li>
            ))}
          </ul>
          <dl className="mt-6 space-y-2 border-t border-line pt-4 text-sm">
            <div className="flex justify-between"><dt className="text-stone">Frakt</dt><dd>{order.shippingOre === 0 ? "Gratis" : formatOre(order.shippingOre)}</dd></div>
            <div className="flex justify-between text-base"><dt>Totalt</dt><dd className="font-serif text-2xl">{formatOre(order.totalOre)}</dd></div>
          </dl>
        </div>
      </Reveal>

      <div className="mt-12 flex flex-wrap justify-center gap-4">
        {failed ? (
          <Link href="/kasse" className={buttonClasses("primary")}>Prøv igjen</Link>
        ) : (
          <Link href="/" className={buttonClasses("primary")}>Fortsett å handle</Link>
        )}
        <Link href="/kontakt" className={buttonClasses("outline")}>Kontakt kundeservice</Link>
      </div>
    </div>
  );
}
