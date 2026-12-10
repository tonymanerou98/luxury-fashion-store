// Generates prisma/schema.postgres.prisma (production) from prisma/schema.prisma (local SQLite).
// Run after every schema change: npm run db:sync-schema
import fs from "node:fs";

const source = fs.readFileSync("prisma/schema.prisma", "utf8");
if (!source.includes('provider = "sqlite"')) throw new Error("Expected the sqlite datasource in prisma/schema.prisma");
const header =
  "// GENERATED FILE – do not edit. Source: prisma/schema.prisma (npm run db:sync-schema).\n" +
  "// PostgreSQL schema used in production; migrations live in prisma/migrations.\n\n";
const output = header + source.replace('provider = "sqlite"', 'provider = "postgresql"');
fs.writeFileSync("prisma/schema.postgres.prisma", output);
console.log("prisma/schema.postgres.prisma oppdatert.");
