import { ProductForm } from "@/components/admin/product-form";

export default function NewProductPage() {
  return (
    <div className="max-w-4xl space-y-8">
      <div>
        <p className="eyebrow text-gold">Produkter</p>
        <h1 className="heading-serif mt-2 text-4xl">Nytt produkt</h1>
      </div>
      <ProductForm />
    </div>
  );
}
