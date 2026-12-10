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
 * PostNord Norway integration (developer.postnord.no).
 *  - Authentication API: OAuth 2.0 client credentials
 *  - Booking-API v2: valid products with the customer's own prices and
 *    service points, booking with label
 *  - Tracking API
 * Requires a PostNord business customer agreement (free invoice agreement).
 */

const API = () =>
  (
    process.env.POSTNORD_API_URL ||
    (process.env.POSTNORD_ENV === "test" ? "https://atapi2.postnord.no/rest" : "https://api2.postnord.no/rest")
  ).replace(/\/$/, "");
const AUTH_URL = () =>
  process.env.POSTNORD_AUTH_URL || "https://auth.postnord.no/auth/realms/3Scale-prod/protocol/openid-connect/token";

/** B2C product codes from the Booking-API v2 specification. */
const SERVICES: Record<string, { kind: DeliveryKind; name: string; description: string }> = {
  "19": {
    kind: "pickup",
    name: "PostNord Service Point",
    description: "Hent pakken på et PostNord-utleveringssted i nærheten.",
  },
  "92": {
    kind: "locker",
    name: "PostNord Pakkeboks",
    description: "Hent pakken i en PostNord pakkeboks.",
  },
  "17": {
    kind: "home",
    name: "PostNord Home",
    description: "Levert hjem til deg.",
  },
};

export function postnordServiceCodes() {
  return (process.env.POSTNORD_SERVICES || "19,92,17")
    .split(",")
    .map((s) => s.trim())
    .filter((s) => s in SERVICES);
}

const tokens = tokenCache();

async function token() {
  return tokens.get(async () => {
    const data = await carrierJson<{ access_token: string; expires_in: number }>("PostNord", AUTH_URL(), {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "client_credentials",
        client_id: process.env.POSTNORD_CLIENT_ID!,
        client_secret: process.env.POSTNORD_CLIENT_SECRET!,
      }),
    });
    return { token: data.access_token, expiresInSeconds: Number(data.expires_in) || 300 };
  });
}

async function headers() {
  return {
    Authorization: `Bearer ${await token()}`,
    "Content-Type": "application/json",
    Accept: "application/json",
    "Accept-Language": "NB_NO",
  };
}

function mobile(phone: string) {
  return phone.replace(/\D/g, "").replace(/^47(?=\d{8}$)/, "");
}

function consignment(recipient: Recipient, parcel: Parcel, productCode: number | null, pickupPointId?: string | null) {
  const from = shipFrom();
  const customerId = process.env.POSTNORD_CUSTOMER_NUMBER!;
  const shop = {
    customerId,
    type: "BUSINESS",
    name: from.name,
    physicalAddress: { street: from.address, postalCode: from.postalCode, city: from.city, countryCode: "NO" },
    contact: { eMailAddress: from.email || null, countryCallingCode: "0047", mobileNumber: mobile(from.phone) },
  };
  return {
    isReturnShipment: false,
    packages: [
      {
        heightInCmt: parcel.heightCm,
        lengthInCmt: parcel.lengthCm,
        widthInCmt: parcel.widthCm,
        grossWeightInKgm: Math.round(parcel.weightGrams / 10) / 100,
      },
    ],
    parties: {
      freightPayer: shop,
      consignor: shop,
      consignee: {
        type: "CONSUMER",
        name: recipient.name,
        physicalAddress: {
          street: recipient.addressLine1,
          street2: recipient.addressLine2 || null,
          postalCode: recipient.postalCode,
          city: recipient.city,
          countryCode: "NO",
        },
        contact: {
          contactName: recipient.name,
          eMailAddress: recipient.email,
          countryCallingCode: "0047",
          mobileNumber: mobile(recipient.phone),
        },
      },
      ...(pickupPointId ? { pickupPoint: { customerId: pickupPointId, type: "BUSINESS" } } : {}),
    },
    product: { code: productCode },
  };
}

interface Amount {
  value?: number;
  vat?: number;
}
interface ProductOffering {
  name?: string;
  code: number;
  estimatedDelivery?: string;
  price?: { netAmount?: Amount };
  pickupPoints?: {
    customerId?: string;
    name?: string;
    physicalAddress?: { street?: string; postalCode?: string; city?: string };
  }[];
}

