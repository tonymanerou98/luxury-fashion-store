"use server";

import { cookies, headers } from "next/headers";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { redirect } from "next/navigation";
import { verifyPassword } from "@/lib/password";
import { SESSION_COOKIE, createSessionToken, sessionCookieOptions } from "@/lib/session";

// Simple in-memory throttle against brute force (per server instance).
const attempts = new Map<string, { count: number; until: number }>();

export async function login(_prev: { error?: string }, formData: FormData): Promise<{ error?: string }> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");

  // Per IP: at most 10 attempts per 15 minutes, whatever e-mail is tried.
  const ipLimit = rateLimit(`login:${clientIp(await headers())}`, 10, 15 * 60_000);
  const entry = attempts.get(email);
  if (!ipLimit.ok || (entry && entry.until > Date.now())) {
    return { error: "For mange forsøk. Vent noen minutter og prøv igjen." };
  }

  const expectedEmail = process.env.ADMIN_EMAIL?.toLowerCase();
  const hash = process.env.ADMIN_PASSWORD_HASH;
  if (!expectedEmail || !hash) {
    return { error: "Admin er ikke konfigurert. Sett ADMIN_EMAIL og ADMIN_PASSWORD_HASH." };
  }

  const ok = email === expectedEmail && verifyPassword(password, hash);
  if (!ok) {
    const count = (entry?.count ?? 0) + 1;
    attempts.set(email, { count, until: count >= 5 ? Date.now() + 5 * 60_000 : 0 });
    return { error: "Feil e-post eller passord." };
  }

  attempts.delete(email);
  const store = await cookies();
  store.set(SESSION_COOKIE, await createSessionToken(email), sessionCookieOptions);
  redirect("/admin");
}

export async function logout() {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
  redirect("/admin/logg-inn");
}
