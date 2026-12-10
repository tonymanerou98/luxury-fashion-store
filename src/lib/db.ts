import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const db = globalForPrisma.prisma ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;

/**
 * Case-insensitive `contains` filters. PostgreSQL needs `mode: "insensitive"`;
 * SQLite is already case-insensitive (and rejects the option).
 */
export const insensitive = (process.env.DATABASE_URL ?? "").startsWith("postgres")
  ? ({ mode: "insensitive" } as const)
  : ({} as const);
