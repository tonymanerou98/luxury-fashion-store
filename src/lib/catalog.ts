import type { Product as DbProduct } from "@prisma/client";

export const CATEGORIES = [
  { slug: "t-skjorter", label: "T-skjorter", singular: "T-skjorte" },
  { slug: "hettegensere", label: "Hettegensere", singular: "Hettegenser" },
  { slug: "jakker", label: "Jakker", singular: "Jakke" },
  { slug: "bukser", label: "Bukser", singular: "Bukse" },
] as const;

export type CategorySlug = (typeof CATEGORIES)[number]["slug"];

export const GENDERS = [
  { slug: "herre", label: "Herre" },
  { slug: "dame", label: "Dame" },
  { slug: "unisex", label: "Unisex" },
] as const;

export type GenderSlug = (typeof GENDERS)[number]["slug"];

export const ALL_SIZES = ["XS", "S", "M", "L", "XL", "XXL"] as const;

export const SORT_OPTIONS = [
  { value: "nyeste", label: "Nyeste" },
  { value: "pris-lav", label: "Pris: lav til høy" },
  { value: "pris-hoy", label: "Pris: høy til lav" },
  { value: "navn", label: "Navn A–Å" },
] as const;

export type SortValue = (typeof SORT_OPTIONS)[number]["value"];

export interface ProductColor {
  name: string;
  hex: string;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  description: string;
  price: number;
  compareAtPrice: number | null;
  category: CategorySlug;
  gender: GenderSlug;
  sizes: string[];
  colors: ProductColor[];
  images: string[];
  stock: number;
  featured: boolean;
  active: boolean;
  createdAt: string;
}

function parseJson<T>(value: string, fallback: T): T {
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

export function isCategory(value: string): value is CategorySlug {
  return CATEGORIES.some((c) => c.slug === value);
}

export function isGender(value: string): value is GenderSlug {
  return GENDERS.some((g) => g.slug === value);
}

export function categoryLabel(slug: string) {
  return CATEGORIES.find((c) => c.slug === slug)?.label ?? slug;
}

export function genderLabel(slug: string) {
  return GENDERS.find((g) => g.slug === slug)?.label ?? slug;
}

/** Converts a database row into a plain, serialisable product object. */
export function toProduct(row: DbProduct): Product {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description,
    price: row.price,
    compareAtPrice: row.compareAtPrice,
    category: (isCategory(row.category) ? row.category : "t-skjorter") as CategorySlug,
    gender: (isGender(row.gender) ? row.gender : "unisex") as GenderSlug,
    sizes: parseJson<string[]>(row.sizes, []),
    colors: parseJson<ProductColor[]>(row.colors, []),
    images: parseJson<string[]>(row.images, []),
    stock: row.stock,
    featured: row.featured,
    active: row.active,
    createdAt: row.createdAt.toISOString(),
  };
}
