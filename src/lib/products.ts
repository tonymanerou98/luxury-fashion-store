import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import type { Prisma } from "@prisma/client";
import { db, insensitive } from "./db";
import {
  toProduct,
  type CategorySlug,
  type ConditionSlug,
  type GenderSlug,
  type ListingType,
  type SortValue,
} from "./catalog";

/** Cache tag for every catalogue read; invalidated when products or stock change. */
export const PRODUCTS_TAG = "products";

function cacheCatalog() {
  cacheTag(PRODUCTS_TAG);
  cacheLife("hours");
}

export interface ProductFilters {
  query?: string;
  category?: CategorySlug;
  gender?: GenderSlug;
  sizes?: string[];
  colors?: string[];
  minPrice?: number;
  maxPrice?: number;
  sort?: SortValue;
  listingType?: ListingType;
  conditions?: ConditionSlug[];
}

function orderBy(sort?: SortValue): Prisma.ProductOrderByWithRelationInput {
  switch (sort) {
    case "pris-lav":
      return { price: "asc" };
    case "pris-hoy":
      return { price: "desc" };
    case "navn":
      return { name: "asc" };
    default:
      return { createdAt: "desc" };
  }
}

export async function getProducts(filters: ProductFilters = {}) {
  "use cache";
  cacheCatalog();
  const where: Prisma.ProductWhereInput = { active: true };

  if (filters.category) where.category = filters.category;
  if (filters.listingType) where.listingType = filters.listingType;
  if (filters.conditions?.length) {
    where.listingType = "brukt";
    where.condition = { in: filters.conditions };
  }
  // "Herre" and "Dame" pages also include unisex pieces.
  if (filters.gender) where.gender = { in: [filters.gender, "unisex"] };
  if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
    where.price = { gte: filters.minPrice, lte: filters.maxPrice };
  }
  if (filters.query) {
    const q = filters.query.trim();
    where.OR = [
      { name: { contains: q, ...insensitive } },
      { description: { contains: q, ...insensitive } },
      { category: { contains: q.toLowerCase() } },
    ];
  }

  const rows = await db.product.findMany({ where, orderBy: orderBy(filters.sort) });
  let products = rows.map(toProduct);

  // Sizes and colours are stored as JSON, so they are filtered in memory.
  if (filters.sizes?.length) {
    products = products.filter((p) => p.sizes.some((s) => filters.sizes!.includes(s)));
  }
  if (filters.colors?.length) {
    const wanted = filters.colors.map((c) => c.toLowerCase());
    products = products.filter((p) => p.colors.some((c) => wanted.includes(c.name.toLowerCase())));
  }
  return products;
}

export async function getFeaturedProducts(limit = 8) {
  "use cache";
  cacheCatalog();
  const rows = await db.product.findMany({
    where: { active: true, featured: true },
    orderBy: { createdAt: "desc" },
    take: limit,
  });
  return rows.map(toProduct);
}

export async function getProductBySlug(slug: string) {
  "use cache";
  cacheCatalog();
  const row = await db.product.findUnique({ where: { slug } });
  return row && row.active ? toProduct(row) : null;
}

export async function getRelatedProducts(productId: string, category: string, limit = 4) {
  "use cache";
  cacheCatalog();
  const rows = await db.product.findMany({
    where: { active: true, category, id: { not: productId } },
    take: limit,
  });
  return rows.map(toProduct);
}

/** Distinct colour names across the active catalogue, for the filter panel. */
export async function getAllProductSlugs() {
  "use cache";
  cacheCatalog();
  const rows = await db.product.findMany({ where: { active: true }, select: { slug: true } });
  return rows.map((r) => r.slug);
}

export async function getAvailableColors() {
  "use cache";
  cacheCatalog();
  const rows = await db.product.findMany({ where: { active: true }, select: { colors: true } });
  const map = new Map<string, string>();
  for (const row of rows) {
    for (const c of JSON.parse(row.colors) as { name: string; hex: string }[]) {
      if (!map.has(c.name)) map.set(c.name, c.hex);
    }
  }
  return [...map.entries()].map(([name, hex]) => ({ name, hex }));
}
