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

export const LISTING_TYPES = [
  { slug: "ny", label: "Ny", plural: "Nye plagg" },
  { slug: "brukt", label: "Brukt", plural: "Brukte plagg" },
] as const;

export type ListingType = (typeof LISTING_TYPES)[number]["slug"];

/** Condition scale for second-hand garments, best first. */
export const CONDITIONS = [
  {
    slug: "som-ny",
    label: "Som ny",
    level: 4,
    description: "Ingen synlige tegn på bruk. Fremstår som nytt.",
  },
  {
    slug: "svaert-god",
    label: "Svært god stand",
    level: 3,
    description: "Lite brukt, med minimale tegn på bruk.",
  },
  {
    slug: "god",
    label: "God stand",
    level: 2,
    description: "Brukt og godt ivaretatt, med noen tegn på bruk.",
  },
  {
    slug: "akseptabel",
    label: "Akseptabel stand",
    level: 1,
    description: "Tydelige tegn på bruk, men fortsatt fint å bruke.",
  },
] as const;

export type ConditionSlug = (typeof CONDITIONS)[number]["slug"];

export function isListingType(value: string): value is ListingType {
  return LISTING_TYPES.some((t) => t.slug === value);
}

export function isCondition(value: string): value is ConditionSlug {
  return CONDITIONS.some((c) => c.slug === value);
}

export function conditionInfo(slug: string | null | undefined) {
  return CONDITIONS.find((c) => c.slug === slug) ?? null;
}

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
  listingType: ListingType;
  /** Only set for second-hand products. */
  condition: ConditionSlug | null;
  conditionNote: string | null;
  featured: boolean;
  active: boolean;
  /** Shipping weight in grams, if set by the admin (else a category default is used) */
  weightGrams: number | null;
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
    listingType: isListingType(row.listingType) ? row.listingType : "ny",
    condition: row.listingType === "brukt" && row.condition && isCondition(row.condition) ? row.condition : null,
    conditionNote: row.listingType === "brukt" ? row.conditionNote : null,
    featured: row.featured,
    active: row.active,
    weightGrams: row.weightGrams ?? null,
    createdAt: row.createdAt.toISOString(),
  };
}
