import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { cartWeightGrams, getShippingOptions, isShippingConfigured } from "@/lib/carriers";
import { isSvalbardPostalCode, isValidNorwegianPostalCode } from "@/lib/shipping";
import { clientIp, rateLimit } from "@/lib/rate-limit";

const schema = z.object({
  postalCode: z.string().trim().refine(isValidNorwegianPostalCode),
  city: z.string().trim().min(2).max(100),
  addressLine1: z.string().trim().min(3).max(200),
  items: z
    .array(z.object({ productId: z.string().min(1), quantity: z.number().int().min(1).max(10) }))
    .min(1)
    .max(50),
});

/**
 * Delivery options for the checkout. Prices come from the carriers' APIs
 * (or the agreed Helthjem prices), computed for the real cart weight.
 */
export async function POST(request: Request) {
  const limit = rateLimit(`shipping:${clientIp(request.headers)}`, 40, 10 * 60_000);
  if (!limit.ok) {
    return NextResponse.json({ error: "For mange forespørsler. Vent litt og prøv igjen." }, { status: 429 });
  }
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Fyll inn adresse, postnummer og poststed." }, { status: 422 });
  }
  const input = parsed.data;
  if (isSvalbardPostalCode(input.postalCode)) {
    return NextResponse.json({ error: "Vi leverer dessverre ikke til Svalbard." }, { status: 422 });
  }
  if (!isShippingConfigured()) {
    return NextResponse.json({ options: [], failed: [], configured: false });
  }

  const products = await db.product.findMany({
    where: { id: { in: input.items.map((i) => i.productId) }, active: true },
    select: { id: true, price: true, weightGrams: true, category: true },
  });
  const byId = new Map(products.map((p) => [p.id, p]));
  const lines = input.items.flatMap((i) => {
    const product = byId.get(i.productId);
    return product ? [{ quantity: i.quantity, product }] : [];
  });
  if (lines.length === 0) return NextResponse.json({ error: "Handlekurven er tom." }, { status: 422 });

  const subtotalOre = lines.reduce((s, l) => s + l.product.price * 100 * l.quantity, 0);
  const { options, failed } = await getShippingOptions({
    recipient: {
      name: "",
      email: "",
      phone: "",
      addressLine1: input.addressLine1,
      postalCode: input.postalCode,
      city: input.city,
    },
    weightGrams: cartWeightGrams(lines),
    subtotalOre,
  });
  return NextResponse.json({ options, failed, configured: true });
}
