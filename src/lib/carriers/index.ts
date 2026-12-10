import "server-only";
import crypto from "node:crypto";
import { SHIPPING_METHODS } from "../shipping";
import {
  defaultParcel,
  fixedRatesEnabled,
  freeShippingThresholdOre,
  isBringConfigured,
  isHelthjemConfigured,
  isPostNordConfigured,
  itemWeightGrams,
} from "./config";
import { bringBook, bringLabel, bringOptions } from "./bring";
import { postnordBook, postnordLabel, postnordOptions, postnordTracking } from "./postnord";
import { helthjemBook, helthjemCancel, helthjemLabel, helthjemOptions, helthjemTracking } from "./helthjem";
import {
  CarrierError,
  type BookingInput,
  type BookingResult,
  type CarrierId,
  type CarrierOption,
  type DeliveryKind,
  type Parcel,
  type PickupPoint,
  type Recipient,
  type TrackingEvent,
} from "./types";

export * from "./types";
export { carrierStatus, defaultParcel, itemWeightGrams } from "./config";

export const CARRIER_NAMES: Record<CarrierId, string> = {
  bring: "Posten / Bring",
  postnord: "PostNord",
  helthjem: "Helthjem",
  fixed: "Butikkens fraktpris",
};

/** What the browser receives for each delivery option. */
export interface ShippingOption {
  id: string;
  carrier: CarrierId;
  carrierName: string;
  serviceCode: string;
  kind: DeliveryKind;
  name: string;
  description?: string;
  eta?: string;
  /** Price the customer pays, in øre (0 when free shipping applies) */
  priceOre: number;
  /** Price before the shop's free-shipping offer, in øre */
  fullPriceOre: number;
  pickupPoints?: PickupPoint[];
  /** Signed quote, sent back with the order so the price cannot be altered */
  quote: string;
}

interface QuotePayload {
  v: 1;
  id: string;
  carrier: CarrierId;
  serviceCode: string;
  name: string;
  kind: DeliveryKind;
  carrierPriceOre: number;
  freeEligible: boolean;
  postalCode: string;
  weightGrams: number;
  pickupPoints: { id: string; name: string; address: string }[];
  exp: number;
}

const QUOTE_TTL_MS = 60 * 60_000;

function quoteKey() {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) throw new Error("AUTH_SECRET mangler eller er for kort.");
  return crypto.createHash("sha256").update(`shipping-quote:${secret}`).digest();
}

function signQuote(payload: QuotePayload) {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto.createHmac("sha256", quoteKey()).update(body).digest("base64url");
  return `${body}.${sig}`;
}

export function verifyQuote(token: string): QuotePayload | null {
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const expected = crypto.createHmac("sha256", quoteKey()).update(body).digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString()) as QuotePayload;
    return payload.v === 1 && payload.exp > Date.now() ? payload : null;
  } catch {
    return null;
  }
}

/** The shop's free-shipping offer applies to pickup point and parcel locker deliveries. */
export function customerShippingOre(quote: Pick<QuotePayload, "carrierPriceOre" | "freeEligible">, subtotalOre: number) {
  const threshold = freeShippingThresholdOre();
  if (quote.freeEligible && threshold > 0 && subtotalOre >= threshold) return 0;
  return quote.carrierPriceOre;
}

export function cartWeightGrams(lines: { quantity: number; product: { weightGrams: number | null; category: string } }[]) {
  return lines.reduce((sum, l) => sum + itemWeightGrams(l.product) * l.quantity, 0);
}

type Provider = (r: Recipient, p: Parcel) => Promise<CarrierOption[]>;

function activeProviders(): [Exclude<CarrierId, "fixed">, Provider][] {
  const list: [Exclude<CarrierId, "fixed">, Provider][] = [];
  if (isBringConfigured()) list.push(["bring", bringOptions]);
  if (isPostNordConfigured()) list.push(["postnord", postnordOptions]);
  if (isHelthjemConfigured()) list.push(["helthjem", helthjemOptions]);
  return list;
}

const KIND_ORDER: Record<DeliveryKind, number> = { pickup: 0, locker: 1, mailbox: 2, home: 3 };

/**
 * Real delivery options for an address and cart, from every configured carrier.
 * A carrier that fails or does not cover the address is simply left out.
 */
