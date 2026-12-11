import { PrismaClient } from "@prisma/client";
import { PrismaNeon } from "@prisma/adapter-neon";
import { neonConfig } from "@neondatabase/serverless";

/**
 * Local testing only: routes the Neon driver through a WebSocket→TCP proxy
 * (e.g. to a local PostgreSQL). Never set NEON_WS_PROXY in production.
 */
if (process.env.NEON_WS_PROXY) {
  const proxy = process.env.NEON_WS_PROXY;
  neonConfig.wsProxy = () => proxy;
  neonConfig.useSecureWebSocket = false;
  neonConfig.pipelineConnect = false;
  neonConfig.pipelineTLS = false;
}

/**
 * PostgreSQL (Neon) goes through the Neon serverless driver adapter, required by
 * the Rust-free client generated from prisma/schema.postgres.prisma; it works on
 * Node.js (Vercel, scripts) and on Cloudflare Workers. SQLite (local
 * development) keeps the default Prisma engine.
 */
export function createPrismaClient(): PrismaClient {
  const url = process.env.DATABASE_URL ?? "";
  if (url.startsWith("postgres")) {
    return new PrismaClient({ adapter: new PrismaNeon({ connectionString: url }) } as ConstructorParameters<
      typeof PrismaClient
    >[0]);
  }
  return new PrismaClient();
}
