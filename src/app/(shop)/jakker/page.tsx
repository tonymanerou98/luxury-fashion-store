import type { Metadata } from "next";
import { CollectionPage } from "@/components/shop/collection-page";
import type { SearchParams } from "@/lib/filters";

export const metadata: Metadata = {
  title: "Jakker",
  description: "Frakker, trenchcoats og skinnjakker som tåler det norske klimaet – med stil.",
};

export default function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return (
    <CollectionPage
      eyebrow="Kategori"
      title="Jakker"
      description="Frakker, trenchcoats og skinnjakker som tåler det norske klimaet – med stil."
      base={{ category: "jakker" }}
      facet="gender"
      searchParams={searchParams}
    />
  );
}
