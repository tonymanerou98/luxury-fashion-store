import type { Product } from "@/lib/catalog";
import { ProductCard } from "./product-card";
import { Stagger, StaggerItem } from "@/components/ui/reveal";

export function ProductGrid({ products }: { products: Product[] }) {
  return (
    <Stagger className="grid grid-cols-2 gap-x-4 gap-y-12 sm:gap-x-6 md:grid-cols-3 xl:grid-cols-4">
      {products.map((product, i) => (
        <StaggerItem key={product.id}>
          <ProductCard product={product} priority={i < 4} />
        </StaggerItem>
      ))}
    </Stagger>
  );
}
