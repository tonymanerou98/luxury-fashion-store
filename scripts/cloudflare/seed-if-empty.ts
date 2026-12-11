// Loads the demo products ONLY when the database has no product at all.
// Never touches a database that already contains products.
// Usage (CI): DATABASE_URL="<Neon direct URL>" npx tsx scripts/cloudflare/seed-if-empty.ts
import { execSync } from "node:child_process";
import { createPrismaClient } from "../../src/lib/prisma-client";

async function main() {
  const db = createPrismaClient();
  const count = await db.product.count();
  await db.$disconnect();
  if (count > 0) {
    console.log(`The database already contains ${count} product(s): demo products NOT loaded, nothing changed.`);
    return;
  }
  console.log("The database has no products: loading the demo products.");
  execSync("npx tsx prisma/seed.ts", { stdio: "inherit" });
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
