import "server-only";

import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

const prismaGlobal = globalThis as unknown as { prisma?: PrismaClient };

function createPrismaClient() {
  const directUrl = process.env.DATABASE_URL;
  const runtimeUrl = process.env.DATABASE_URL_POOLED ?? directUrl;
  if (!directUrl) throw new Error("DATABASE_URL must be configured with a PostgreSQL connection URL.");
  if (process.env.VERCEL && !process.env.DATABASE_URL_POOLED) {
    throw new Error("DATABASE_URL_POOLED must be configured for Vercel runtime connections.");
  }
  if (!runtimeUrl?.startsWith("postgres://") && !runtimeUrl?.startsWith("postgresql://")) {
    throw new Error("DATABASE_URL and DATABASE_URL_POOLED must be PostgreSQL connection URLs.");
  }

  return new PrismaClient({ adapter: new PrismaPg({ connectionString: runtimeUrl, max: 5 }) });
}

export const prisma = prismaGlobal.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") prismaGlobal.prisma = prisma;
