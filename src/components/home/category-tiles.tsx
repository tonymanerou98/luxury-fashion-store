import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { ProductImage } from "@/components/ui/product-image";
import { Stagger, StaggerItem, Reveal } from "@/components/ui/reveal";
import { CATEGORIES } from "@/lib/catalog";

export function CategoryTiles() {
  return (
    <section id="kategorier" className="container-luxe scroll-mt-24 py-24 lg:scroll-mt-36 sm:py-32">
      <Reveal className="mb-14 flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-end">
        <div>
          <p className="eyebrow text-gold">Kategorier</p>
          <h2 className="heading-serif mt-4 text-4xl sm:text-6xl">Utforsk kolleksjonen</h2>
        </div>
        <p className="max-w-sm text-sm leading-relaxed text-stone">
          Fra perfekte basisplagg til statement-ytterplagg – hvert plagg er valgt for kvalitet og varighet.
        </p>
      </Reveal>
      <Stagger className="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
        {CATEGORIES.map((c, i) => (
          <StaggerItem key={c.slug} className={i % 2 === 1 ? "lg:mt-16" : ""}>
            <Link href={`/${c.slug}`} className="group block">
              <div className="relative aspect-[3/4] overflow-hidden bg-sand">
                <ProductImage
                  src={`/images/kategori-${c.slug}.svg`}
                  alt={c.label}
                  fill
                  sizes="(min-width: 1024px) 25vw, 50vw"
                  className="object-cover transition-transform duration-[1400ms] ease-luxe group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-ink/0 transition-colors duration-700 group-hover:bg-ink/10" />
              </div>
              <div className="mt-5 flex items-center justify-between">
                <h3 className="heading-serif text-2xl sm:text-3xl">{c.label}</h3>
                <ArrowUpRight
                  className="size-5 text-gold transition-transform duration-500 ease-luxe group-hover:translate-x-1 group-hover:-translate-y-1"
                  strokeWidth={1.25}
                />
              </div>
            </Link>
          </StaggerItem>
        ))}
      </Stagger>
    </section>
  );
}
