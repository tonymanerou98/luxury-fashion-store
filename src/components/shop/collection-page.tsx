import { Suspense } from "react";
import Link from "next/link";
import { FilterBar } from "./filter-bar";
import { ProductGrid } from "./product-grid";
import { Reveal } from "@/components/ui/reveal";
import { GridSkeleton } from "@/components/ui/skeletons";
import { getAvailableColors, getProducts, type ProductFilters } from "@/lib/products";
import { parseFilters, type SearchParams } from "@/lib/filters";

interface Props {
  eyebrow: string;
  title: string;
  description: string;
  base: ProductFilters;
  searchParams: Promise<SearchParams>;
  facet?: "category" | "gender" | "both";
  /** Show the "Ny / Brukt" filter (hidden on pages that already fix the type). */
  showListingType?: boolean;
}

async function CollectionResults({
  base,
  searchParams,
  facet,
  showListingType,
}: Pick<Props, "base" | "searchParams" | "facet" | "showListingType">) {
  const params = await searchParams;
  const filters = { ...parseFilters(params), ...base };
  const [products, colors] = await Promise.all([getProducts(filters), getAvailableColors()]);

  return (
    <>
      <FilterBar
        resultCount={products.length}
        colors={colors}
        facet={facet}
        showListingType={showListingType}
        alwaysShowConditions={base.listingType === "brukt"}
      />
      <div className="py-12 sm:py-16">
        {products.length > 0 ? (
          <ProductGrid products={products} />
        ) : (
          <div className="py-24 text-center">
            <p className="heading-serif text-3xl">Ingen produkter matcher filtrene</p>
            <p className="mt-4 text-sm text-muted">Prøv å fjerne noen filtre eller utforsk hele kolleksjonen.</p>
            <Link href="/herre" className="mt-8 inline-block text-xs tracking-[0.2em] uppercase underline underline-offset-8 hover:text-gold">
              Se alle plagg
            </Link>
          </div>
        )}
      </div>
    </>
  );
}

export function CollectionPage({ eyebrow, title, description, base, searchParams, facet, showListingType = true }: Props) {
  return (
    <>
      <section className="bg-cream">
        <div className="container-luxe py-16 text-center sm:py-24">
          <Reveal>
            <p className="eyebrow text-gold">{eyebrow}</p>
            <h1 className="heading-serif mt-5 text-5xl sm:text-7xl">{title}</h1>
            <div className="gold-rule mx-auto mt-8 w-24" />
            <p className="mx-auto mt-8 max-w-xl text-sm leading-relaxed text-stone">{description}</p>
          </Reveal>
        </div>
      </section>
      <div className="container-luxe">
        <Suspense
          fallback={
            <>
              <div className="h-14 border-y border-line" />
              <div className="py-12 sm:py-16">
                <GridSkeleton />
              </div>
            </>
          }
        >
          <CollectionResults base={base} searchParams={searchParams} facet={facet} showListingType={showListingType} />
        </Suspense>
      </div>
    </>
  );
}
