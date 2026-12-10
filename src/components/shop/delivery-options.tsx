"use client";

import dynamic from "next/dynamic";
import { AlertCircle, Home, Loader2, MapPin, Package, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { CarrierId, ShippingOption } from "@/lib/carriers";
import type { CartItem } from "@/store/cart";
import { isValidNorwegianPostalCode } from "@/lib/shipping";
import { cn, formatNOK } from "@/lib/utils";

const PickupMap = dynamic(() => import("./pickup-map"), {
  ssr: false,
  loading: () => <div className="h-72 w-full animate-pulse border border-line bg-sand/40" />,
});

interface Address {
  addressLine1: string;
  postalCode: string;
  city: string;
}

export interface ShippingState {
  status: "idle" | "loading" | "ready" | "error";
  options: ShippingOption[];
  failed: CarrierId[];
  configured: boolean;
  error: string | null;
  refresh: () => void;
}

function addressReady(a: Address) {
  return isValidNorwegianPostalCode(a.postalCode) && a.city.trim().length >= 2 && a.addressLine1.trim().length >= 3;
}

const EMPTY: ShippingOption[] = [];

/** Fetches the real delivery options for the address and cart (debounced). */
export function useShippingOptions(address: Address, items: CartItem[]): ShippingState {
  const [result, setResult] = useState<{ key: string } & Omit<ShippingState, "refresh" | "status"> & {
    status: "ready" | "error";
  }>();
  const [nonce, setNonce] = useState(0);
  const refresh = useCallback(() => setNonce((n) => n + 1), []);

  const ready = addressReady(address);
  const cartKey = items.map((i) => `${i.productId}:${i.quantity}`).join("|");
  const requestKey = ready
    ? JSON.stringify([address.addressLine1.trim(), address.postalCode, address.city.trim(), cartKey, nonce])
    : null;

  useEffect(() => {
    if (!requestKey) return;
    const [addressLine1, postalCode, city, cart] = JSON.parse(requestKey) as [string, string, string, string];
    const controller = new AbortController();
    const fail = (error: string) =>
      setResult({ key: requestKey, status: "error", options: EMPTY, failed: [], configured: true, error });
    const timer = setTimeout(async () => {
      try {
        const res = await fetch("/api/shipping/options", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            addressLine1,
            postalCode,
            city,
            items: cart.split("|").map((part) => {
              const [productId, quantity] = part.split(":");
              return { productId, quantity: Number(quantity) };
            }),
          }),
        });
        const data = (await res.json()) as {
          options?: ShippingOption[];
          failed?: CarrierId[];
          configured?: boolean;
          error?: string;
        };
        if (!res.ok) return fail(data.error ?? "Kunne ikke hente fraktpriser.");
        setResult({
          key: requestKey,
          status: "ready",
          options: data.options ?? EMPTY,
          failed: data.failed ?? [],
          configured: data.configured !== false,
          error: null,
        });
      } catch (e) {
        if ((e as Error).name !== "AbortError") fail("Kunne ikke kontakte serveren.");
      }
    }, 600);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [requestKey]);

  if (!requestKey) return { status: "idle", options: EMPTY, failed: [], configured: true, error: null, refresh };
  if (!result || result.key !== requestKey) {
    return { status: "loading", options: EMPTY, failed: [], configured: true, error: null, refresh };
  }
  const { key: _key, ...rest } = result;
  void _key;
  return { ...rest, refresh };
}

const KIND_ICON = { pickup: MapPin, locker: Package, home: Home, mailbox: Home } as const;
const KIND_LABEL = { pickup: "Hentested", locker: "Pakkeboks", home: "Hjemlevering", mailbox: "Postkasse" } as const;
const CARRIER_LABEL: Record<CarrierId, string> = {
  bring: "Posten / Bring",
  postnord: "PostNord",
  helthjem: "Helthjem",
  fixed: "Butikkens fraktpris",
};

interface Props {
  state: ShippingState;
  selectedId: string | null;
  onSelect: (id: string) => void;
  pickupPointId: string | null;
  onSelectPickupPoint: (id: string) => void;
  error?: string;
}