export async function getShippingOptions(input: {
  recipient: Recipient;
  weightGrams: number;
  subtotalOre: number;
}): Promise<{ options: ShippingOption[]; failed: string[] }> {
  const parcel = defaultParcel(input.weightGrams);
  const failed: string[] = [];
  const raw: CarrierOption[] = [];

  await Promise.all(
    activeProviders().map(async ([carrier, provider]) => {
      try {
        raw.push(...(await provider(input.recipient, parcel)));
      } catch (error) {
        failed.push(CARRIER_NAMES[carrier]);
        console.error(`[shipping] ${carrier}`, error instanceof CarrierError ? `${error.message} ${error.detail ?? ""}` : error);
      }
    }),
  );

  const exp = Date.now() + QUOTE_TTL_MS;
  const options: ShippingOption[] = raw.map((o) => {
    const id = `${o.carrier}:${o.serviceCode}`;
    const freeEligible = o.kind === "pickup" || o.kind === "locker";
    const payload: QuotePayload = {
      v: 1,
      id,
      carrier: o.carrier,
      serviceCode: o.serviceCode,
      name: o.name,
      kind: o.kind,
      carrierPriceOre: o.priceOre,
      freeEligible,
      postalCode: input.recipient.postalCode,
      weightGrams: input.weightGrams,
      pickupPoints: (o.pickupPoints ?? []).map((p) => ({
        id: p.id,
        name: p.name,
        address: [p.address, `${p.postalCode} ${p.city}`.trim()].filter(Boolean).join(", "),
      })),
      exp,
    };
    return {
      id,
      carrier: o.carrier,
      carrierName: CARRIER_NAMES[o.carrier],
      serviceCode: o.serviceCode,
      kind: o.kind,
      name: o.name,
      description: o.description,
      eta: o.eta,
      priceOre: customerShippingOre(payload, input.subtotalOre),
      fullPriceOre: o.priceOre,
      pickupPoints: o.pickupPoints,
      quote: signQuote(payload),
    };
  });

  // The shop's own flat rates, only when the owner has switched them on.
  if (fixedRatesEnabled()) {
    for (const m of SHIPPING_METHODS) {
      const payload: QuotePayload = {
        v: 1,
        id: `fixed:${m.id}`,
        carrier: "fixed",
        serviceCode: m.id,
        name: m.label,
        kind: m.id === "posten-pakke" ? "pickup" : "home",
        carrierPriceOre: m.priceNok * 100,
        freeEligible: m.freeAboveThreshold,
        postalCode: input.recipient.postalCode,
        weightGrams: input.weightGrams,
        pickupPoints: [],
        exp,
      };
      options.push({
        id: payload.id,
        carrier: "fixed",
        carrierName: m.carrier,
        serviceCode: m.id,
        kind: payload.kind,
        name: m.label,
        description: m.description,
        eta: m.eta,
        priceOre: customerShippingOre(payload, input.subtotalOre),
        fullPriceOre: payload.carrierPriceOre,
        quote: signQuote(payload),
      });
    }
  }

  options.sort((a, b) => KIND_ORDER[a.kind] - KIND_ORDER[b.kind] || a.priceOre - b.priceOre);
  return { options, failed };
}

export function isShippingConfigured() {
  return activeProviders().length > 0 || fixedRatesEnabled();
}

/** Carriers whose parcels can be booked from the admin. */
export function canBook(carrier: string | null | undefined) {
  return (
    (carrier === "bring" && isBringConfigured()) ||
    (carrier === "postnord" && isPostNordConfigured()) ||
    (carrier === "helthjem" && isHelthjemConfigured())
  );
}

export async function bookShipment(carrier: string, input: BookingInput): Promise<BookingResult> {
  if (!canBook(carrier)) throw new CarrierError("Transportøren er ikke konfigurert.");
  if (carrier === "bring") return bringBook(input);
  if (carrier === "postnord") return postnordBook(input);
  return helthjemBook(input);
}

/** Downloads a label that the carrier only returned as a link. */
export async function downloadLabel(carrier: string, labelUrl: string) {
  if (carrier === "bring") return bringLabel(labelUrl);
  if (carrier === "postnord") return postnordLabel(labelUrl);
  throw new CarrierError("Etiketten kan ikke lastes ned.");
}

export async function refetchLabel(carrier: string, shipmentNumber: string) {
  if (carrier === "helthjem") return helthjemLabel(shipmentNumber);
  return null;
}

/**
 * Cancels a booked parcel. Only Helthjem documents a cancellation endpoint.
 * For Bring and PostNord the booking is voided in the shop, and the admin is
 * told to contact the carrier (customer service) if the parcel must be cancelled.
 */
export async function cancelCarrierBooking(carrier: string, shipmentNumber: string) {
  if (carrier === "helthjem" && isHelthjemConfigured()) {
    await helthjemCancel(shipmentNumber);
    return true;
  }
  return false;
}

export async function trackingEvents(carrier: string, trackingNumber: string): Promise<TrackingEvent[]> {
  if (carrier === "postnord" && isPostNordConfigured()) return postnordTracking(trackingNumber);
  if (carrier === "helthjem" && isHelthjemConfigured()) return helthjemTracking(trackingNumber);
  return [];
}
