import "server-only";
import type { Parcel } from "./types";
import { FREE_SHIPPING_THRESHOLD_NOK } from "../shipping";

/**
 * Where parcels are sent from (the shop's warehouse or office).
 * Required by every carrier for prices and bookings.
 */
export function shipFrom() {
  return {
    name: process.env.SHIP_FROM_NAME || process.env.NEXT_PUBLIC_COMPANY_LEGAL_NAME || "LUXURY FASHION",
    address: process.env.SHIP_FROM_ADDRESS || "",
    postalCode: process.env.SHIP_FROM_POSTAL_CODE || "",
    city: process.env.SHIP_FROM_CITY || "",
    phone: process.env.SHIP_FROM_PHONE || process.env.NEXT_PUBLIC_COMPANY_PHONE || "",
    email: process.env.SHIP_FROM_EMAIL || process.env.NEXT_PUBLIC_COMPANY_EMAIL || "",
  };
}

export function isShipFromComplete() {
  const s = shipFrom();
  return Boolean(s.address && /^\d{4}$/.test(s.postalCode) && s.city && s.phone);
}

export const isBringConfigured = () =>
  Boolean(process.env.BRING_API_UID && process.env.BRING_API_KEY && process.env.BRING_CUSTOMER_NUMBER) &&
  isShipFromComplete();

export const isPostNordConfigured = () =>
  Boolean(
    process.env.POSTNORD_CLIENT_ID && process.env.POSTNORD_CLIENT_SECRET && process.env.POSTNORD_CUSTOMER_NUMBER,
  ) && isShipFromComplete();

export const isHelthjemConfigured = () =>
  Boolean(process.env.HELTHJEM_CLIENT_ID && process.env.HELTHJEM_CLIENT_SECRET && process.env.HELTHJEM_SHOP_ID) &&
  isShipFromComplete();

/** The shop's own flat rates (manual shipping). Off unless explicitly enabled. */
export const fixedRatesEnabled = () => process.env.SHIPPING_FIXED_RATES === "true";

export function carrierStatus() {
  return {
    shipFrom: isShipFromComplete(),
    bring: isBringConfigured(),
    postnord: isPostNordConfigured(),
    helthjem: isHelthjemConfigured(),
    fixed: fixedRatesEnabled(),
  };
}

/** Free shipping on pickup point and parcel locker deliveries above this amount (0 = off). */
export function freeShippingThresholdOre() {
  return Math.round(FREE_SHIPPING_THRESHOLD_NOK * 100);
}

/** Packed weight per item when the product has no weight of its own. */
const DEFAULT_ITEM_WEIGHT_GRAMS: Record<string, number> = {
  "t-skjorter": 250,
  hettegensere: 650,
  jakker: 1400,
  bukser: 600,
};
const PACKAGING_GRAMS = 200;

export function itemWeightGrams(product: { weightGrams: number | null; category: string }) {
  return product.weightGrams ?? DEFAULT_ITEM_WEIGHT_GRAMS[product.category] ?? 600;
}

/** Default box used for price quotes; the admin can adjust it when booking. */
export function defaultParcel(totalItemGrams: number): Parcel {
  const num = (name: string, fallback: number) => {
    const v = Number(process.env[name]);
    return Number.isFinite(v) && v > 0 ? Math.round(v) : fallback;
  };
  return {
    weightGrams: Math.max(100, Math.round(totalItemGrams + PACKAGING_GRAMS)),
    lengthCm: num("PARCEL_DEFAULT_LENGTH_CM", 40),
    widthCm: num("PARCEL_DEFAULT_WIDTH_CM", 30),
    heightCm: num("PARCEL_DEFAULT_HEIGHT_CM", 10),
  };
}
