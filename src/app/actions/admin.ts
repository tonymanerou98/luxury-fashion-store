"use server";

import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { PRODUCTS_TAG } from "@/lib/products";
import { db } from "@/lib/db";
import { ALL_SIZES, CATEGORIES, GENDERS } from "@/lib/catalog";
import { ORDER_STATUSES, type OrderStatus } from "@/lib/order-status";
import { slugify } from "@/lib/utils";
import { isStripeConfigured, isVippsConfigured } from "@/lib/config";
import { cancelVippsPayment, captureVippsPayment, refundVippsPayment } from "@/lib/payments/vipps";
import { refundStripeSession } from "@/lib/payments/stripe";

export interface FormState {
  error?: string;
  fieldErrors?: Record<string, string>;
  success?: string;
}

const colorLine = /^(.+?)\s+(#[0-9a-fA-F]{6})$/;

const productSchema = z.object({
  name: z.string().trim().min(2, "Navn er påkrevd").max(120),
  slug: z.string().trim().max(120).optional(),
  description: z.string().trim().min(10, "Beskrivelsen må være minst 10 tegn").max(4000),
  price: z.coerce.number().int("Hele kroner").min(1, "Pris må være over 0").max(1_000_000),
  compareAtPrice: z.union([z.literal(""), z.coerce.number().int().min(1).max(1_000_000)]).optional(),
  category: z.enum(CATEGORIES.map((c) => c.slug) as [string, ...string[]], { message: "Velg kategori" }),
  gender: z.enum(GENDERS.map((g) => g.slug) as [string, ...string[]], { message: "Velg kjønn" }),
  sizes: z.array(z.enum(ALL_SIZES)).min(1, "Velg minst én størrelse"),
  colors: z
    .string()
    .transform((v) => v.split("\n").map((l) => l.trim()).filter(Boolean))
    .pipe(
      z
        .array(z.string().regex(colorLine, "Bruk formatet «Navn #RRGGBB» – én farge per linje"))
        .min(1, "Legg inn minst én farge"),
    ),
  images: z
    .string()
    .transform((v) => v.split("\n").map((l) => l.trim()).filter(Boolean))
    .pipe(
      z
        .array(z.string().regex(/^(\/|https:\/\/)\S+$/, "Bilder må være en sti som /images/... eller en https-URL"))
        .min(1, "Legg inn minst ett bilde"),
    ),
  stock: z.coerce.number().int().min(0, "Lager kan ikke være negativt").max(100_000),
  featured: z.boolean(),
  active: z.boolean(),
});

function parseProduct(formData: FormData) {
  return productSchema.safeParse({
    name: formData.get("name"),
    slug: formData.get("slug") || undefined,
    description: formData.get("description"),
    price: formData.get("price"),
    compareAtPrice: formData.get("compareAtPrice") ?? "",
    category: formData.get("category"),
    gender: formData.get("gender"),
    sizes: formData.getAll("sizes"),
    colors: formData.get("colors") ?? "",
    images: formData.get("images") ?? "",
    stock: formData.get("stock"),
    featured: formData.get("featured") === "on",
    active: formData.get("active") === "on",
  });
}

function toFieldErrors(error: z.ZodError) {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) fieldErrors[String(issue.path[0])] ??= issue.message;
  return fieldErrors;
}

function revalidateShop() {
  updateTag(PRODUCTS_TAG);
}

export async function saveProduct(productId: string | null, _prev: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const parsed = parseProduct(formData);
  if (!parsed.success) return { error: "Kontroller feltene.", fieldErrors: toFieldErrors(parsed.error) };

  const p = parsed.data;
  const slug = slugify(p.slug || p.name);
  if (!slug) return { fieldErrors: { slug: "Ugyldig URL-navn" } };

  const clash = await db.product.findFirst({ where: { slug, NOT: productId ? { id: productId } : undefined } });
  if (clash) return { fieldErrors: { slug: "Et annet produkt bruker allerede dette URL-navnet" } };

  const data = {
    slug,
    name: p.name,
    description: p.description,
    price: p.price,
    compareAtPrice: p.compareAtPrice === "" || p.compareAtPrice === undefined ? null : p.compareAtPrice,
    category: p.category,
    gender: p.gender,
    sizes: JSON.stringify(ALL_SIZES.filter((s) => p.sizes.includes(s))),
    colors: JSON.stringify(
      p.colors.map((line) => {
        const [, name, hex] = line.match(colorLine)!;
        return { name: name.trim(), hex: hex.toUpperCase() };
      }),
    ),
    images: JSON.stringify(p.images),
    stock: p.stock,
    featured: p.featured,
    active: p.active,
  };

  if (productId) await db.product.update({ where: { id: productId }, data });
  else await db.product.create({ data });

  revalidateShop();
  redirect("/admin/produkter?lagret=1");
}

