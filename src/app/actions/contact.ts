"use server";

import { z } from "zod";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { clientIp, rateLimit } from "@/lib/rate-limit";

const schema = z.object({
  name: z.string().trim().min(2, "Skriv inn navnet ditt").max(100),
  email: z.email("Ugyldig e-postadresse").max(200),
  subject: z.string().trim().min(2, "Velg eller skriv et emne").max(120),
  message: z.string().trim().min(10, "Meldingen må være minst 10 tegn").max(3000),
  website: z.string().max(0).optional(), // honeypot
});

export interface ContactState {
  ok: boolean;
  error?: string;
  fieldErrors?: Record<string, string>;
}

export async function sendContactMessage(_prev: ContactState, formData: FormData): Promise<ContactState> {
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0])] ??= issue.message;
    return { ok: false, fieldErrors };
  }
  const { website, ...data } = parsed.data;
  if (website) return { ok: true }; // silently drop bots
  if (!rateLimit(`contact:${clientIp(await headers())}`, 5, 60 * 60_000).ok) {
    return { ok: false, error: "Du har sendt mange meldinger. Prøv igjen senere, eller send oss en e-post." };
  }
  await db.contactMessage.create({ data });
  return { ok: true };
}
