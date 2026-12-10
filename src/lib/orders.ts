import "server-only";
import crypto from "node:crypto";
import { revalidateTag } from "next/cache";
import { db } from "./db";
import { PRODUCTS_TAG } from "./products";
import { toProduct } from "./catalog";
import type { CheckoutInput } from "./checkout-schema";
import { SHIPPING_METHODS } from "./shipping";
import { CARRIER_NAMES, cartWeightGrams, customerShippingOre, verifyQuote } from "./carriers";
import { sendOrderConfirmation } from "./email";

export { ORDER_STATUSES, PAYMENT_STATUSES, type OrderStatus } from "./order-status";

export class CheckoutError extends Error {}

function newOrderNumber() {
  return `LF-${crypto.randomInt(100000, 999999)}`;
}

/** Stock changed: expire cached catalogue pages right away. */
function stockChanged() {
  revalidateTag(PRODUCTS_TAG, { expire: 0 });
}

/** URL of the customer's confirmation page, protected by a secret token. */
export function orderUrl(order: { id: string; accessToken: string | null }) {
  return `/ordre/${order.id}?t=${order.accessToken ?? ""}`;
}

/** Constant-time check of the token in the confirmation-page URL. */
export function isValidOrderToken(expected: string | null, given: string | undefined) {
  if (!expected || !given) return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(given);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/**
 * Creates an order from a validated checkout. Prices, availability and
 * shipping are always recomputed from the database: the client cart is
 * never trusted for amounts.
 *
 * Stock is reserved in the same transaction (conditional decrement), so two
 * customers can never buy the same unique second-hand piece. The
 * reservation is released if the payment fails or the order is cancelled.
 */
export async function createOrder(input: CheckoutInput) {
  const productIds = [...new Set(input.items.map((i) => i.productId))];
  const rows = await db.product.findMany({ where: { id: { in: productIds }, active: true } });
  const products = new Map(rows.map((r) => [r.id, toProduct(r)]));

  const quantities = new Map<string, number>();
  const items = input.items.map((line) => {
    const product = products.get(line.productId);
    if (!product) throw new CheckoutError("Et produkt i handlekurven er ikke lenger tilgjengelig.");
    if (!product.sizes.includes(line.size)) {
      throw new CheckoutError(`Størrelse ${line.size} finnes ikke for ${product.name}.`);
    }
    const colorIndex = product.colors.findIndex((c) => c.name === line.color);
    if (colorIndex === -1) {
      throw new CheckoutError(`Fargen ${line.color} finnes ikke for ${product.name}.`);
    }
    quantities.set(product.id, (quantities.get(product.id) ?? 0) + line.quantity);
    return {
      productId: product.id,
      name: product.name,
      image: product.images[colorIndex] ?? product.images[0] ?? "",
      size: line.size,
      color: line.color,
      condition: product.condition,
      unitPriceOre: product.price * 100,
      quantity: line.quantity,
    };
  });

  const outOfStock = (id: string) => {
    const product = products.get(id)!;
    return new CheckoutError(
      product.stock <= 0
        ? `${product.name} er dessverre utsolgt.`
        : product.listingType === "brukt" && product.stock === 1
          ? `${product.name} er et unikt plagg – det finnes bare ett eksemplar.`
          : `Kun ${product.stock} igjen av ${product.name}.`,
    );
  };
  for (const [id, qty] of quantities) if (products.get(id)!.stock < qty) throw outOfStock(id);

  const subtotalOre = items.reduce((sum, i) => sum + i.unitPriceOre * i.quantity, 0);

  // Delivery: the signed quote must match this address and this cart.
  const quote = verifyQuote(input.shippingQuote);
  if (!quote) throw new CheckoutError("Fraktprisen er utløpt. Velg leveringsmåte på nytt.");
  const weightGrams = cartWeightGrams(
    input.items.map((line) => ({ quantity: line.quantity, product: rows.find((r) => r.id === line.productId)! })),
  );
  if (quote.postalCode !== input.postalCode || quote.weightGrams !== weightGrams) {
    throw new CheckoutError("Adressen eller handlekurven er endret. Velg leveringsmåte på nytt.");
  }
  let pickupPoint: { id: string; name: string; address: string } | null = null;
  if (quote.pickupPoints.length > 0) {
    pickupPoint = quote.pickupPoints.find((p) => p.id === input.pickupPointId) ?? null;
    if (!pickupPoint) throw new CheckoutError("Velg et hentested for pakken.");
  }
  const shippingOre = customerShippingOre(quote, subtotalOre);
  const carrierName = CARRIER_NAMES[quote.carrier];

  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const order = await db.$transaction(async (tx) => {
        for (const [id, qty] of quantities) {
          const reserved = await tx.product.updateMany({
            where: { id, active: true, stock: { gte: qty } },
            data: { stock: { decrement: qty } },
          });
          if (reserved.count !== 1) throw outOfStock(id);
        }
        return tx.order.create({
          data: {
            number: newOrderNumber(),
            accessToken: crypto.randomBytes(24).toString("base64url"),
            paymentProvider: input.paymentProvider,
            customerName: input.customerName,
            email: input.email.toLowerCase(),
            phone: input.phone,
            addressLine1: input.addressLine1,
            addressLine2: input.addressLine2 || null,
            postalCode: input.postalCode,
            city: input.city,
            shippingMethod: quote.id,
            shippingCarrier: quote.carrier,
            shippingServiceCode: quote.serviceCode,
            shippingServiceName: quote.carrier === "fixed" ? quote.name : `${carrierName} – ${quote.name}`,
            shippingCostOre: quote.carrierPriceOre,
            pickupPointId: pickupPoint?.id ?? null,
            pickupPointName: pickupPoint?.name ?? null,
            pickupPointAddress: pickupPoint?.address ?? null,
            subtotalOre,
            shippingOre,
            totalOre: subtotalOre + shippingOre,
            notes: input.notes || null,
            stockDeducted: true,
            items: { create: items },
          },
          include: { items: true },
        });
      });
      stockChanged();
      return order;
    } catch (error) {
      const isDuplicate =
        error instanceof Error && "code" in error && (error as { code: string }).code === "P2002";
      if (!isDuplicate) throw error;
    }
  }
  throw new Error("Kunne ikke generere ordrenummer.");
}

