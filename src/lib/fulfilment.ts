import "server-only";
import crypto from "node:crypto";
import { db } from "./db";
import { sendShippedEmail } from "./email";
import { captureOrderPayment, PaymentOpError } from "./payment-ops";
import {
  bookShipment,
  canBook,
  cancelCarrierBooking,
  CarrierError,
  downloadLabel,
  refetchLabel,
  type Parcel,
} from "./carriers";

/**
 * Shipping an order: carrier booking (label + tracking number), payment
 * capture and the customer's "your parcel is on its way" e-mail.
 */

export type Result = { ok: true; message: string } | { ok: false; error: string };

const BOOKABLE_PAYMENT = ["AUTHORIZED", "CAPTURED", "NOT_CONFIGURED"];

function errorText(error: unknown) {
  if (error instanceof CarrierError || error instanceof PaymentOpError) return error.message;
  return "Uventet feil. Se serverloggen for detaljer.";
}

/** Books the parcel with the carrier the customer chose in checkout. */
export async function bookOrderShipment(orderId: string, parcel: Parcel): Promise<Result> {
  const order = await db.order.findUnique({ where: { id: orderId }, include: { shipment: true } });
  if (!order) return { ok: false, error: "Fant ikke ordren." };
  if (!["PAID", "PROCESSING"].includes(order.status)) {
    return { ok: false, error: "Bare betalte ordrer som ikke er sendt, kan få fraktetikett." };
  }
  if (!BOOKABLE_PAYMENT.includes(order.paymentStatus)) {
    return { ok: false, error: "Betalingen er ikke godkjent. Frakt bestilles først når betalingen er reservert." };
  }
  const carrier = order.shippingCarrier;
  if (!carrier || !order.shippingServiceCode || !canBook(carrier)) {
    return { ok: false, error: "Transportøren for denne ordren er ikke koblet til. Bestill frakt i transportørens egen portal." };
  }

  const existing = order.shipment;
  if (existing?.status === "BOOKED") return { ok: false, error: "Frakten er allerede bestilt." };
  if (existing?.status === "BOOKING" && Date.now() - existing.updatedAt.getTime() < 2 * 60_000) {
    return { ok: false, error: "Bestillingen pågår allerede. Vent litt og last inn siden på nytt." };
  }

  // A failed or interrupted attempt keeps its key, so a retry can never
  // create a second parcel; a cancelled booking gets a new one.
  const idempotencyKey =
    existing && existing.status !== "CANCELLED"
      ? existing.idempotencyKey
      : `${order.number}-${crypto.randomBytes(4).toString("hex")}`.slice(0, 40);

  const data = {
    carrier,
    serviceCode: order.shippingServiceCode,
    status: "BOOKING",
    idempotencyKey,
    lastError: null,
    cancelledAt: null,
    shipmentNumber: null,
    trackingNumber: null,
    trackingUrl: null,
    labelPdf: null,
    labelUrl: null,
    ...parcel,
  };
  if (existing) {
    const claimed = await db.shipment.updateMany({
      where: { id: existing.id, status: existing.status, updatedAt: existing.updatedAt },
      data,
    });
    if (claimed.count !== 1) return { ok: false, error: "Bestillingen pågår allerede." };
  } else {
    try {
      await db.shipment.create({ data: { ...data, orderId } });
    } catch {
      return { ok: false, error: "Bestillingen pågår allerede." };
    }
  }

  try {
    const result = await bookShipment(carrier, {
      orderNumber: order.number,
      serviceCode: order.shippingServiceCode,
      recipient: {
        name: order.customerName,
        email: order.email,
        phone: order.phone,
        addressLine1: order.addressLine1,
        addressLine2: order.addressLine2,
        postalCode: order.postalCode,
        city: order.city,
      },
      pickupPointId: order.pickupPointId,
      parcel,
      idempotencyKey,
    });

    let labelPdf = result.labelPdf ?? null;
    if (!labelPdf && result.labelUrl) {
      labelPdf = await downloadLabel(carrier, result.labelUrl).catch((e) => {
        console.warn("[fulfilment] label download", e);
        return null;
      });
    }
    await db.$transaction([
      db.shipment.update({
        where: { orderId },
        data: {
          status: "BOOKED",
          testMode: result.testMode,
          shipmentNumber: result.shipmentNumber,
          trackingNumber: result.trackingNumber,
          trackingUrl: result.trackingUrl ?? null,
          labelUrl: result.labelUrl ?? null,
          labelPdf: labelPdf ? new Uint8Array(labelPdf) : null,
        },
      }),
      db.order.update({
        where: { id: orderId },
        data: {
          trackingNumber: result.testMode ? order.trackingNumber : result.trackingNumber,
          status: order.status === "PAID" ? "PROCESSING" : order.status,
        },
      }),
    ]);
    return {
      ok: true,
      message: result.testMode
        ? "Testbestilling opprettet (ingen ekte pakke, ingen faktura). Skru av testmodus før lansering."
        : "Frakten er bestilt. Skriv ut etiketten og fest den på pakken.",
    };
  } catch (error) {
    console.error("[fulfilment] booking", error instanceof CarrierError ? `${error.message} ${error.detail ?? ""}` : error);
    await db.shipment.update({ where: { orderId }, data: { status: "FAILED", lastError: errorText(error) } });
    return { ok: false, error: errorText(error) };
  }
}

