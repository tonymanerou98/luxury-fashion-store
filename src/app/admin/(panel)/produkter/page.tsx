import Link from "next/link";
import { Plus } from "lucide-react";
import { db } from "@/lib/db";
import { categoryLabel, genderLabel, toProduct } from "@/lib/catalog";
import { ProductImage } from "@/components/ui/product-image";
import { ProductRowActions } from "@/components/admin/product-row-actions";
import { buttonClasses } from "@/components/ui/button";
import { formatNOK } from "@/lib/utils";

export default async function AdminProducts({ searchParams }: { searchParams: Promise<{ q?: string; lagret?: string }> }) {
  const { q, lagret } = await searchParams;
  const rows = await db.product.findMany({
    where: q ? { OR: [{ name: { contains: q } }, { slug: { contains: q } }] } : undefined,
    orderBy: { createdAt: "desc" },
  });
  const products = rows.map(toProduct);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow text-gold">Katalog</p>
          <h1 className="heading-serif mt-2 text-4xl">Produkter</h1>
        </div>
        <Link href="/admin/produkter/ny" className={buttonClasses("primary", "sm")}>
          <Plus className="size-4" /> Nytt produkt
        </Link>
      </div>
      {lagret && <p className="border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">Produktet er lagret.</p>}
      <form className="max-w-sm">
        <input name="q" defaultValue={q} placeholder="Søk etter produkt …" className="input-luxe" aria-label="Søk etter produkt" />
      </form>
      <div className="overflow-x-auto border border-line bg-paper">
        <table className="w-full min-w-[720px] text-sm">
          <thead className="border-b border-line text-left text-xs text-muted">
            <tr>
              <th className="p-4 font-normal">Produkt</th>
              <th className="p-4 font-normal">Kategori</th>
              <th className="p-4 font-normal">Pris</th>
              <th className="p-4 font-normal">Lager</th>
              <th className="p-4 font-normal">Status</th>
              <th className="p-4" />
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {products.map((p) => (
              <tr key={p.id}>
                <td className="p-4">
                  <div className="flex items-center gap-3">
                    <div className="relative aspect-[4/5] w-10 shrink-0 overflow-hidden bg-sand">
                      {p.images[0] && <ProductImage src={p.images[0]} alt="" fill sizes="40px" className="object-cover" />}
                    </div>
                    <div>
                      <Link href={`/admin/produkter/${p.id}`} className="font-medium hover:text-gold">{p.name}</Link>
                      <p className="text-xs text-muted">{genderLabel(p.gender)} · {p.colors.length} farger · {p.sizes.join(", ")}</p>
                    </div>
                  </div>
                </td>
                <td className="p-4">{categoryLabel(p.category)}</td>
                <td className="p-4">{formatNOK(p.price)}</td>
                <td className={`p-4 ${p.stock === 0 ? "text-danger" : p.stock <= 5 ? "text-gold" : ""}`}>{p.stock}</td>
                <td className="p-4 text-xs">
                  {p.active ? <span className="text-success">Publisert</span> : <span className="text-muted">Skjult</span>}
                  {p.featured && <span className="ml-2 text-gold">★ Fremhevet</span>}
                </td>
                <td className="p-4">
                  <ProductRowActions id={p.id} name={p.name} active={p.active} />
                </td>
              </tr>
            ))}
            {products.length === 0 && (
              <tr>
                <td colSpan={6} className="p-8 text-center text-muted">Ingen produkter funnet.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
