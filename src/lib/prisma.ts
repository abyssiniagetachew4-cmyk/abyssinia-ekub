import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createClient() {
  const configured = process.env.DATABASE_URL;
  if (!configured) return new PrismaClient();
  const url = new URL(configured);
  if (url.hostname.endsWith(".neon.tech")) {
    // Keep warm connections across the dashboard's one-minute refresh interval.
    const defaults = { connection_limit: "3", max_idle_connection_lifetime: "90", connect_timeout: "20", pool_timeout: "30" };
    for (const [key, value] of Object.entries(defaults)) {
      if (!url.searchParams.has(key)) url.searchParams.set(key, value);
    }
  }
  return new PrismaClient({ datasourceUrl: url.href });
}

export const prisma = globalForPrisma.prisma ?? createClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;