import "server-only";
import { carrierFetch, carrierJson, nokToOre } from "./http";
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
} from "./types";

/**
 * Posten / Bring (Mybring) integration.
 * Docs: https://developer.bring.com/api/
 *  - Shipping Guide API v2: available services, agreement prices, lead times
 *  - Pickup Point API: Post i Butikk, post offices and Pakkeboks lockers
 *  - Booking API: books the parcel and returns label + tracking links
 * Authentication: headers X-Mybring-API-Uid (Mybring login) and X-Mybring-API-Key.
 */

const BASE = () => (process.env.BRING_API_URL || "https://api.bring.com").replace(/\/$/, "");
const testMode = () => process.env.BRING_TEST_MODE === "true";

/** Norwegian domestic services (Service portfolio, Parcel Norway domestic). */
const SERVICES: Record<string, { kind: DeliveryKind; name: string; description: string }> = {
  "5800": {
    kind: "pickup",
    name: "Pakke til hentested",
    description: "Hent pakken på Post i Butikk eller postkontor i nærheten.",
  },
  "5801": {
    kind: "locker",
    name: "Pakkeboks",
    description: "Hent pakken i en Posten Pakkeboks når det passer deg.",
  },
  "5600": {
    kind: "home",
    name: "Pakke levert hjem",
    description: "Levert hjem på kvelden. Du varsles på SMS før levering.",
  },
  "3584": {
    kind: "mailbox",
    name: "Pakke i postkassen",
    description: "Leveres i postkassen når pakken er liten nok.",
  },
};

export function bringServiceCodes() {
  return (process.env.BRING_SERVICES || "5800,5801,5600")
    .split(",")
    .map((s) => s.trim())
    .filter((s) => s in SERVICES);
}

function headers() {
  return {
    "X-Mybring-API-Uid": process.env.BRING_API_UID!,
    "X-Mybring-API-Key": process.env.BRING_API_KEY!,
    "X-Bring-Client-URL": process.env.NEXT_PUBLIC_SITE_URL || "http://localhost",
    Accept: "application/json",
  };
}

/** "Karl Johans gate 22B" -> { street: "Karl Johans gate", number: "22B" } */
export function splitStreet(line: string) {
  const m = line.trim().match(/^(.*?)[\s,]+(\d+\s?[A-Za-z]?)\b/);
  return m ? { street: m[1], number: m[2].replace(/\s/g, "") } : { street: line.trim(), number: "" };
}

interface ShippingGuideResponse {
  consignments?: {
    products?: {
      id: string;
      errors?: { description?: string; errorCode?: string }[];
      guiInformation?: { displayName?: string; descriptionText?: string };
      price?: {
        netPrice?: { priceWithAdditionalServices?: { amountWithVAT?: string } };
        listPrice?: { priceWithAdditionalServices?: { amountWithVAT?: string } };
      };
      expectedDelivery?: { formattedExpectedDeliveryDate?: string; workingDays?: string };
    }[];
  }[];
}

interface PickupPointResponse {
  pickupPoint?: {
    id: string;
    name: string;
    address?: string;
    postalCode?: string;
    city?: string;
    latitude?: number;
    longitude?: number;
    distanceInKm?: string;
    openingHoursNorwegian?: string;
    pickupPointType?: string;
  }[];
}

async function pickupPoints(recipient: Recipient, type: "manned" | "locker"): Promise<PickupPoint[]> {
  const { street, number } = splitStreet(recipient.addressLine1);
  const params = new URLSearchParams({ pickupPointType: type, numberOfResponses: "10" });
  if (street) params.set("street", street);
  if (number) params.set("streetNumber", number);
  const data = await carrierJson<PickupPointResponse>(
    "Bring",
    `${BASE()}/pickuppoint/api/pickuppoint/NO/postalCode/${encodeURIComponent(recipient.postalCode)}?${params}`,
    { headers: headers() },
  );
  return (data.pickupPoint ?? []).map((p) => ({
    id: String(p.id),
    name: p.name,
    address: p.address ?? "",
    postalCode: p.postalCode ?? "",
    city: p.city ?? "",
    latitude: typeof p.latitude === "number" ? p.latitude : undefined,
    longitude: typeof p.longitude === "number" ? p.longitude : undefined,
    distanceKm: p.distanceInKm ? Number(p.distanceInKm) || undefined : undefined,
    openingHours: p.openingHoursNorwegian,
    kind: type === "locker" ? "locker" : "pickup",
  }));
}

