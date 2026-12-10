"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { Check, Plus } from "lucide-react";
import { useState } from "react";
import type { Product } from "@/lib/catalog";
import { categoryLabel, conditionInfo } from "@/lib/catalog";
import { ConditionBadge } from "./condition";
import { ProductImage } from "@/components/ui/product-image";
import { Price } from "@/components/ui/price";
import { useCart } from "@/store/cart";
import { cn } from "@/lib/utils";

/**
 * Product card adapted from the 21st.dev "Product Card" (beratberkayg):
 * image fade on colour change, colour swatches, size chips and an
 * add-to-cart success state, restyled for a black / white / gold brand.
 */
export function ProductCard({ product, priority = false }: { product: Product; priority?: boolean }) {
  const [colorIndex, setColorIndex] = useState(0);
  const [added, setAdded] = useState<string | null>(null);
  const addItem = useCart((s) => s.addItem);

  const color = product.colors[colorIndex];
  const image = product.images[colorIndex] ?? product.images[0];
  const hoverImage = product.images[product.images.length - 1];
  const soldOut = product.stock <= 0;
  const discount =
    product.compareAtPrice && product.compareAtPrice > product.price
      ? Math.round((1 - product.price / product.compareAtPrice) * 100)
      : 0;

  function quickAdd(size: string) {
    addItem({
      productId: product.id,
      slug: product.slug,
      name: product.name,
      image,
      price: product.price,
      size,
      color: color?.name ?? "",
      maxQuantity: product.stock,
      conditionLabel: conditionInfo(product.condition)?.label ?? null,
    });
    setAdded(size);
    setTimeout(() => setAdded(null), 1600);
  }

  return (
    <article className="group relative">
      <div className="relative aspect-[4/5] overflow-hidden bg-sand">
        <Link href={`/produkt/${product.slug}`} aria-label={product.name} className="absolute inset-0">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.div
              key={image}
              className="absolute inset-0"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.45 }}
            >
              <ProductImage
                src={image}
                alt={`${product.name} i ${color?.name ?? ""}`}
                fill
                priority={priority}
                sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
                className="object-cover transition-transform duration-[1200ms] ease-luxe group-hover:scale-[1.04]"
              />
            </motion.div>
          </AnimatePresence>
          {hoverImage && hoverImage !== image && (
            <ProductImage
              src={hoverImage}
              alt=""
              fill
              sizes="(min-width: 1024px) 25vw, 50vw"
              className="object-cover opacity-0 transition-opacity duration-700 ease-luxe group-hover:opacity-100 max-md:hidden"
            />
          )}
        </Link>

        <div className="pointer-events-none absolute top-3 left-3 flex flex-col gap-1.5">
          {soldOut && <span className="bg-paper px-2.5 py-1 text-[10px] tracking-[0.18em] uppercase">Utsolgt</span>}
          {!soldOut && discount > 0 && (
            <span className="bg-ink px-2.5 py-1 text-[10px] tracking-[0.18em] text-gold-pale uppercase">
              −{discount} %
            </span>
          )}
          {product.listingType === "brukt" && <ConditionBadge condition={product.condition} />}
          {!soldOut && product.listingType !== "brukt" && product.stock > 0 && product.stock <= 5 && (
            <span className="bg-paper px-2.5 py-1 text-[10px] tracking-[0.18em] uppercase">Få igjen</span>
          )}
        </div>

        {!soldOut && (
          <div className="absolute inset-x-3 bottom-3 translate-y-3 opacity-0 transition-all duration-500 ease-luxe group-focus-within:translate-y-0 group-focus-within:opacity-100 group-hover:translate-y-0 group-hover:opacity-100 max-md:hidden">
            <div className="bg-paper/95 p-3 backdrop-blur">
              <p className="mb-2 flex items-center gap-1.5 text-[10px] tracking-[0.2em] text-stone uppercase">
                <Plus className="size-3" /> Legg i handlekurv
              </p>
              <div className="flex flex-wrap gap-1.5">
                {product.sizes.map((size) => (
                  <button
                    key={size}
                    type="button"
                    onClick={() => quickAdd(size)}
                    className={cn(
                      "flex h-8 min-w-9 items-center justify-center border px-2 text-[11px] font-medium transition-colors duration-300",
                      added === size ? "border-gold bg-gold text-paper" : "border-line hover:border-ink hover:bg-ink hover:text-paper",
                    )}
                    aria-label={`Legg til størrelse ${size}`}
                  >
                    {added === size ? <Check className="size-3.5" /> : size}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="mt-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10px] tracking-[0.22em] text-muted uppercase">{categoryLabel(product.category)}</p>
          <h3 className="mt-1.5 text-sm leading-snug">
            <Link href={`/produkt/${product.slug}`} className="transition-colors hover:text-gold">
              {product.name}
            </Link>
          </h3>
        </div>
        <Price price={product.price} compareAtPrice={product.compareAtPrice} className="shrink-0 text-sm" />
      </div>

      {product.colors.length > 1 && (
        <div className="mt-3 flex items-center gap-2" role="radiogroup" aria-label="Farge">
          {product.colors.map((c, i) => (
            <button
              key={c.name}
              type="button"
              role="radio"
              aria-checked={i === colorIndex}
              aria-label={c.name}
              title={c.name}
              onClick={() => setColorIndex(i)}
              className={cn(
                "size-4 rounded-full border border-ink/15 transition-shadow duration-300",
                i === colorIndex ? "ring-1 ring-ink ring-offset-2" : "hover:ring-1 hover:ring-muted hover:ring-offset-2",
              )}
              style={{ backgroundColor: c.hex }}
            />
          ))}
        </div>
      )}
    </article>
  );
}