/** Customer-facing name of an order's delivery method (also for orders from before carrier integration). */
export function shippingLabel(order: { shippingMethod: string; shippingServiceName?: string | null }) {
  if (order.shippingServiceName) return order.shippingServiceName;
  const m = SHIPPING_METHODS.find((s) => s.id === order.shippingMethod);
  return m ? `${m.label} (${m.carrier})` : order.shippingMethod;
}

/** Puts reserved quantities back in stock (idempotent). */
export async function releaseReservation(orderId: string) {
  const released = await db.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id: orderId }, include: { items: true } });
    if (!order?.stockDeducted) return false;
    const claimed = await tx.order.updateMany({
      where: { id: orderId, stockDeducted: true },
      data: { stockDeducted: false },
    });
    if (claimed.count !== 1) return false;
    for (const item of order.items) {
      if (!item.productId) continue;
      await tx.product.updateMany({
        where: { id: item.productId },
        data: { stock: { increment: item.quantity } },
      });
    }
    return true;
  });
  if (released) stockChanged();
  return released;
}

/**
 * Marks an order as paid once a provider has confirmed it. Idempotent:
 * webhooks and return-page checks may both call this.
 */
export async function markOrderPaid(orderId: string, paymentStatus: "AUTHORIZED" | "CAPTURED") {
  await db.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id: orderId }, include: { items: true } });
    if (!order) return;

    // Orders created before stock reservation existed, or whose reservation
    // was released (e.g. a late payment after expiry), take stock now.
    if (!order.stockDeducted) {
      for (const item of order.items) {
        if (!item.productId) continue;
        await tx.product.updateMany({
          where: { id: item.productId },
          data: { stock: { decrement: item.quantity } },
        });
      }
    }

    await tx.order.update({
      where: { id: orderId },
      data: {
        status: order.status === "PENDING_PAYMENT" ? "PAID" : order.status,
        paymentStatus: order.paymentStatus === "CAPTURED" ? "CAPTURED" : paymentStatus,
        stockDeducted: true,
      },
    });
  });
  stockChanged();
  await sendConfirmationOnce(orderId, true);
}

/** Sends the order confirmation e-mail at most once per order. */
export async function sendConfirmationOnce(orderId: string, paid: boolean) {
  const claimed = await db.order.updateMany({
    where: { id: orderId, confirmationSentAt: null },
    data: { confirmationSentAt: new Date() },
  });
  if (claimed.count !== 1) return;
  const order = await db.order.findUnique({ where: { id: orderId }, include: { items: true } });
  if (!order) return;
  try {
    const sent = await sendOrderConfirmation(order, paid);
    if (!sent) await db.order.update({ where: { id: orderId }, data: { confirmationSentAt: null } });
  } catch (error) {
    console.error("[email] ordrebekreftelse", error);
    await db.order.update({ where: { id: orderId }, data: { confirmationSentAt: null } });
  }
}

/** Payment failed, expired or was aborted: release the reserved stock. */
export async function markPaymentFailed(orderId: string) {
  const updated = await db.order.updateMany({
    where: { id: orderId, status: "PENDING_PAYMENT" },
    data: { paymentStatus: "FAILED" },
  });
  if (updated.count === 1) await releaseReservation(orderId);
}
