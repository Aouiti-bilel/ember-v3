import "server-only";

import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "@/generated/prisma/client";

const prismaGlobal = globalThis as unknown as { prisma?: PrismaClient };

function createPrismaClient() {
  const configuredUrl = process.env.DATABASE_URL;
  if (process.env.NODE_ENV === "production" && !configuredUrl) {
    throw new Error("DATABASE_URL must be configured in production.");
  }
  const url = configuredUrl ?? "file:./prisma/ember-v3.db";
  return new PrismaClient({ adapter: new PrismaBetterSqlite3({ url }) });
}

export const prisma = prismaGlobal.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") prismaGlobal.prisma = prisma;
