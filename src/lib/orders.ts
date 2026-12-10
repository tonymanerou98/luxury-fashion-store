import "server-only";
import crypto from "node:crypto";
import { revalidateTag } from "next/cache";
import { db } from "./db";
import { PRODUCTS_TAG } from "./products";
import { toProduct } from "./catalog";
import type { CheckoutInput } from "./checkout-schema";
import { SHIPPING_METHODS, shippingPriceNok, type ShippingMethodId } from "./shipping";

export { ORDER_STATUSES, PAYMENT_STATUSES, type OrderStatus } from "./order-status";

export class CheckoutError extends Error {}

function newOrderNumber() {
  return `LF-${crypto.randomInt(100000, 999999)}`;
}

/**
 * Creates an order from a validated checkout. Prices, availability and
 * shipping are always recomputed from the database: the client cart is
 * never trusted for amounts.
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
      unitPriceOre: product.price * 100,
      quantity: line.quantity,
    };
  });

  for (const [id, qty] of quantities) {
    const product = products.get(id)!;
    if (product.stock < qty) {
      throw new CheckoutError(
        product.stock === 0
          ? `${product.name} er utsolgt.`
          : `Kun ${product.stock} igjen av ${product.name}.`,
      );
    }
  }

  const subtotalOre = items.reduce((sum, i) => sum + i.unitPriceOre * i.quantity, 0);
  const method = input.shippingMethod as ShippingMethodId;
  const shippingOre = shippingPriceNok(method, subtotalOre / 100) * 100;

  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      return await db.order.create({
        data: {
          number: newOrderNumber(),
          paymentProvider: input.paymentProvider,
          customerName: input.customerName,
          email: input.email.toLowerCase(),
          phone: input.phone,
          addressLine1: input.addressLine1,
          addressLine2: input.addressLine2 || null,
          postalCode: input.postalCode,
          city: input.city,
          shippingMethod: method,
          subtotalOre,
          shippingOre,
          totalOre: subtotalOre + shippingOre,
          notes: input.notes || null,
          items: { create: items },
        },
        include: { items: true },
      });
    } catch (error) {
      const isDuplicate =
        error instanceof Error && "code" in error && (error as { code: string }).code === "P2002";
      if (!isDuplicate) throw error;
    }
  }
  throw new Error("Kunne ikke generere ordrenummer.");
}

export function shippingLabel(id: string) {
  const m = SHIPPING_METHODS.find((s) => s.id === id);
  return m ? `${m.label} (${m.carrier})` : id;
}

/**
 * Marks an order as paid once a provider has confirmed it. Idempotent:
 * webhooks and return-page checks may both call this.
 */
export async function markOrderPaid(orderId: string, paymentStatus: "AUTHORIZED" | "CAPTURED") {
  await db.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id: orderId }, include: { items: true } });
    if (!order) return;

    if (!order.stockDeducted) {
      for (const item of order.items) {
        if (!item.productId) continue;
        await tx.product.update({
          where: { id: item.productId },
          data: { stock: { decrement: item.quantity } },
        });
      }
    }

    await tx.order.update({
      where: { id: orderId },
      data: {
        status: order.status === "PENDING_PAYMENT" ? "PAID" : order.status,
        paymentStatus:
          order.paymentStatus === "CAPTURED" ? "CAPTURED" : paymentStatus,
        stockDeducted: true,
      },
    });
  });
  revalidateTag(PRODUCTS_TAG, "max");
}

export async function markPaymentFailed(orderId: string) {
  await db.order.updateMany({
    where: { id: orderId, status: "PENDING_PAYMENT" },
    data: { paymentStatus: "FAILED" },
  });
}
