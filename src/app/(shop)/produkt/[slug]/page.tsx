import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeletons";
import { ProductDetail } from "@/components/shop/product-detail";
import { ProductGrid } from "@/components/shop/product-grid";
import { Reveal } from "@/components/ui/reveal";
import { getAllProductSlugs, getProductBySlug, getRelatedProducts } from "@/lib/products";
import { categoryLabel } from "@/lib/catalog";

type Props = { params: Promise<{ slug: string }> };

export async function generateStaticParams() {
  const slugs = await getAllProductSlugs();
  return slugs.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) return { title: "Fant ikke produktet" };
  return { title: product.name, description: product.description.slice(0, 155) };
}

export default function ProductPage({ params }: Props) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ProductContent params={params} />
    </Suspense>
  );
}

async function ProductContent({ params }: Props) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) notFound();
  const related = await getRelatedProducts(product.id, product.category);

  return (
    <div className="container-luxe py-8 sm:py-12">
      <nav aria-label="Brødsmuler" className="mb-8 text-xs text-muted">
        <ol className="flex flex-wrap items-center gap-2">
          <li>
            <Link href="/" className="hover:text-ink">Hjem</Link>
          </li>
          <li aria-hidden>/</li>
          <li>
            <Link href={`/${product.category}`} className="hover:text-ink">{categoryLabel(product.category)}</Link>
          </li>
          <li aria-hidden>/</li>
          <li className="text-ink" aria-current="page">{product.name}</li>
        </ol>
      </nav>

      <ProductDetail product={product} />

      {related.length > 0 && (
        <section className="mt-28 border-t border-line pt-20">
          <Reveal className="mb-12 text-center">
            <p className="eyebrow text-gold">Kanskje du også liker</p>
            <h2 className="heading-serif mt-4 text-4xl">Fullfør looken</h2>
          </Reveal>
          <ProductGrid products={related} />
        </section>
      )}
    </div>
  );
}
