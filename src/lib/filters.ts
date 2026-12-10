import {
  ALL_SIZES,
  SORT_OPTIONS,
  isCategory,
  isCondition,
  isGender,
  isListingType,
  type ConditionSlug,
  type SortValue,
} from "./catalog";
import type { ProductFilters } from "./products";

export type SearchParams = Record<string, string | string[] | undefined>;

export const PRICE_RANGES = [
  { value: "0-999", label: "Under kr 1 000", min: 0, max: 999 },
  { value: "1000-1999", label: "kr 1 000 – 1 999", min: 1000, max: 1999 },
  { value: "2000-3999", label: "kr 2 000 – 3 999", min: 2000, max: 3999 },
  { value: "4000-", label: "Over kr 4 000", min: 4000, max: undefined },
] as const;

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function list(value: string | string[] | undefined) {
  return (first(value) ?? "").split(",").map((v) => v.trim()).filter(Boolean);
}

/** Parses URL search params (Norwegian keys) into product filters. */
export function parseFilters(params: SearchParams): ProductFilters {
  const sort = first(params.sorter);
  const price = PRICE_RANGES.find((p) => p.value === first(params.pris));
  const category = first(params.kategori);
  const gender = first(params.kjonn);
  const listingType = first(params.tilstand);
  return {
    query: first(params.q)?.slice(0, 60) || undefined,
    sizes: list(params.str).filter((s) => (ALL_SIZES as readonly string[]).includes(s)),
    colors: list(params.farge).slice(0, 10),
    minPrice: price?.min,
    maxPrice: price?.max,
    sort: SORT_OPTIONS.some((o) => o.value === sort) ? (sort as SortValue) : undefined,
    category: category && isCategory(category) ? category : undefined,
    gender: gender && (gender === "herre" || gender === "dame") && isGender(gender) ? gender : undefined,
    listingType: listingType && isListingType(listingType) ? listingType : undefined,
    conditions: list(params.stand).filter(isCondition) as ConditionSlug[],
  };
}
