"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { AlertCircle, CreditCard, Loader2, Lock, Smartphone } from "lucide-react";
import { useState } from "react";
import { cartSubtotal, useCart } from "@/store/cart";
import { useHydrated } from "@/hooks/use-hydrated";
import { DeliveryOptions, useShippingOptions } from "@/components/shop/delivery-options";
import { ProductImage } from "@/components/ui/product-image";
import { Button, buttonClasses } from "@/components/ui/button";
import { cn, formatNOK } from "@/lib/utils";

type Provider = "stripe" | "vipps";

interface Props {
  availability: { stripe: boolean; vipps: boolean };
  cancelled?: boolean;
}

function Field({
  label,
  name,
  error,
  className,
  ...props
}: React.ComponentProps<"input"> & { label: string; name: string; error?: string }) {
  return (
    <label className={cn("block", className)}>
      <span className="mb-2 block text-xs tracking-[0.12em] text-stone uppercase">{label}</span>
      <input
        name={name}
        aria-invalid={Boolean(error)}
        className={cn("input-luxe", error && "border-danger")}
        {...props}
      />
      {error && <span className="mt-1.5 block text-xs text-danger">{error}</span>}
    </label>
  );
}

export function CheckoutForm({ availability, cancelled }: Props) {
  const hydrated = useHydrated();
  const items = useCart((s) => s.items);
  const [address, setAddress] = useState({ addressLine1: "", postalCode: "", city: "" });
  const [chosenOptionId, setOptionId] = useState<string | null>(null);
  const [chosenPointId, setPickupPointId] = useState<string | null>(null);
  const shipping = useShippingOptions(address, items);
  // Keep the customer's choice while it is still offered; otherwise the first
  // option (cheapest pickup) and the nearest pickup point are preselected.
  const selectedOption =
    shipping.options.find((o) => o.id === chosenOptionId) ?? shipping.options[0] ?? null;
  const optionId = selectedOption?.id ?? null;
  const points = selectedOption?.pickupPoints ?? [];
  const pickupPointId = points.find((p) => p.id === chosenPointId)?.id ?? points[0]?.id ?? null;
  const [provider, setProvider] = useState<Provider>(availability.vipps || !availability.stripe ? "vipps" : "stripe");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(cancelled ? "Betalingen ble avbrutt. Du kan prøve igjen." : null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const subtotal = cartSubtotal(items);
  const shippingCost = selectedOption ? selectedOption.priceOre / 100 : 0;
  const total = subtotal + shippingCost;
  const anyProviderReady = availability.stripe || availability.vipps;

  if (!hydrated) return <div className="h-96" aria-busy="true" />;

  if (items.length === 0) {
    return (
      <div className="py-24 text-center">
        <p className="heading-serif text-3xl">Handlekurven din er tom</p>
        <Link href="/" className={buttonClasses("primary", "md", "mt-8")}>Til forsiden</Link>
      </div>
    );
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setFieldErrors({});
    if (!selectedOption) {
      setError("Velg leveringsmåte før du går videre.");
      return;
    }
    if (selectedOption.pickupPoints?.length && !pickupPointId) {
      setError("Velg et hentested for pakken.");
      return;
    }
    setSubmitting(true);
    const form = new FormData(e.currentTarget);
    const payload = {
      customerName: form.get("customerName"),
      email: form.get("email"),
      phone: form.get("phone"),
      addressLine1: form.get("addressLine1"),
      addressLine2: form.get("addressLine2"),
      postalCode: form.get("postalCode"),
      city: form.get("city"),
      notes: form.get("notes"),
      acceptTerms: form.get("acceptTerms") === "on",
      shippingQuote: selectedOption.quote,
      pickupPointId: pickupPointId ?? undefined,
      paymentProvider: provider,
      items: items.map((i) => ({ productId: i.productId, size: i.size, color: i.color, quantity: i.quantity })),
    };

    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as {
        redirectUrl?: string;
        error?: string;
        fieldErrors?: Record<string, string>;
      };
      if (!res.ok || !data.redirectUrl) {
        setError(data.error ?? "Noe gikk galt. Prøv igjen.");
        setFieldErrors(data.fieldErrors ?? {});
        setSubmitting(false);
        // An expired or outdated price: fetch fresh options from the carriers.
        if (res.status === 409 || data.fieldErrors?.shippingQuote) shipping.refresh();
        return;
      }
      // The cart is cleared on the order page once the order is confirmed,
      // so it survives if the customer cancels the payment.
      window.location.assign(data.redirectUrl);
    } catch {
      setError("Kunne ikke kontakte serveren. Sjekk nettforbindelsen og prøv igjen.");
      setSubmitting(false);
    }
  }

  const providers: { id: Provider; title: string; text: string; icon: typeof CreditCard; ready: boolean }[] = [
    { id: "vipps", title: "Vipps", text: "Betal enkelt i Vipps-appen.", icon: Smartphone, ready: availability.vipps },
    { id: "stripe", title: "Kort", text: "Visa og Mastercard via Stripe (3-D Secure).", icon: CreditCard, ready: availability.stripe },
  ];

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-12 lg:grid-cols-12">
      <div className="space-y-12 lg:col-span-7">
        {!anyProviderReady && (
          <div className="flex gap-3 border border-gold-light/60 bg-cream p-5 text-sm text-stone" role="status">
            <AlertCircle className="size-5 shrink-0 text-gold" />
            <p>
              Nettbetaling aktiveres snart. Bestillingen din blir registrert, men <strong>ingen beløp trekkes</strong>.
              Vi kontakter deg for betaling.
            </p>
          </div>
        )}

        <section>
          <h2 className="heading-serif text-3xl">1. Kontaktinformasjon</h2>
          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            <Field label="Fullt navn" name="customerName" autoComplete="name" required error={fieldErrors.customerName} className="sm:col-span-2" />
            <Field label="E-post" name="email" type="email" autoComplete="email" required error={fieldErrors.email} />
            <Field label="Mobilnummer" name="phone" type="tel" autoComplete="tel" placeholder="8 siffer" required error={fieldErrors.phone} />
          </div>
        </section>

        <section>
          <h2 className="heading-serif text-3xl">2. Leveringsadresse</h2>
          <div className="mt-6 grid gap-5 sm:grid-cols-3">
            <Field
              label="Adresse"
              name="addressLine1"
              autoComplete="address-line1"
              required
              value={address.addressLine1}
              onChange={(e) => setAddress((a) => ({ ...a, addressLine1: e.target.value }))}
              error={fieldErrors.addressLine1}
              className="sm:col-span-3"
            />
            <Field label="Leilighet, c/o (valgfritt)" name="addressLine2" autoComplete="address-line2" className="sm:col-span-3" />
            <Field
              label="Postnummer"
              name="postalCode"
              autoComplete="postal-code"
              inputMode="numeric"
              maxLength={4}
              pattern="\d{4}"
              required
              value={address.postalCode}
              onChange={(e) => setAddress((a) => ({ ...a, postalCode: e.target.value.replace(/\D/g, "").slice(0, 4) }))}
              error={fieldErrors.postalCode}
            />
            <Field
              label="Poststed"
              name="city"
              autoComplete="address-level2"
              required
              value={address.city}
              onChange={(e) => setAddress((a) => ({ ...a, city: e.target.value }))}
              error={fieldErrors.city}
              className="sm:col-span-2"
            />
            <p className="text-xs text-muted sm:col-span-3">Vi leverer foreløpig kun til adresser i Norge.</p>
          </div>
        </section>

        <section>
          <h2 className="heading-serif text-3xl">3. Levering</h2>
          <DeliveryOptions
            state={shipping}
            selectedId={optionId}
            onSelect={setOptionId}
            pickupPointId={pickupPointId}
            onSelectPickupPoint={setPickupPointId}
            error={fieldErrors.shippingQuote ?? fieldErrors.pickupPointId}
          />
        </section>

        <section>
          <h2 className="heading-serif text-3xl">4. Betaling</h2>
          <div className="mt-6 grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Betalingsmåte">
            {providers.map((p) => {
              const selected = provider === p.id;
              return (
                <label
                  key={p.id}
                  className={cn(
                    "relative flex cursor-pointer flex-col gap-3 border p-5 transition-colors duration-300",
                    selected ? "border-ink bg-cream" : "border-line hover:border-stone",
                  )}
                >
                  <input
                    type="radio"
                    name="paymentProvider"
                    value={p.id}
                    checked={selected}
                    onChange={() => setProvider(p.id)}
                    className="sr-only"
                  />
                  <span className="flex items-center justify-between">
                    <span className="flex items-center gap-3 text-sm font-medium">
                      <p.icon className="size-5 text-gold" strokeWidth={1.5} /> {p.title}
                    </span>
                    <span
                      className={cn(
                        "size-4 rounded-full border",
                        selected ? "border-[5px] border-ink" : "border-line",
                      )}
                    />
                  </span>
                  <span className="text-xs text-muted">{p.text}</span>
                  {!p.ready && <span className="text-[11px] text-gold">Aktiveres snart</span>}
                </label>
              );
            })}
          </div>
          <p className="mt-4 flex items-center gap-2 text-xs text-muted">
            <Lock className="size-3.5" /> Du sendes til en sikker betalingsside. Kortdata lagres aldri hos oss.
          </p>
        </section>

        <section>
          <label className="block">
            <span className="mb-2 block text-xs tracking-[0.12em] text-stone uppercase">Kommentar til bestillingen (valgfritt)</span>
            <textarea name="notes" rows={3} maxLength={500} className="input-luxe resize-none" />
          </label>
          <label className="mt-6 flex items-start gap-3 text-sm">
            <input type="checkbox" name="acceptTerms" className="mt-1 accent-ink" />
            <span>
              Jeg har lest og godtar{" "}
              <Link href="/vilkar" className="underline underline-offset-4 hover:text-gold" target="_blank">
                kjøpsvilkårene
              </Link>{" "}
              og angreretten.
            </span>
          </label>
          {fieldErrors.acceptTerms && <p className="mt-2 text-xs text-danger">{fieldErrors.acceptTerms}</p>}
        </section>
      </div>

      <aside className="lg:col-span-5">
        <div className="bg-cream p-8 lg:sticky lg:top-28">
          <h2 className="heading-serif text-3xl">Din ordre</h2>
          <ul className="mt-6 max-h-80 space-y-4 overflow-y-auto pr-1">
            {items.map((i) => (
              <li key={`${i.productId}-${i.size}-${i.color}`} className="flex gap-4">
                <div className="relative aspect-[4/5] w-16 shrink-0 overflow-hidden bg-sand">
                  <ProductImage src={i.image} alt={i.name} fill sizes="64px" className="object-cover" />
                  <span className="absolute -top-0 -right-0 flex size-5 items-center justify-center bg-ink text-[10px] text-paper">
                    {i.quantity}
                  </span>
                </div>
                <div className="flex-1 text-sm">
                  <p>{i.name}</p>
                  <p className="text-xs text-muted">
                    {i.color} · Str. {i.size}
                    {i.conditionLabel ? ` · Brukt, ${i.conditionLabel.toLowerCase()}` : ""}
                  </p>
                </div>
                <p className="text-sm">{formatNOK(i.price * i.quantity)}</p>
              </li>
            ))}
          </ul>
          <dl className="mt-8 space-y-3 border-t border-line pt-6 text-sm">
            <div className="flex justify-between">
              <dt className="text-stone">Delsum</dt>
              <dd>{formatNOK(subtotal)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-stone">
                Frakt
                {selectedOption && (
                  <span className="block text-xs text-muted">
                    {selectedOption.carrierName} – {selectedOption.name}
                  </span>
                )}
              </dt>
              <dd>
                {!selectedOption ? (
                  <span className="text-xs text-muted">Velg levering</span>
                ) : shippingCost === 0 ? (
                  "Gratis"
                ) : (
                  formatNOK(shippingCost)
                )}
              </dd>
            </div>
            <div className="flex items-baseline justify-between border-t border-line pt-4">
              <dt>Totalt</dt>
              <dd className="font-serif text-3xl">{formatNOK(total)}</dd>
            </div>
          </dl>
          <p className="mt-1 text-right text-xs text-muted">Herav mva. {formatNOK(Math.round(total * 0.2))}</p>

          <AnimatePresence>
            {error && (
              <motion.p
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                role="alert"
                className="mt-6 flex gap-2 border border-danger/30 bg-paper p-4 text-sm text-danger"
              >
                <AlertCircle className="size-4 shrink-0" /> {error}
              </motion.p>
            )}
          </AnimatePresence>

          <Button type="submit" size="lg" disabled={submitting || !selectedOption} className="mt-8 w-full">
            {submitting ? (
              <>
                <Loader2 className="size-4 animate-spin" /> Behandler …
              </>
            ) : providers.find((p) => p.id === provider)?.ready ? (
              provider === "vipps" ? "Betal med Vipps" : "Gå til kortbetaling"
            ) : (
              "Send bestilling"
            )}
          </Button>
          <p className="mt-4 text-center text-xs text-muted">Prisene kontrolleres på nytt før betaling.</p>
        </div>
      </aside>
    </form>
  );
}
