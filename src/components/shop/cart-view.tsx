"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { ShoppingBag, X } from "lucide-react";
import { cartSubtotal, lineKey, lineMax, useCart } from "@/store/cart";
import { useHydrated } from "@/hooks/use-hydrated";
import { ProductImage } from "@/components/ui/product-image";
import { QuantityStepper } from "./quantity-stepper";
import { FreeShippingProgress } from "./free-shipping-progress";
import { buttonClasses } from "@/components/ui/button";
import { PaymentBadges } from "@/components/ui/payment-badges";
import { formatNOK } from "@/lib/utils";

export function CartView() {
  const hydrated = useHydrated();
  const { items, updateQuantity, removeItem } = useCart();
  const subtotal = cartSubtotal(items);

  if (!hydrated) return <div className="h-96" aria-busy="true" />;

  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center py-24 text-center">
        <ShoppingBag className="size-12 text-gold-light" strokeWidth={1} />
        <p className="heading-serif mt-6 text-3xl">Handlekurven din er tom</p>
        <p className="mt-3 text-sm text-muted">Når du legger til varer, vises de her.</p>
        <div className="mt-10 flex flex-wrap justify-center gap-4">
          <Link href="/dame" className={buttonClasses("primary")}>Handle dame</Link>
          <Link href="/herre" className={buttonClasses("outline")}>Handle herre</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-12 lg:grid-cols-12">
      <div className="lg:col-span-8">
        <div className="hidden grid-cols-12 border-b border-line pb-4 text-[11px] tracking-[0.2em] text-muted uppercase sm:grid">
          <span className="col-span-6">Produkt</span>
          <span className="col-span-3 text-center">Antall</span>
          <span className="col-span-3 text-right">Sum</span>
        </div>
        <ul className="divide-y divide-line">
          <AnimatePresence initial={false}>
            {items.map((item) => {
              const key = lineKey(item);
              return (
                <motion.li
                  key={key}
                  layout
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                  className="grid grid-cols-12 items-center gap-4 py-6"
                >
                  <div className="col-span-12 flex gap-5 sm:col-span-6">
                    <Link href={`/produkt/${item.slug}`} className="relative aspect-[4/5] w-24 shrink-0 overflow-hidden bg-sand">
                      <ProductImage src={item.image} alt={item.name} fill sizes="96px" className="object-cover" />
                    </Link>
                    <div className="flex flex-col">
                      <Link href={`/produkt/${item.slug}`} className="text-sm hover:text-gold">{item.name}</Link>
                      <p className="mt-1 text-xs text-muted">{item.color} · Str. {item.size}
                              {item.conditionLabel ? ` · Brukt, ${item.conditionLabel.toLowerCase()}` : ""}</p>
                      <p className="mt-1 text-xs text-muted">{formatNOK(item.price)} per stk.</p>
                      <button
                        type="button"
                        onClick={() => removeItem(key)}
                        className="mt-auto flex items-center gap-1 self-start pt-3 text-xs text-muted hover:text-ink"
                      >
                        <X className="size-3" /> Fjern
                      </button>
                    </div>
                  </div>
                  <div className="col-span-6 sm:col-span-3 sm:text-center">
                    <QuantityStepper value={item.quantity} max={lineMax(item)} onChange={(q) => updateQuantity(key, q)} />
                  </div>
                  <p className="col-span-6 text-right font-serif text-xl sm:col-span-3">{formatNOK(item.price * item.quantity)}</p>
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ul>
        <Link href="/herre" className="mt-6 inline-block text-xs tracking-[0.2em] uppercase underline underline-offset-8 hover:text-gold">
          Fortsett å handle
        </Link>
      </div>

      <aside className="lg:col-span-4">
        <div className="bg-cream p-8 lg:sticky lg:top-28">
          <h2 className="heading-serif text-3xl">Oppsummering</h2>
          <div className="mt-6">
            <FreeShippingProgress subtotal={subtotal} />
          </div>
          <dl className="mt-8 space-y-3 text-sm">
            <div className="flex justify-between">
              <dt className="text-stone">Delsum</dt>
              <dd>{formatNOK(subtotal)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-stone">Frakt</dt>
              <dd className="text-muted">Beregnes i kassen</dd>
            </div>
            <div className="flex justify-between border-t border-line pt-4 text-base">
              <dt>Totalt</dt>
              <dd className="font-serif text-2xl">{formatNOK(subtotal)}</dd>
            </div>
          </dl>
          <p className="mt-2 text-xs text-muted">Herav mva. {formatNOK(Math.round(subtotal * 0.2))}</p>
          <Link href="/kasse" className={buttonClasses("primary", "lg", "mt-8 w-full")}>
            Gå til kassen
          </Link>
          <PaymentBadges className="mt-6 justify-center" />
        </div>
      </aside>
    </div>
  );
}
