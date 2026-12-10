/** Shared types for the carrier integrations (Bring, PostNord, Helthjem). */

export type CarrierId = "bring" | "postnord" | "helthjem" | "fixed";

/** How the parcel reaches the customer. */
export type DeliveryKind = "pickup" | "locker" | "home" | "mailbox";

export interface PickupPoint {
  /** Carrier's own id for the point, sent back in the booking */
  id: string;
  name: string;
  address: string;
  postalCode: string;
  city: string;
  /** Only set when the carrier API returns coordinates */
  latitude?: number;
  longitude?: number;
  distanceKm?: number;
  openingHours?: string;
  kind: "pickup" | "locker";
}

/** A delivery option returned by a carrier API for one address and parcel. */
export interface CarrierOption {
  carrier: Exclude<CarrierId, "fixed">;
  serviceCode: string;
  kind: DeliveryKind;
  name: string;
  description?: string;
  /** Price incl. VAT in øre, as returned by the carrier (or the agreed price for Helthjem) */
  priceOre: number;
  /** Estimated delivery, as text, when the carrier returns it */
  eta?: string;
  pickupPoints?: PickupPoint[];
}

export interface Recipient {
  name: string;
  email: string;
  phone: string;
  addressLine1: string;
  addressLine2?: string | null;
  postalCode: string;
  city: string;
}

export interface Parcel {
  weightGrams: number;
  lengthCm: number;
  widthCm: number;
  heightCm: number;
}

export interface BookingInput {
  orderNumber: string;
  serviceCode: string;
  recipient: Recipient;
  pickupPointId?: string | null;
  parcel: Parcel;
  idempotencyKey: string;
}

export interface BookingResult {
  shipmentNumber: string;
  trackingNumber: string;
  trackingUrl?: string;
  labelPdf?: Buffer;
  labelUrl?: string;
  testMode: boolean;
}

export interface TrackingEvent {
  time?: string;
  description: string;
  location?: string;
}

/** Error with a message that is safe to show in the admin (Norwegian). */
export class CarrierError extends Error {
  constructor(
    message: string,
    readonly detail?: string,
  ) {
    super(message);
  }
}
