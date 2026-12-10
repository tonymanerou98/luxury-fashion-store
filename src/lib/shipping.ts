/**
 * Delivery within Norway.
 *
 * Real prices come from the carrier APIs (src/lib/carriers). The flat rates
 * below are the shop's own prices for manual shipping, offered only when
 * SHIPPING_FIXED_RATES=true.
 */

/** Free shipping to pickup points and parcel lockers above this amount (0 = no offer). */
export const FREE_SHIPPING_THRESHOLD_NOK = (() => {
  const raw = process.env.NEXT_PUBLIC_FREE_SHIPPING_THRESHOLD_NOK;
  const n = raw === undefined || raw === "" ? 1500 : Number(raw);
  return Number.isFinite(n) && n > 0 ? n : 0;
})();

export const CARRIERS_TEXT = "Posten / Bring, PostNord og Helthjem";

export const SHIPPING_METHODS = [
  {
    id: "posten-pakke",
    label: "Pakke til hentested",
    carrier: "Posten / Bring",
    description: "Hent pakken på nærmeste post i butikk eller pakkeautomat.",
    eta: "2–4 virkedager",
    priceNok: 99,
    freeAboveThreshold: true,
  },
  {
    id: "posten-hjem",
    label: "Pakke levert hjem",
    carrier: "Posten / Bring",
    description: "Levert på døren på kvelden, med varsel på SMS.",
    eta: "2–5 virkedager",
    priceNok: 149,
    freeAboveThreshold: false,
  },
  {
    id: "bring-ekspress",
    label: "Ekspress neste dag",
    carrier: "Bring",
    description: "Bestill før kl. 14 for levering neste virkedag (de fleste postnumre).",
    eta: "1 virkedag",
    priceNok: 249,
    freeAboveThreshold: false,
  },
] as const;

export type ShippingMethodId = (typeof SHIPPING_METHODS)[number]["id"];

export function isShippingMethod(id: string): id is ShippingMethodId {
  return SHIPPING_METHODS.some((m) => m.id === id);
}

export function shippingPriceNok(methodId: ShippingMethodId, subtotalNok: number) {
  const method = SHIPPING_METHODS.find((m) => m.id === methodId)!;
  if (method.freeAboveThreshold && subtotalNok >= FREE_SHIPPING_THRESHOLD_NOK) return 0;
  return method.priceNok;
}

/** Norwegian postal codes are exactly four digits (0001–9991). */
export function isValidNorwegianPostalCode(code: string) {
  return /^\d{4}$/.test(code) && code !== "0000";
}

/**
 * Svalbard (9170–9179) is outside the Norwegian VAT area, so prices incl.
 * 25 % MVA do not apply there. Deliveries are limited to mainland Norway.
 */
export function isSvalbardPostalCode(code: string) {
  return /^917\d$/.test(code);
}
