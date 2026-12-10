import "server-only";
import { carrierFetch, carrierJson, tokenCache } from "./http";
import { shipFrom } from "./config";
import {
  CarrierError,
  type BookingInput,
  type BookingResult,
  type CarrierOption,
  type DeliveryKind,
  type Parcel,
  type PickupPoint,
  type Recipient,
  type TrackingEvent,
} from "./types";

/**
 * Helthjem integration (developer.helthjem.no).
 *  - Single Address Check: confirms that a delivery method covers the address
 *  - Nearby Service Points: closest service points / parcel lockers
 *  - Bookings, labels, tracking and cancellation
 *
 * Helthjem has no price API: prices come from the customer agreement and
 * are entered by the shop owner (HELTHJEM_PRICE_*_NOK). An option without
 * an agreed price is never shown.
 */

const BASE = () =>
  (
    process.env.HELTHJEM_API_URL ||
    (process.env.HELTHJEM_ENV === "test" ? "https://api.pre.helthjem.no" : "https://api.helthjem.no")
  ).replace(/\/$/, "");

/** Stand-alone transport solutions (one freight product each), so the customer gets exactly what they chose. */
const SERVICES: Record<
  string,
  { kind: DeliveryKind; name: string; description: string; priceEnv: string; maxGrams?: number }
> = {
  "2": {
    kind: "home",
    name: "Helthjem hjemlevering",
    description: "Levert på døren, ofte samme kveld eller natt.",
    priceEnv: "HELTHJEM_PRICE_HOME_NOK",
    maxGrams: 5000,
  },
  "86": {
    kind: "pickup",
    name: "Helthjem hentested",
    description: "Hent pakken i butikk eller kiosk i nærheten.",
    priceEnv: "HELTHJEM_PRICE_SERVICE_POINT_NOK",
  },
  "137": {
    kind: "locker",
    name: "Helthjem pakkeboks",
    description: "Hent pakken i en Helthjem pakkeboks med PIN-kode.",
    priceEnv: "HELTHJEM_PRICE_LOCKER_NOK",
    maxGrams: 5000,
  },
};

function agreedPriceOre(serviceCode: string) {
  const raw = process.env[SERVICES[serviceCode].priceEnv];
  const nok = raw ? Number(raw.replace(",", ".")) : NaN;
  return Number.isFinite(nok) && nok >= 0 ? Math.round(nok * 100) : null;
}

const shopId = () => Number(process.env.HELTHJEM_SHOP_ID);
const tokens = tokenCache();

async function token() {
  return tokens.get(async () => {
    const data = await carrierJson<{ token: string; expires_in: number }>("Helthjem", `${BASE()}/auth/oauth2/v1/token`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        client_id: process.env.HELTHJEM_CLIENT_ID,
        client_secret: process.env.HELTHJEM_CLIENT_SECRET,
        grant_type: "client_credentials",
      }),
    });
    return { token: data.token, expiresInSeconds: Number(data.expires_in) || 3600 };
  });
}

async function authHeaders(extra: Record<string, string> = {}) {
  return { Authorization: `Bearer ${await token()}`, Accept: "application/json", ...extra };
}

async function post<T>(path: string, body: unknown, extra: Record<string, string> = {}, timeoutMs?: number) {
  return carrierJson<T>("Helthjem", `${BASE()}${path}`, {
    method: "POST",
    headers: await authHeaders({ "Content-Type": "application/json", ...extra }),
    body: JSON.stringify(body),
    timeoutMs,
  });
}

/** True when the transport solution covers the address (400 no.carrier.support = not covered). */
async function covers(transportSolutionId: number, recipient: Recipient, parcel: Parcel) {
  try {
    await post("/parcels/v1/addresses/find/single", {
      shopId: shopId(),
      transportSolutionId,
      customerName: recipient.name || "Kunde",
      address: recipient.addressLine1,
      zipCode: recipient.postalCode,
      postalName: recipient.city,
      countryCode: "NO",
      weight: parcel.weightGrams,
    });
    return true;
  } catch (error) {
    if (error instanceof CarrierError && error.detail?.includes("no.carrier.support")) return false;
    throw error;
  }
}

interface NearbyResponse {
  freightProducts?: {
    servicePoints?: {
      servicePointExternalId: string;
      servicePointName: string;
      visitingAddress?: { streetName?: string; streetNumber?: string; postalCode?: string; postalName?: string };
      openingHours?: { day: string; from1?: string; to1?: string }[];
      servicePointCoordinates?: { northing?: number; easting?: number }[];
      type?: string;
    }[];
  }[];
}

const DAY_NO: Record<string, string> = {
  MONDAY: "Man",
  TUESDAY: "Tir",
  WEDNESDAY: "Ons",
  THURSDAY: "Tor",
  FRIDAY: "Fre",
  SATURDAY: "Lør",
  SUNDAY: "Søn",
};

async function nearby(transportSolutionId: number, recipient: Recipient, kind: "pickup" | "locker") {
  const data = await post<NearbyResponse>("/parcels/v1/service-points/nearby", {
    shopId: shopId(),
    transportSolutionId,
    streetAddress: recipient.addressLine1,
    zipCode: recipient.postalCode,
    postalName: recipient.city,
    countryCode: "NO",
  });
  const points: PickupPoint[] = [];
  for (const fp of data.freightProducts ?? []) {
    for (const sp of fp.servicePoints ?? []) {
      const a = sp.visitingAddress ?? {};
      const c = sp.servicePointCoordinates?.[0];
      points.push({
        id: String(sp.servicePointExternalId),
        name: sp.servicePointName,
        address: [a.streetName, a.streetNumber].filter(Boolean).join(" "),
        postalCode: a.postalCode ?? "",
        city: a.postalName ?? "",
        latitude: c?.northing,
        longitude: c?.easting,
        openingHours: sp.openingHours
          ?.map((h) => `${DAY_NO[h.day] ?? h.day} ${h.from1 ?? ""}–${h.to1 ?? ""}`)
          .join(", "),
        kind,
      });
    }
  }
  return points;
}

