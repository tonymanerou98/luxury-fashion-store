import { Hero } from "@/components/home/hero";
import { Marquee } from "@/components/home/marquee";
import { CategoryTiles } from "@/components/home/category-tiles";
import { GenderSplit } from "@/components/home/gender-split";
import { BrandStory } from "@/components/home/brand-story";
import { ServiceHighlights } from "@/components/home/service-highlights";
import { ProductGrid } from "@/components/shop/product-grid";
import { Reveal } from "@/components/ui/reveal";
import { ButtonLink } from "@/components/ui/button";
import { getFeaturedProducts } from "@/lib/products";

export default async function HomePage() {
  const featured = await getFeaturedProducts(8);
  return (
    <>
      <Hero />
      <Marquee />
      <CategoryTiles />
      <section className="bg-cream py-24 sm:py-32">
        <div className="container-luxe">
          <Reveal className="mb-14 text-center">
            <p className="eyebrow text-gold">Utvalgte favoritter</p>
            <h2 className="heading-serif mt-4 text-4xl sm:text-6xl">Sesongens høydepunkter</h2>
            <div className="gold-rule mx-auto mt-8 w-24" />
          </Reveal>
          <ProductGrid products={featured} />
          <div className="mt-16 text-center">
            <ButtonLink href="/jakker" variant="outline">
              Se hele kolleksjonen
            </ButtonLink>
          </div>
        </div>
      </section>
      <GenderSplit />
      <BrandStory />
      <ServiceHighlights />
    </>
  );
}
