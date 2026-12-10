"use client";

import { AnimatePresence, motion } from "motion/react";
import { Check, ChevronDown, RotateCcw, ShieldCheck, Truck } from "lucide-react";
import { useState } from "react";
import type { Product } from "@/lib/catalog";
import { categoryLabel, conditionInfo, genderLabel } from "@/lib/catalog";
import { ConditionScale } from "./condition";
import { ProductImage } from "@/components/ui/product-image";
import { Price } from "@/components/ui/price";
import { Button } from "@/components/ui/button";
import { QuantityStepper } from "./quantity-stepper";
import { useCart } from "@/store/cart";
import { FREE_SHIPPING_THRESHOLD_NOK } from "@/lib/shipping";
import { cn, formatNOK } from "@/lib/utils";

export function ProductDetail({ product }: { product: Product }) {
  const [imageIndex, setImageIndex] = useState(0);
  const [colorIndex, setColorIndex] = useState(0);
  const [size, setSize] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [sizeError, setSizeError] = useState(false);
  const [added, setAdded] = useState(false);
  const [openSection, setOpenSection] = useState<string | null>("beskrivelse");
  const addItem = useCart((s) => s.addItem);

  const soldOut = product.stock <= 0;
  const maxQuantity = Math.max(1, Math.min(10, product.stock));
  const color = product.colors[colorIndex];

  function selectColor(i: number) {
    setColorIndex(i);
    if (product.images[i]) setImageIndex(i);
  }

  function addToCart() {
    if (!size) {
      setSizeError(true);
      return;
    }
    addItem(
      {
        productId: product.id,
        slug: product.slug,
        name: product.name,
        image: product.images[colorIndex] ?? product.images[0],
        price: product.price,
        size,
        color: color?.name ?? "",
        maxQuantity: product.stock,
        conditionLabel: conditionInfo(product.condition)?.label ?? null,
      },
      quantity,
    );
    setAdded(true);
    setTimeout(() => setAdded(false), 2000);
  }

  const sections = [
    { id: "beskrivelse", title: "Beskrivelse", body: product.description },
    {
      id: "levering",
      title: "Levering og retur",
      body: `Sendes innen 1–2 virkedager til hele fastlands-Norge. Du velger transportør, hentested eller hjemlevering i kassen, og ser den eksakte fraktprisen før du betaler.${FREE_SHIPPING_THRESHOLD_NOK > 0 ? ` Fri frakt til hentested ved kjøp over ${formatNOK(FREE_SHIPPING_THRESHOLD_NOK)}.` : ""} 30 dagers åpent kjøp.`,
    },
    {
      id: "pleie",
      title: "Pleie",
      body: "Følg vaskeanvisningen i plagget. Vi anbefaler skånsom vask på lav temperatur og lufttørking for å bevare form og farge.",
    },
  ];

  return (
    <div className="grid gap-10 lg:grid-cols-12 lg:gap-16">
      {/* Gallery */}
      <div className="lg:col-span-7">
        <div className="flex flex-col-reverse gap-4 sm:flex-row">
          <div className="flex gap-3 sm:flex-col" role="tablist" aria-label="Produktbilder">
            {product.images.map((img, i) => (
              <button
                key={img + i}
                type="button"
                role="tab"
                aria-selected={i === imageIndex}
                aria-label={`Bilde ${i + 1}`}
                onClick={() => setImageIndex(i)}
                className={cn(
                  "relative aspect-[4/5] w-16 overflow-hidden bg-sand transition-opacity duration-300 sm:w-20",
                  i === imageIndex ? "ring-1 ring-ink" : "opacity-60 hover:opacity-100",
                )}
              >
                <ProductImage src={img} alt="" fill sizes="80px" className="object-cover" />
              </button>
            ))}
          </div>
          <div className="relative aspect-[4/5] flex-1 overflow-hidden bg-sand">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.div
                key={imageIndex}
                className="absolute inset-0"
                initial={{ opacity: 0, scale: 1.03 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
              >
                <ProductImage
                  src={product.images[imageIndex] ?? product.images[0]}
                  alt={`${product.name} – bilde ${imageIndex + 1}`}
                  fill
                  priority
                  sizes="(min-width: 1024px) 55vw, 100vw"
                  className="object-cover"
                />
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* Info */}
      <div className="lg:col-span-5">
        <div className="lg:sticky lg:top-28">
          <p className="eyebrow text-gold">
            {product.listingType === "brukt" ? "Gjenbruk · " : ""}
            {genderLabel(product.gender)} · {categoryLabel(product.category)}
          </p>
          <h1 className="heading-serif mt-4 text-4xl sm:text-5xl">{product.name}</h1>
          <Price price={product.price} compareAtPrice={product.compareAtPrice} className="mt-5 text-xl" />
          <p className="mt-1 text-xs text-muted">Inkl. mva.</p>

          {product.listingType === "brukt" && (
            <div className="mt-8">
              <ConditionScale condition={product.condition} note={product.conditionNote} />
            </div>
          )}

          <div className="mt-10">
            <p className="text-xs tracking-[0.18em] uppercase">
              Farge: <span className="text-stone normal-case tracking-normal">{color?.name}</span>
            </p>
            <div className="mt-4 flex gap-3" role="radiogroup" aria-label="Velg farge">
              {product.colors.map((c, i) => (
                <button
                  key={c.name}
                  type="button"
                  role="radio"
                  aria-checked={i === colorIndex}
                  aria-label={c.name}
                  title={c.name}
                  onClick={() => selectColor(i)}
                  className={cn(
                    "size-9 rounded-full border border-ink/15 transition-shadow duration-300",
                    i === colorIndex ? "ring-1 ring-ink ring-offset-[3px]" : "hover:ring-1 hover:ring-muted hover:ring-offset-[3px]",
                  )}
                  style={{ backgroundColor: c.hex }}
                />
              ))}
            </div>
          </div>

          <div className="mt-8">
            <div className="flex items-center justify-between">
              <p className="text-xs tracking-[0.18em] uppercase">Størrelse</p>
              <span className="text-xs text-muted">Normal i størrelsen</span>
            </div>
            <div className="mt-4 grid grid-cols-5 gap-2" role="radiogroup" aria-label="Velg størrelse">
              {product.sizes.map((s) => (
                <button
                  key={s}
                  type="button"
                  role="radio"
                  aria-checked={size === s}
                  onClick={() => {
                    setSize(s);
                    setSizeError(false);
                  }}
                  className={cn(
                    "h-12 border text-sm transition-colors duration-300",
                    size === s ? "border-ink bg-ink text-paper" : "border-line hover:border-ink",
                  )}
                >
                  {s}
                </button>
              ))}
            </div>
            <AnimatePresence>
              {sizeError && (
                <motion.p
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="mt-3 text-xs text-danger"
                  role="alert"
                >
                  Velg en størrelse før du legger varen i handlekurven.
                </motion.p>
              )}
            </AnimatePresence>
          </div>

          <div className="mt-8 flex gap-3">
            {maxQuantity > 1 && (
              <QuantityStepper value={quantity} max={maxQuantity} onChange={(q) => setQuantity(Math.max(1, q))} />
            )}
            <Button onClick={addToCart} disabled={soldOut} className="flex-1" size="md">
              {soldOut ? (
                "Utsolgt"
              ) : added ? (
                <>
                  <Check className="size-4" /> Lagt i handlekurv
                </>
              ) : (
                "Legg i handlekurv"
              )}
            </Button>
          </div>
          {!soldOut && product.stock === 1 && (
            <p className="mt-3 text-xs text-gold">
              {product.listingType === "brukt" ? "Unikt plagg – kun ett eksemplar" : "Kun 1 igjen på lager"}
            </p>
          )}
          {!soldOut && product.stock > 1 && product.stock <= 5 && (
            <p className="mt-3 text-xs text-gold">Kun {product.stock} igjen på lager</p>
          )}

          <ul className="mt-10 grid grid-cols-3 gap-3 border-y border-line py-6 text-center text-[11px] text-stone">
            <li className="flex flex-col items-center gap-2">
              <Truck className="size-5 text-gold" strokeWidth={1.25} /> Rask levering i Norge
            </li>
            <li className="flex flex-col items-center gap-2">
              <RotateCcw className="size-5 text-gold" strokeWidth={1.25} /> 30 dagers retur
            </li>
            <li className="flex flex-col items-center gap-2">
              <ShieldCheck className="size-5 text-gold" strokeWidth={1.25} /> Sikker betaling
            </li>
          </ul>

          <div className="mt-4 divide-y divide-line">
            {sections.map((s) => (
              <div key={s.id}>
                <button
                  type="button"
                  onClick={() => setOpenSection(openSection === s.id ? null : s.id)}
                  aria-expanded={openSection === s.id}
                  className="flex w-full items-center justify-between py-5 text-xs tracking-[0.18em] uppercase"
                >
                  {s.title}
                  <ChevronDown
                    className={cn("size-4 transition-transform duration-500", openSection === s.id && "rotate-180")}
                  />
                </button>
                <AnimatePresence initial={false}>
                  {openSection === s.id && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                      className="overflow-hidden"
                    >
                      <p className="pb-6 text-sm leading-relaxed text-stone">{s.body}</p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
