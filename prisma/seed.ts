import { COLORS, SEED_PRODUCTS } from "./catalog-data";
import { createPrismaClient } from "../src/lib/prisma-client";

const db = createPrismaClient();

async function main() {
  for (const p of SEED_PRODUCTS) {
    const data = {
      name: p.name,
      description: p.description,
      price: p.price,
      compareAtPrice: p.compareAtPrice ?? null,
      category: p.category,
      gender: p.gender,
      sizes: JSON.stringify(p.sizes),
      colors: JSON.stringify(p.colors.map((key) => COLORS[key])),
      images: JSON.stringify([
        ...p.colors.map((key) => `/images/products/${p.slug}-${key}.svg`),
        `/images/products/${p.slug}-detalj.svg`,
      ]),
      stock: p.stock,
      featured: p.featured ?? false,
    };
    await db.product.upsert({ where: { slug: p.slug }, update: data, create: { slug: p.slug, ...data } });
  }
  console.log(`Seedet ${SEED_PRODUCTS.length} produkter.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
