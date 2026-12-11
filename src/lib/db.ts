import type { PrismaClient } from "@prisma/client";
import { io } from "next/cache";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { createPrismaClient } from "./prisma-client";

/**
 * The Rust-free Prisma client (PostgreSQL/Neon) reads the clock synchronously
 * on every query, which Cache Components forbids during prerendering. `io()`
 * suspends only while prerendering; inside "use cache" scopes and at request
 * time it resolves immediately, so behaviour matches the previous engine.
 */
function createClient(): PrismaClient {
  const base = createPrismaClient();
  if (!(process.env.DATABASE_URL ?? "").startsWith("postgres")) return base;
  return base.$extends({
    query: {
      async $allOperations({ args, query }) {
        await io();
        return query(args);
      },
    },
  }) as unknown as PrismaClient;
}

/** Workers forbid sharing I/O objects (sockets) between requests: one client per request there. */
const onWorkers = typeof navigator !== "undefined" && navigator.userAgent === "Cloudflare-Workers";
const perRequest = new WeakMap<object, PrismaClient>();
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function client(): PrismaClient {
  if (onWorkers) {
    const { ctx } = getCloudflareContext();
    let c = perRequest.get(ctx);
    if (!c) perRequest.set(ctx, (c = createClient()));
    return c;
  }
  return (globalForPrisma.prisma ??= createClient());
}

export const db = new Proxy({} as PrismaClient, {
  get(_target, prop) {
    const c = client();
    const value = Reflect.get(c, prop, c);
    return typeof value === "function" ? value.bind(c) : value;
  },
});

/**
 * Case-insensitive `contains` filters. PostgreSQL needs `mode: "insensitive"`;
 * SQLite is already case-insensitive (and rejects the option).
 */
export const insensitive = (process.env.DATABASE_URL ?? "").startsWith("postgres")
  ? ({ mode: "insensitive" } as const)
  : ({} as const);