/** Cancels a booking that has not been shipped yet. */
export async function cancelOrderShipment(orderId: string): Promise<Result> {
  const order = await db.order.findUnique({ where: { id: orderId }, include: { shipment: true } });
  const shipment = order?.shipment;
  if (!order || !shipment || shipment.status !== "BOOKED") return { ok: false, error: "Ingen aktiv fraktbestilling." };
  if (order.status === "SHIPPED" || order.status === "DELIVERED") {
    return { ok: false, error: "Pakken er allerede sendt og kan ikke kanselleres her." };
  }
  let cancelledAtCarrier = shipment.testMode;
  if (!shipment.testMode && shipment.shipmentNumber) {
    try {
      cancelledAtCarrier = await cancelCarrierBooking(shipment.carrier, shipment.shipmentNumber);
    } catch (error) {
      console.error("[fulfilment] cancel", error);
      return { ok: false, error: errorText(error) };
    }
  }
  await db.$transaction([
    db.shipment.update({ where: { id: shipment.id }, data: { status: "CANCELLED", cancelledAt: new Date() } }),
    db.order.update({
      where: { id: orderId },
      data: { trackingNumber: order.trackingNumber === shipment.trackingNumber ? null : order.trackingNumber },
    }),
  ]);
  return {
    ok: true,
    message: cancelledAtCarrier
      ? "Fraktbestillingen er kansellert."
      : "Bestillingen er annullert i nettbutikken. Transportøren har ikke et API for kansellering: ubrukte etiketter faktureres normalt ikke før pakken er levert inn, men kontakt transportørens kundeservice ved tvil.",
  };
}

/** Returns the label PDF, downloading and storing it if needed. */
export async function shipmentLabel(orderId: string) {
  const shipment = await db.shipment.findUnique({ where: { orderId } });
  if (!shipment || shipment.status !== "BOOKED") return null;
  if (shipment.labelPdf) return Buffer.from(shipment.labelPdf);
  let pdf: Buffer | null = null;
  if (shipment.labelUrl) pdf = await downloadLabel(shipment.carrier, shipment.labelUrl);
  else if (shipment.shipmentNumber) pdf = await refetchLabel(shipment.carrier, shipment.shipmentNumber);
  if (pdf) await db.shipment.update({ where: { id: shipment.id }, data: { labelPdf: new Uint8Array(pdf) } });
  return pdf;
}

/**
 * Marks the order as shipped. The reserved payment is captured first: if
 * the capture fails, the order is NOT marked as shipped.
 */
export async function shipOrder(orderId: string, manualTrackingNumber?: string | null): Promise<Result> {
  const order = await db.order.findUnique({ where: { id: orderId }, include: { shipment: true } });
  if (!order) return { ok: false, error: "Fant ikke ordren." };
  if (!["PAID", "PROCESSING", "SHIPPED"].includes(order.status)) {
    return { ok: false, error: "Ordren kan ikke merkes som sendt i denne statusen." };
  }

  let paymentStatus = order.paymentStatus;
  try {
    paymentStatus = await captureOrderPayment(order);
  } catch (error) {
    console.error("[fulfilment] capture", error);
    return { ok: false, error: `Beløpet kunne ikke trekkes, så ordren er ikke merket som sendt. ${errorText(error)}` };
  }

  const booked = order.shipment?.status === "BOOKED" && !order.shipment.testMode ? order.shipment : null;
  const trackingNumber = booked?.trackingNumber ?? manualTrackingNumber ?? order.trackingNumber;
  const updated = await db.order.update({
    where: { id: orderId },
    data: {
      status: "SHIPPED",
      paymentStatus,
      trackingNumber,
      paymentCapturedAt: paymentStatus === "CAPTURED" && !order.paymentCapturedAt ? new Date() : order.paymentCapturedAt,
    },
  });

  let emailNote = "";
  if (!order.shippedEmailSentAt) {
    const claimed = await db.order.updateMany({
      where: { id: orderId, shippedEmailSentAt: null },
      data: { shippedEmailSentAt: new Date() },
    });
    if (claimed.count === 1) {
      const sent = await sendShippedEmail(updated, booked).catch(() => false);
      if (!sent) await db.order.update({ where: { id: orderId }, data: { shippedEmailSentAt: null } });
      emailNote = sent
        ? " Kunden har fått e-post med sporing."
        : " (E-post er ikke konfigurert – kunden ble ikke varslet.)";
    }
  }
  const captured = paymentStatus === "CAPTURED" && order.paymentStatus !== "CAPTURED" ? " Beløpet er trukket." : "";
  return { ok: true, message: `Ordren er merket som sendt.${captured}${emailNote}` };
}