export async function deleteProduct(productId: string) {
  await requireAdmin();
  await db.product.delete({ where: { id: productId } });
  revalidateShop();
}

export async function toggleProductActive(productId: string) {
  await requireAdmin();
  const product = await db.product.findUnique({ where: { id: productId } });
  if (!product) return;
  await db.product.update({ where: { id: productId }, data: { active: !product.active } });
  revalidateShop();
}

async function restock(orderId: string) {
  const order = await db.order.findUnique({ where: { id: orderId }, include: { items: true } });
  if (!order?.stockDeducted) return;
  await db.$transaction([
    ...order.items
      .filter((i) => i.productId)
      .map((i) => db.product.update({ where: { id: i.productId! }, data: { stock: { increment: i.quantity } } })),
    db.order.update({ where: { id: orderId }, data: { stockDeducted: false } }),
  ]);
}

export async function updateOrder(orderId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const status = String(formData.get("status")) as OrderStatus;
  const trackingNumber = String(formData.get("trackingNumber") ?? "").trim().slice(0, 60) || null;
  if (!(status in ORDER_STATUSES)) return { error: "Ugyldig status." };

  const order = await db.order.findUnique({ where: { id: orderId } });
  if (!order) return { error: "Fant ikke ordren." };

  let paymentStatus = order.paymentStatus;
  try {
    const vipps = order.paymentProvider === "vipps" && order.paymentReference && isVippsConfigured();
    const stripe = order.paymentProvider === "stripe" && order.paymentReference && isStripeConfigured();

    // Vipps: capture when the goods are shipped (required by Norwegian law).
    if (vipps && status === "SHIPPED" && order.paymentStatus === "AUTHORIZED") {
      await captureVippsPayment(order.paymentReference!, order.totalOre);
      paymentStatus = "CAPTURED";
    }
    if (status === "CANCELLED" && order.status !== "CANCELLED") {
      if (vipps && order.paymentStatus === "AUTHORIZED") {
        await cancelVippsPayment(order.paymentReference!);
        paymentStatus = "FAILED";
      } else if (order.paymentStatus === "CAPTURED") {
        return { error: "Ordren er allerede belastet. Velg «Refundert» for å tilbakebetale kunden." };
      }
      await restock(orderId);
      updateTag(PRODUCTS_TAG);
    }
    if (status === "REFUNDED" && order.status !== "REFUNDED") {
      if (order.paymentStatus !== "CAPTURED") return { error: "Bare belastede ordrer kan refunderes." };
      if (vipps) await refundVippsPayment(order.paymentReference!, order.totalOre);
      else if (stripe) await refundStripeSession(order.paymentReference!);
      else return { error: "Betalingsleverandøren er ikke konfigurert – refunder manuelt." };
      await restock(orderId);
      updateTag(PRODUCTS_TAG);
    }
  } catch (error) {
    console.error("[admin] payment operation", error);
    return { error: "Betalingsoperasjonen feilet. Se serverloggen for detaljer." };
  }

  await db.order.update({ where: { id: orderId }, data: { status, trackingNumber, paymentStatus } });
  revalidatePath("/admin", "layout");
  return { success: "Ordren er oppdatert." };
}

export async function toggleMessageHandled(id: string) {
  await requireAdmin();
  const msg = await db.contactMessage.findUnique({ where: { id } });
  if (!msg) return;
  await db.contactMessage.update({ where: { id }, data: { handled: !msg.handled } });
  revalidatePath("/admin/meldinger");
}
