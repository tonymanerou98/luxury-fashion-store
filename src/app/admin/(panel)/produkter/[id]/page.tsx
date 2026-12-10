import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { toProduct } from "@/lib/catalog";
import { ProductForm } from "@/components/admin/product-form";

export default async function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const row = await db.product.findUnique({ where: { id } });
  if (!row) notFound();
  const product = toProduct(row);
  return (
    <div className="max-w-4xl space-y-8">
      <div>
        <p className="eyebrow text-gold">Produkter</p>
        <h1 className="heading-serif mt-2 text-4xl">{product.name}</h1>
      </div>
      <ProductForm product={product} />
    </div>
  );
}
