import { z } from "zod";
import { isSvalbardPostalCode, isValidNorwegianPostalCode } from "./shipping";

export const cartLineSchema = z.object({
  productId: z.string().min(1),
  size: z.string().min(1).max(10),
  color: z.string().min(1).max(40),
  quantity: z.number().int().min(1).max(10),
});

export const checkoutSchema = z.object({
  customerName: z.string().trim().min(2, "Skriv inn fullt navn").max(100),
  email: z.email("Ugyldig e-postadresse").max(200),
  phone: z
    .string()
    .trim()
    .regex(/^(\+47)?\s?\d{8}$/, "Skriv inn et norsk mobilnummer (8 siffer)"),
  addressLine1: z.string().trim().min(3, "Skriv inn adresse").max(200),
  addressLine2: z.string().trim().max(200).optional().or(z.literal("")),
  postalCode: z
    .string()
    .trim()
    .refine(isValidNorwegianPostalCode, "Postnummer må være fire siffer")
    .refine((c) => !isSvalbardPostalCode(c), "Vi leverer dessverre ikke til Svalbard"),
  city: z.string().trim().min(2, "Skriv inn poststed").max(100),
  /** Signed delivery quote from /api/shipping/options (price cannot be altered) */
  shippingQuote: z.string({ message: "Velg leveringsmåte" }).min(10, "Velg leveringsmåte").max(8000),
  pickupPointId: z.string().trim().max(60).optional().or(z.literal("")),
  paymentProvider: z.enum(["stripe", "vipps"], { message: "Velg betalingsmåte" }),
  notes: z.string().trim().max(500).optional().or(z.literal("")),
  acceptTerms: z.literal(true, { message: "Du må godta kjøpsvilkårene" }),
  items: z.array(cartLineSchema).min(1, "Handlekurven er tom").max(50),
});

export type CheckoutInput = z.infer<typeof checkoutSchema>;
