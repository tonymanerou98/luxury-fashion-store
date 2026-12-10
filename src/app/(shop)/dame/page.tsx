import type { Metadata } from "next";
import { CollectionPage } from "@/components/shop/collection-page";
import type { SearchParams } from "@/lib/filters";

export const metadata: Metadata = {
  title: "Dame",
  description: "Flytende silhuetter, edle materialer og tidløse snitt – laget for kvinnen som verdsetter kvalitet.",
};

export default function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return (
    <CollectionPage
      eyebrow="Kolleksjon for dame"
      title="Dame"
      description="Flytende silhuetter, edle materialer og tidløse snitt – laget for kvinnen som verdsetter kvalitet."
      base={{ gender: "dame" }}
      facet="category"
      searchParams={searchParams}
    />
  );
}