export function helthjemServiceCodes() {
  return Object.keys(SERVICES).filter((code) => agreedPriceOre(code) !== null);
}

export async function helthjemOptions(recipient: Recipient, parcel: Parcel): Promise<CarrierOption[]> {
  const results = await Promise.all(
    helthjemServiceCodes().map(async (code): Promise<CarrierOption | null> => {
      const service = SERVICES[code];
      if (service.maxGrams && parcel.weightGrams > service.maxGrams) return null;
      const ts = Number(code);
      if (!(await covers(ts, recipient, parcel))) return null;
      const option: CarrierOption = {
        carrier: "helthjem",
        serviceCode: code,
        kind: service.kind,
        name: service.name,
        description: service.description,
        priceOre: agreedPriceOre(code)!,
      };
      if (service.kind === "pickup" || service.kind === "locker") {
        option.pickupPoints = await nearby(ts, recipient, service.kind);
        if (option.pickupPoints.length === 0) return null;
      }
      return option;
    }),
  );
  return results.filter((o): o is CarrierOption => o !== null);
}

const stripPrefix = (id: string) => id.replace(/^\(\d+\)/, "");

interface BookingResponse {
  shipmentId: string;
  freightProductId?: number;
  items?: { trackingReference?: string }[];
}

export async function helthjemBook(input: BookingInput): Promise<BookingResult> {
  const from = shipFrom();
  const r = input.recipient;
  const phone = (p: string) => p.replace(/\D/g, "").replace(/^47(?=\d{8}$)/, "");
  const parties: Record<string, unknown>[] = [
    {
      type: "consignee",
      name: r.name,
      address: [r.addressLine1, r.addressLine2].filter(Boolean).join(" "),
      zipCode: r.postalCode,
      postalName: r.city,
      countryCode: "NO",
      phone1: phone(r.phone),
      email: r.email,
      reference: input.orderNumber.slice(0, 35),
    },
    {
      type: "consignor",
      name: from.name,
      address: from.address,
      zipCode: from.postalCode,
      postalName: from.city,
      countryCode: "NO",
      phone1: phone(from.phone),
    },
  ];
  if (input.pickupPointId) parties.push({ type: "servicePoint", id: input.pickupPointId, countryCode: "NO" });

  const data = await post<BookingResponse>(
    "/parcels/v1/bookings",
    {
      shopId: shopId(),
      transportSolutionId: Number(input.serviceCode),
      parties,
      items: [
        {
          itemNumber: 1,
          weight: input.parcel.weightGrams,
          length: input.parcel.lengthCm,
          width: input.parcel.widthCm,
          height: input.parcel.heightCm,
          contents: "Klær",
        },
      ],
    },
    // Retrying with the same key returns the original booking instead of a duplicate.
    { "idempotency-key": input.idempotencyKey.slice(0, 40) },
    25_000,
  );
  if (!data.shipmentId) throw new CarrierError("Helthjem returnerte ingen sendingsnummer.");
  const shipmentNumber = stripPrefix(data.shipmentId);
  const trackingNumber = stripPrefix(data.items?.[0]?.trackingReference ?? data.shipmentId);
  return {
    shipmentNumber,
    trackingNumber,
    labelPdf: await helthjemLabel(shipmentNumber),
    testMode: process.env.HELTHJEM_ENV === "test",
  };
}

export async function helthjemLabel(shipmentNumber: string) {
  const res = await carrierFetch("Helthjem", `${BASE()}/parcels/v1/labels/${encodeURIComponent(shipmentNumber)}/unified-large`, {
    headers: await authHeaders({ Accept: "application/pdf, application/json" }),
  });
  return Buffer.from(await res.arrayBuffer());
}

export async function helthjemCancel(shipmentNumber: string) {
  await carrierFetch("Helthjem", `${BASE()}/parcels/v1/bookings/orders/cancel/${encodeURIComponent(shipmentNumber)}`, {
    method: "DELETE",
    headers: await authHeaders(),
  });
}

interface TrackingResponse {
  items?: { events?: { eventTimeUtc?: string; eventType?: { apiKey?: string; description?: string } }[] }[];
}

export async function helthjemTracking(identifier: string): Promise<TrackingEvent[]> {
  const res = await carrierJson<TrackingResponse[]>(
    "Helthjem",
    `${BASE()}/parcels/v1/tracking/fetch/${encodeURIComponent(identifier)}/NO/false`,
    { headers: await authHeaders() },
  );
  const seen = new Set<string>();
  const events: TrackingEvent[] = [];
  for (const shipment of res ?? []) {
    for (const item of shipment.items ?? []) {
      for (const e of item.events ?? []) {
        const key = `${e.eventType?.apiKey}-${e.eventTimeUtc}`;
        if (seen.has(key) || !e.eventType?.description) continue;
        seen.add(key);
        events.push({ time: e.eventTimeUtc, description: e.eventType.description });
      }
    }
  }
  return events.sort((a, b) => (b.time ?? "").localeCompare(a.time ?? ""));
}