/** Valid products with the shop's agreement prices for this address and parcel. */
export async function postnordOptions(recipient: Recipient, parcel: Parcel): Promise<CarrierOption[]> {
  const codes = postnordServiceCodes();
  if (codes.length === 0) return [];
  const offerings = await carrierJson<ProductOffering[]>(
    "PostNord",
    `${API()}/transport-booking/v2/booking/products`,
    { method: "POST", headers: await headers(), body: JSON.stringify(consignment(recipient, parcel, null)) },
  );

  const options: CarrierOption[] = [];
  for (const offer of offerings ?? []) {
    const code = String(offer.code);
    const service = SERVICES[code];
    if (!service || !codes.includes(code)) continue;
    const net = offer.price?.netAmount;
    if (typeof net?.value !== "number") continue; // never invent a price
    const priceOre = Math.round((net.value + (net.vat ?? 0)) * 100);
    const pickupPoints: PickupPoint[] = (offer.pickupPoints ?? [])
      .filter((p) => p.customerId)
      .map((p) => ({
        id: p.customerId!,
        name: p.name ?? "PostNord",
        address: p.physicalAddress?.street ?? "",
        postalCode: p.physicalAddress?.postalCode ?? "",
        city: p.physicalAddress?.city ?? "",
        kind: service.kind === "locker" ? "locker" : "pickup",
      }));
    if ((service.kind === "pickup" || service.kind === "locker") && pickupPoints.length === 0) continue;
    const eta = offer.estimatedDelivery ? new Date(offer.estimatedDelivery) : null;
    options.push({
      carrier: "postnord",
      serviceCode: code,
      kind: service.kind,
      name: service.name,
      description: service.description,
      priceOre,
      eta:
        eta && !Number.isNaN(eta.getTime())
          ? `Forventet levert ${eta.toLocaleDateString("nb-NO", { timeZone: "Europe/Oslo" })}`
          : undefined,
      pickupPoints: pickupPoints.length ? pickupPoints : undefined,
    });
  }
  return options;
}

interface BookingResponse {
  consignments?: {
    shipmentId?: string;
    packages?: { id?: string }[];
    labelsUrl?: string;
  }[];
  files?: { contentType?: string; content?: string }[];
  labelsUrl?: string;
}

/** Books the parcel (Booking-API v2). The response contains the shipment number and label. */
export async function postnordBook(input: BookingInput): Promise<BookingResult> {
  const body = {
    requestMetaData: { source: "luxury-fashion" },
    pickup: {
      // N = the shop hands the parcel in itself; S = PostNord picks it up (see your agreement).
      type: process.env.POSTNORD_PICKUP_TYPE || "N",
      printParty: "CONSIGNOR",
    },
    consignments: [
      {
        ...consignment(input.recipient, input.parcel, Number(input.serviceCode), input.pickupPointId),
        name: input.orderNumber,
      },
    ],
  };
  const data = await carrierJson<BookingResponse>("PostNord", `${API()}/transport-booking/v2/booking`, {
    method: "POST",
    headers: await headers(),
    body: JSON.stringify(body),
    timeoutMs: 25_000,
  });

  const c = data.consignments?.[0];
  if (!c?.shipmentId) throw new CarrierError("PostNord returnerte ingen sendingsnummer.");
  const pdf = data.files?.find((f) => f.content && (!f.contentType || f.contentType.includes("pdf")));
  const rawLabelUrl = c.labelsUrl || data.labelsUrl;
  return {
    shipmentNumber: c.shipmentId,
    trackingNumber: c.packages?.[0]?.id ?? c.shipmentId,
    labelPdf: pdf?.content ? Buffer.from(pdf.content, "base64") : undefined,
    labelUrl: rawLabelUrl ? (rawLabelUrl.startsWith("http") ? rawLabelUrl : `https://${rawLabelUrl}`) : undefined,
    testMode: process.env.POSTNORD_ENV === "test",
  };
}

/** Downloads the label from the link in the booking response (PostNord hosts only). */
export async function postnordLabel(labelUrl: string) {
  const host = new URL(labelUrl).hostname;
  if (!/(^|\.)postnord\.(no|com)$/.test(host) && !labelUrl.startsWith(API())) {
    throw new CarrierError("Ukjent adresse for PostNord-etikett.");
  }
  const res = await carrierFetch("PostNord", labelUrl, {
    headers: { Authorization: `Bearer ${await token()}`, Accept: "application/pdf" },
  });
  return Buffer.from(await res.arrayBuffer());
}

interface TrackResponse {
  events?: { description?: string; createdAt?: string }[];
  parcels?: { events?: { description?: string; createdAt?: string }[] }[];
}

export async function postnordTracking(trackingNumber: string): Promise<TrackingEvent[]> {
  const data = await carrierJson<TrackResponse>(
    "PostNord",
    `${API()}/shipments/track/${encodeURIComponent(trackingNumber)}`,
    { headers: await headers() },
  );
  const events = [...(data.events ?? []), ...(data.parcels?.flatMap((p) => p.events ?? []) ?? [])];
  return events
    .filter((e) => e.description)
    .map((e) => ({ time: e.createdAt, description: e.description! }))
    .sort((a, b) => (b.time ?? "").localeCompare(a.time ?? ""));
}
