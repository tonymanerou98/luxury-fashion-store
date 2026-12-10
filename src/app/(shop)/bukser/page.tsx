import type { Metadata } from "next";
import { CollectionPage } from "@/components/shop/collection-page";
import type { SearchParams } from "@/lib/filters";

export const metadata: Metadata = {
  title: "Bukser",
  description: "Skreddersydde ullbukser, vide crepebukser og avslappede favoritter.",
};

export default function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return (
    <CollectionPage
      eyebrow="Kategori"
      title="Bukser"
      description="Skreddersydde ullbukser, vide crepebukser og avslappede favoritter."
      base={{ category: "bukser" }}
      facet="gender"
      searchParams={searchParams}
    />
  );
}
