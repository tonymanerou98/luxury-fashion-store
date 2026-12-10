"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { ShoppingBag, X } from "lucide-react";
import { useEffect } from "react";
import { cartSubtotal, lineKey, lineMax, useCart } from "@/store/cart";
import { ProductImage } from "@/components/ui/product-image";
import { QuantityStepper } from "@/components/shop/quantity-stepper";
import { FreeShippingProgress } from "@/components/shop/free-shipping-progress";
import { buttonClasses } from "@/components/ui/button";
import { formatNOK } from "@/lib/utils";

export function CartDrawer() {
  const { items, isOpen, close, updateQuantity, removeItem } = useCart();
  const subtotal = cartSubtotal(items);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [isOpen, close]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          className="fixed inset-0 z-[70]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.3 }}
        >
          <div className="absolute inset-0 bg-ink/50 backdrop-blur-[2px]" onClick={close} />
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label="Handlekurv"
            className="absolute inset-y-0 right-0 flex w-full max-w-md flex-col bg-paper shadow-2xl"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="flex items-center justify-between border-b border-line px-6 py-5">
              <h2 className="font-serif text-2xl font-light">Handlekurv</h2>
              <button type="button" onClick={close} className="-mr-2 p-2 hover:text-gold" aria-label="Lukk handlekurv">
                <X className="size-5" strokeWidth={1.5} />
              </button>
            </div>

            {items.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-5 px-6 text-center">
                <ShoppingBag className="size-10 text-gold-light" strokeWidth={1} />
                <p className="font-serif text-2xl font-light">Handlekurven din er tom</p>
                <p className="text-sm text-muted">Oppdag vår nyeste kolleksjon.</p>
                <Link href="/herre" onClick={close} className={buttonClasses("outline", "sm")}>
                  Fortsett å handle
                </Link>
              </div>
            ) : (
              <>
                <div className="px-6 pt-5">
                  <FreeShippingProgress subtotal={subtotal} />
                </div>
                <ul className="flex-1 divide-y divide-line overflow-y-auto px-6">
                  <AnimatePresence initial={false}>
                    {items.map((item) => {
                      const key = lineKey(item);
                      return (
                        <motion.li
                          key={key}
                          layout
                          initial={{ opacity: 0, x: 24 }}
                          animate={{ opacity: 1, x: 0 }}
                          exit={{ opacity: 0, x: 24, height: 0 }}
                          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                          className="flex gap-4 py-5"
                        >
                          <Link
                            href={`/produkt/${item.slug}`}
                            onClick={close}
                            className="relative aspect-[4/5] w-20 shrink-0 overflow-hidden bg-sand"
                          >
                            <ProductImage src={item.image} alt={item.name} fill sizes="80px" className="object-cover" />
                          </Link>
                          <div className="flex min-w-0 flex-1 flex-col">
                            <div className="flex justify-between gap-3">
                              <p className="text-sm leading-snug">{item.name}</p>
                              <p className="text-sm whitespace-nowrap">{formatNOK(item.price * item.quantity)}</p>
                            </div>
                            <p className="mt-1 text-xs text-muted">
                              {item.color} · Str. {item.size}
                              {item.conditionLabel ? ` · Brukt, ${item.conditionLabel.toLowerCase()}` : ""}
                            </p>
                            <div className="mt-auto flex items-center justify-between pt-3">
                              <QuantityStepper
                                size="sm"
                                value={item.quantity}
                                max={lineMax(item)}
                                onChange={(q) => updateQuantity(key, q)}
                              />
                              <button
                                type="button"
                                onClick={() => removeItem(key)}
                                className="text-xs text-muted underline-offset-4 hover:text-ink hover:underline"
                              >
                                Fjern
                              </button>
                            </div>
                          </div>
                        </motion.li>
                      );
                    })}
                  </AnimatePresence>
                </ul>
                <div className="space-y-4 border-t border-line px-6 py-6">
                  <div className="flex items-baseline justify-between">
                    <span className="eyebrow text-stone">Delsum</span>
                    <span className="font-serif text-2xl">{formatNOK(subtotal)}</span>
                  </div>
                  <p className="text-xs text-muted">Inkl. 25 % mva. Frakt beregnes i kassen.</p>
                  <Link href="/kasse" onClick={close} className={buttonClasses("primary", "md", "w-full")}>
                    Gå til kassen
                  </Link>
                  <Link href="/handlekurv" onClick={close} className={buttonClasses("outline", "md", "w-full")}>
                    Se handlekurv
                  </Link>
                </div>
              </>
            )}
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