/** Real services and agreement prices for this address and parcel (Shipping Guide API). */
export async function bringOptions(recipient: Recipient, parcel: Parcel): Promise<CarrierOption[]> {
  const codes = bringServiceCodes();
  if (codes.length === 0) return [];
  const from = shipFrom();
  const body = {
    consignments: [
      {
        id: "1",
        fromCountryCode: "NO",
        fromPostalCode: from.postalCode,
        toCountryCode: "NO",
        toPostalCode: recipient.postalCode,
        toCity: recipient.city,
        addressLine: recipient.addressLine1,
        packages: [
          {
            id: "1",
            grossWeight: parcel.weightGrams,
            length: parcel.lengthCm,
            width: parcel.widthCm,
            height: parcel.heightCm,
          },
        ],
        products: codes.map((id) => ({ id, customerNumber: process.env.BRING_CUSTOMER_NUMBER })),
        edi: true,
        postingAtPostoffice: false,
        withPrice: true,
        withExpectedDelivery: true,
        withGuiInformation: true,
        language: "NO",
      },
    ],
  };
  const data = await carrierJson<ShippingGuideResponse>("Bring", `${BASE()}/shippingguide/api/v2/products`, {
    method: "POST",
    headers: { ...headers(), "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  const products = data.consignments?.[0]?.products ?? [];
  const options: CarrierOption[] = [];
  for (const product of products) {
    const service = SERVICES[product.id];
    if (!service || product.errors?.length) continue;
    // Agreement (net) price first; the list price is Bring's public price.
    const priceOre = nokToOre(
      product.price?.netPrice?.priceWithAdditionalServices?.amountWithVAT ??
        product.price?.listPrice?.priceWithAdditionalServices?.amountWithVAT,
    );
    if (priceOre === null) continue; // never invent a price
    const date = product.expectedDelivery?.formattedExpectedDeliveryDate;
    options.push({
      carrier: "bring",
      serviceCode: product.id,
      kind: service.kind,
      name: product.guiInformation?.displayName || service.name,
      description: service.description,
      priceOre,
      eta: date ? `Forventet levert ${date}` : undefined,
    });
  }

  // Pickup points for the services that need one.
  await Promise.all(
    options.map(async (option) => {
      if (option.kind === "pickup") option.pickupPoints = await pickupPoints(recipient, "manned");
      if (option.kind === "locker") option.pickupPoints = await pickupPoints(recipient, "locker");
    }),
  );
  return options.filter((o) => !(o.kind === "pickup" || o.kind === "locker") || (o.pickupPoints?.length ?? 0) > 0);
}

function norwegianPhone(phone: string) {
  const digits = phone.replace(/\D/g, "").replace(/^47(?=\d{8}$)/, "");
  return `+47${digits}`;
}

interface BookingResponse {
  consignments?: {
    confirmation?: {
      consignmentNumber: string;
      links?: { labels?: string; tracking?: string };
      packages?: { packageNumber: string }[];
    };
    errors?: { code?: string; messages?: { message?: string }[] }[];
  }[];
}

/** Books the parcel (Booking API). With BRING_TEST_MODE=true nothing is shipped or invoiced. */
export async function bringBook(input: BookingInput): Promise<BookingResult> {
  const from = shipFrom();
  const r = input.recipient;
  const test = testMode();
  const consignment = {
    correlationId: input.orderNumber,
    shippingDateTime: new Date().toISOString(),
    product: { id: input.serviceCode, customerNumber: process.env.BRING_CUSTOMER_NUMBER },
    packages: [
      {
        correlationId: `${input.orderNumber}-1`,
        weightInKg: Math.round(input.parcel.weightGrams / 10) / 100,
        dimensions: {
          lengthInCm: input.parcel.lengthCm,
          widthInCm: input.parcel.widthCm,
          heightInCm: input.parcel.heightCm,
        },
        goodsDescription: "Klær",
      },
    ],
    parties: {
      sender: {
        name: from.name,
        addressLine: from.address,
        postalCode: from.postalCode,
        city: from.city,
        countryCode: "NO",
        reference: input.orderNumber,
        contact: { name: from.name, email: from.email, phoneNumber: norwegianPhone(from.phone) },
      },
      recipient: {
        name: r.name,
        addressLine: r.addressLine1,
        addressLine2: r.addressLine2 || null,
        postalCode: r.postalCode,
        city: r.city,
        countryCode: "NO",
        reference: input.orderNumber,
        contact: { name: r.name, email: r.email, phoneNumber: norwegianPhone(r.phone) },
      },
      ...(input.pickupPointId ? { pickupPoint: { id: input.pickupPointId, countryCode: "NO" } } : {}),
    },
  };

  const data = await carrierJson<BookingResponse>("Bring", `${BASE()}/booking/api/create`, {
    method: "POST",
    headers: {
      ...headers(),
      "Content-Type": "application/json",
      ...(test ? { "X-Bring-Test-Indicator": "true" } : {}),
    },
    body: JSON.stringify({ consignments: [consignment] }),
    timeoutMs: 20_000,
  });

  const result = data.consignments?.[0];
  if (!result?.confirmation) {
    const message = result?.errors?.[0]?.messages?.[0]?.message;
    throw new CarrierError(message ? `Bring: ${message}` : "Bring kunne ikke bestille forsendelsen.");
  }
  const c = result.confirmation;
  return {
    shipmentNumber: c.consignmentNumber,
    trackingNumber: c.packages?.[0]?.packageNumber ?? c.consignmentNumber,
    trackingUrl: c.links?.tracking,
    labelUrl: c.links?.labels,
    testMode: test,
  };
}

/** Downloads the label PDF from the link returned by the Booking API. */
export async function bringLabel(labelUrl: string) {
  // Credentials are only ever sent to Bring/Posten hosts.
  const host = new URL(labelUrl).hostname;
  const trusted = /(^|\.)(bring\.com|bring\.no|posten\.no|mybring\.com)$/.test(host) || labelUrl.startsWith(BASE());
  const res = await carrierFetch("Bring", labelUrl, {
    headers: trusted ? { ...headers(), Accept: "application/pdf" } : { Accept: "application/pdf" },
  });
  return Buffer.from(await res.arrayBuffer());
}
