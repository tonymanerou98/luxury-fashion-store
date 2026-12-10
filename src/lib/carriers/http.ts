import "server-only";
import { CarrierError } from "./types";

/**
 * fetch() for carrier APIs: no caching, a hard timeout, and errors turned
 * into CarrierError so one slow or failing carrier never breaks checkout.
 */
export async function carrierFetch(
  carrier: string,
  url: string,
  init: RequestInit & { timeoutMs?: number } = {},
): Promise<Response> {
  const { timeoutMs = 10_000, ...rest } = init;
  let res: Response;
  try {
    res = await fetch(url, { ...rest, cache: "no-store", signal: AbortSignal.timeout(timeoutMs) });
  } catch (error) {
    throw new CarrierError(`${carrier} svarer ikke akkurat nå.`, String(error));
  }
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new CarrierError(`${carrier} avviste forespørselen (${res.status}).`, body.slice(0, 2000));
  }
  return res;
}

export async function carrierJson<T>(carrier: string, url: string, init: RequestInit & { timeoutMs?: number } = {}) {
  const res = await carrierFetch(carrier, url, init);
  return (await res.json()) as T;
}

/** Converts a price in NOK (number or "123.45") to øre. */
export function nokToOre(value: number | string | undefined | null) {
  const n = typeof value === "string" ? Number(value.replace(",", ".")) : value;
  return typeof n === "number" && Number.isFinite(n) ? Math.round(n * 100) : null;
}

/** Simple in-memory token cache shared by the OAuth-based carriers. */
export function tokenCache() {
  let cached: { token: string; expiresAt: number } | null = null;
  return {
    async get(fetchToken: () => Promise<{ token: string; expiresInSeconds: number }>) {
      if (cached && cached.expiresAt > Date.now() + 5 * 60_000) return cached.token;
      const { token, expiresInSeconds } = await fetchToken();
      cached = { token, expiresAt: Date.now() + expiresInSeconds * 1000 };
      return token;
    },
    clear() {
      cached = null;
    },
  };
}
