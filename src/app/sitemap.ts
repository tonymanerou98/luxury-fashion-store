import type { MetadataRoute } from "next";
import { getAllProductSlugs } from "@/lib/products";
import { MAIN_NAV } from "@/lib/navigation";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  "use cache";
  const base = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
  const slugs = await getAllProductSlugs();
  return [
    { url: base, changeFrequency: "daily", priority: 1 },
    ...MAIN_NAV.map((n) => ({ url: `${base}${n.href}`, changeFrequency: "daily" as const, priority: 0.8 })),
    ...["/kontakt", "/vilkar", "/personvern"].map((p) => ({ url: `${base}${p}`, priority: 0.3 })),
    ...slugs.map((slug) => ({ url: `${base}/produkt/${slug}`, changeFrequency: "weekly" as const, priority: 0.6 })),
  ];
}
