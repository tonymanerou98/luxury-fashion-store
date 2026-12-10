import type { Metadata } from "next";
import { CollectionPage } from "@/components/shop/collection-page";
import type { SearchParams } from "@/lib/filters";

export const metadata: Metadata = {
  title: "T-skjorter",
  description: "Basisplagg på sitt beste: pimabomull, silke og tung jersey med perfekt passform.",
};

export default function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return (
    <CollectionPage
      eyebrow="Kategori"
      title="T-skjorter"
      description="Basisplagg på sitt beste: pimabomull, silke og tung jersey med perfekt passform."
      base={{ category: "t-skjorter" }}
      facet="gender"
      searchParams={searchParams}
    />
  );
}
