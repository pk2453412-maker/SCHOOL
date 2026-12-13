import "server-only";
import { getPrismaClient } from "./client";

export async function checkDatabaseHealth(): Promise<void> {
  await getPrismaClient().$transaction(
    async (transaction) => {
      await transaction.$executeRaw`SET LOCAL statement_timeout = '1000ms'`;
      await transaction.$queryRaw`SELECT 1`;
    },
    { maxWait: 1_000, timeout: 1_500 },
  );
}
