import type { Metadata } from "next";
import { CollectionPage } from "@/components/shop/collection-page";
import type { SearchParams } from "@/lib/filters";

export const metadata: Metadata = {
  title: "Herre",
  description: "Skreddersydde frakker, myke hettegensere og perfekte basisplagg – herregarderoben, raffinert.",
};

export default function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return (
    <CollectionPage
      eyebrow="Kolleksjon for herre"
      title="Herre"
      description="Skreddersydde frakker, myke hettegensere og perfekte basisplagg – herregarderoben, raffinert."
      base={{ gender: "herre" }}
      facet="category"
      searchParams={searchParams}
    />
  );
}
