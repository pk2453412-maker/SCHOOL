import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { getServerEnv } from "@arclivo/config/server-env";
import { PrismaClient } from "../generated/client/client";

const globalForPrisma = globalThis as typeof globalThis & {
  arclivoPrisma?: PrismaClient;
};

function createPrismaClient() {
  const { DATABASE_URL } = getServerEnv();
  if (!DATABASE_URL) {
    throw new Error("DATABASE_URL is not configured");
  }

  const pool = new Pool({
    connectionString: DATABASE_URL,
    max: 10,
    connectionTimeoutMillis: 10_000,
    idleTimeoutMillis: 30_000,
    options: "-c timezone=UTC",
  });
  pool.on("error", () => {
    console.error("PostgreSQL connection pool reported an error.");
  });
  const adapter = new PrismaPg(pool);
  return new PrismaClient({ adapter });
}

export function getPrismaClient(): PrismaClient {
  if (!globalForPrisma.arclivoPrisma) {
    globalForPrisma.arclivoPrisma = createPrismaClient();
  }
  return globalForPrisma.arclivoPrisma;
}

export { $Enums, PrismaClient } from "../generated/client/client";
export type { Prisma } from "../generated/client/client";
