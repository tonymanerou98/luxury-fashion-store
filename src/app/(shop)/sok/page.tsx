import type { Metadata } from "next";
import { Suspense } from "react";
import { CollectionPage } from "@/components/shop/collection-page";
import { GridSkeleton } from "@/components/ui/skeletons";
import type { SearchParams } from "@/lib/filters";

export const metadata: Metadata = { title: "Søk", robots: { index: false } };

async function SearchContent({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.slice(0, 60) : "";
  return (
    <CollectionPage
      eyebrow="Søkeresultater"
      title={q ? `«${q}»` : "Søk"}
      description={q ? "Produkter som matcher søket ditt." : "Skriv inn et søkeord for å finne produkter."}
      base={{}}
      facet="both"
      searchParams={searchParams}
    />
  );
}

export default function SearchPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return (
    <Suspense fallback={<div className="container-luxe py-24"><GridSkeleton /></div>}>
      <SearchContent searchParams={searchParams} />
    </Suspense>
  );
}