export function DeliveryOptions({ state, selectedId, onSelect, pickupPointId, onSelectPickupPoint, error }: Props) {
  const groups = useMemo(() => {
    const map = new Map<CarrierId, ShippingOption[]>();
    for (const o of state.options) map.set(o.carrier, [...(map.get(o.carrier) ?? []), o]);
    return [...map.entries()];
  }, [state.options]);
  const selected = state.options.find((o) => o.id === selectedId) ?? null;

  if (state.status === "idle") {
    return (
      <p className="mt-6 border border-dashed border-line p-5 text-sm text-muted">
        Fyll inn adresse, postnummer og poststed for å se leveringsmåter og fraktpriser.
      </p>
    );
  }

  if (state.status === "loading" && state.options.length === 0) {
    return (
      <p className="mt-6 flex items-center gap-3 border border-line p-5 text-sm text-stone" aria-live="polite">
        <Loader2 className="size-4 animate-spin" /> Henter priser og hentesteder fra transportørene …
      </p>
    );
  }

  if (state.status === "error") {
    return (
      <div className="mt-6 flex items-start justify-between gap-4 border border-danger/30 p-5 text-sm text-danger" role="alert">
        <span className="flex gap-2">
          <AlertCircle className="size-4 shrink-0" /> {state.error}
        </span>
        <button type="button" onClick={state.refresh} className="flex shrink-0 items-center gap-1 underline underline-offset-4">
          <RefreshCw className="size-3.5" /> Prøv igjen
        </button>
      </div>
    );
  }

  if (!state.configured) {
    return (
      <div className="mt-6 flex gap-3 border border-gold-light/60 bg-cream p-5 text-sm text-stone" role="status">
        <AlertCircle className="size-5 shrink-0 text-gold" />
        <p>Nettbutikken er ikke klar for frakt ennå. Bestilling åpner når fraktavtalene er aktivert.</p>
      </div>
    );
  }

  if (state.options.length === 0) {
    return (
      <div className="mt-6 flex items-start justify-between gap-4 border border-line p-5 text-sm text-stone" role="status">
        <p>
          Vi fant ingen leveringsmåter for denne adressen akkurat nå. Kontroller adressen
          {state.failed.length > 0 && " eller prøv igjen om litt"}.
        </p>
        <button type="button" onClick={state.refresh} className="flex shrink-0 items-center gap-1 underline underline-offset-4">
          <RefreshCw className="size-3.5" /> Prøv igjen
        </button>
      </div>
    );
  }

  const points = selected?.pickupPoints ?? [];
  const mapPoints = points.flatMap((p) =>
    typeof p.latitude === "number" && typeof p.longitude === "number"
      ? [{ id: p.id, name: p.name, latitude: p.latitude, longitude: p.longitude }]
      : [],
  );

  return (
    <div className="mt-6 space-y-8" aria-busy={state.status === "loading"}>
      {groups.map(([carrier, options]) => (
        <fieldset key={carrier}>
          <legend className="mb-3 text-xs tracking-[0.12em] text-stone uppercase">{CARRIER_LABEL[carrier]}</legend>
          <div className="space-y-3" role="radiogroup" aria-label={`Leveringsmåter fra ${CARRIER_LABEL[carrier]}`}>
            {options.map((o) => {
              const isSelected = o.id === selectedId;
              const Icon = KIND_ICON[o.kind];
              return (
                <label
                  key={o.id}
                  className={cn(
                    "flex cursor-pointer items-start gap-4 border p-5 transition-colors duration-300",
                    isSelected ? "border-ink bg-cream" : "border-line hover:border-stone",
                  )}
                >
                  <input
                    type="radio"
                    name="shippingOption"
                    value={o.id}
                    checked={isSelected}
                    onChange={() => onSelect(o.id)}
                    className="mt-1 accent-ink"
                  />
                  <span className="flex-1">
                    <span className="flex justify-between gap-4 text-sm">
                      <span className="flex items-center gap-2 font-medium">
                        <Icon className="size-4 shrink-0 text-gold" strokeWidth={1.5} /> {o.name}
                      </span>
                      <span className="shrink-0 text-right">
                        {o.priceOre === 0 ? (
                          <>
                            <span className="text-gold">Gratis</span>
                            {o.fullPriceOre > 0 && (
                              <span className="ml-2 text-xs text-muted line-through">{formatNOK(o.fullPriceOre / 100)}</span>
                            )}
                          </>
                        ) : (
                          formatNOK(o.priceOre / 100)
                        )}
                      </span>
                    </span>
                    <span className="mt-1 block text-xs text-muted">
                      {KIND_LABEL[o.kind]}
                      {o.eta && ` · ${o.eta}`}
                      {o.description && ` — ${o.description}`}
                    </span>
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>
      ))}

      {state.failed.length > 0 && (
        <p className="text-xs text-muted">
          Fikk ikke svar fra {state.failed.map((c) => CARRIER_LABEL[c]).join(" og ")} akkurat nå.{" "}
          <button type="button" onClick={state.refresh} className="underline underline-offset-4">
            Prøv igjen
          </button>
        </p>
      )}

      {selected && points.length > 0 && (
        <div>
          <h3 className="mb-3 text-xs tracking-[0.12em] text-stone uppercase">
            Velg {selected.kind === "locker" ? "pakkeboks" : "hentested"}
          </h3>
          {mapPoints.length > 0 && (
            <div className="mb-4">
              <PickupMap points={mapPoints} selectedId={pickupPointId ?? undefined} onSelect={onSelectPickupPoint} />
            </div>
          )}
          <div className="max-h-96 space-y-2 overflow-y-auto pr-1" role="radiogroup" aria-label="Hentesteder">
            {points.map((p) => {
              const isSelected = p.id === pickupPointId;
              return (
                <label
                  key={p.id}
                  className={cn(
                    "flex cursor-pointer items-start gap-3 border p-4 text-sm transition-colors duration-300",
                    isSelected ? "border-ink bg-cream" : "border-line hover:border-stone",
                  )}
                >
                  <input
                    type="radio"
                    name="pickupPoint"
                    value={p.id}
                    checked={isSelected}
                    onChange={() => onSelectPickupPoint(p.id)}
                    className="mt-1 accent-ink"
                  />
                  <span className="flex-1">
                    <span className="flex justify-between gap-3">
                      <span className="font-medium">{p.name}</span>
                      {typeof p.distanceKm === "number" && (
                        <span className="shrink-0 text-xs text-muted">{p.distanceKm.toFixed(1).replace(".", ",")} km</span>
                      )}
                    </span>
                    <span className="block text-xs text-muted">
                      {p.address}, {p.postalCode} {p.city}
                    </span>
                    {p.openingHours && <span className="mt-1 block text-xs text-muted">{p.openingHours}</span>}
                  </span>
                </label>
              );
            })}
          </div>
        </div>
      )}

      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
}
