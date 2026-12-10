import type { Metadata } from "next";
import { CollectionPage } from "@/components/shop/collection-page";
import type { SearchParams } from "@/lib/filters";

export const metadata: Metadata = {
  title: "Hettegensere",
  description: "Komfort møter eleganse i børstet bomull og kasjmirblandinger.",
};

export default function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return (
    <CollectionPage
      eyebrow="Kategori"
      title="Hettegensere"
      description="Komfort møter eleganse i børstet bomull og kasjmirblandinger."
      base={{ category: "hettegensere" }}
      facet="gender"
      searchParams={searchParams}
    />
  );
}
