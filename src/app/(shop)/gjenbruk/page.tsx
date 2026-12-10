import type { Metadata } from "next";
import { CollectionPage } from "@/components/shop/collection-page";
import type { SearchParams } from "@/lib/filters";

export const metadata: Metadata = {
  title: "Gjenbruk – utvalgte brukte plagg",
  description:
    "Kvalitetssikrede brukte plagg fra LUXURY FASHION. Hvert plagg er kontrollert, rengjort og merket med tydelig stand.",
};

export default function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return (
    <CollectionPage
      eyebrow="Gjenbruk"
      title="Brukte plagg"
      description="Utvalgte brukte plagg i edle materialer. Hvert plagg er kontrollert, rengjort og merket med tydelig stand – ofte finnes det bare ett eksemplar."
      base={{ listingType: "brukt" }}
      facet="both"
      showListingType={false}
      searchParams={searchParams}
    />
  );
}
