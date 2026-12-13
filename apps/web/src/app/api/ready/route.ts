import Redis from "ioredis";
import { NextResponse } from "next/server";
import { checkDatabaseHealth } from "@arclivo/database/health";
import { getServerEnv } from "@arclivo/config/server-env";

export const dynamic = "force-dynamic";

async function checkRedisHealth(url: string | undefined): Promise<void> {
  if (!url) {
    throw new Error("REDIS_URL is not configured");
  }

  const redis = new Redis(url, {
    lazyConnect: true,
    connectTimeout: 1500,
    maxRetriesPerRequest: 1,
    retryStrategy: () => null,
  });

  try {
    await redis.connect();
    await redis.ping();
  } finally {
    redis.disconnect();
  }
}

export async function GET() {
  let env: ReturnType<typeof getServerEnv>;

  try {
    env = getServerEnv();
  } catch {
    return NextResponse.json(
      { status: "not_ready", dependencies: { configuration: "unavailable" } },
      { status: 503 },
    );
  }

  const [database, redis, storage] = await Promise.allSettled([
    checkDatabaseHealth(),
    checkRedisHealth(env.REDIS_URL),
    (async () => {
      const [{ access, constants }, { getStorageRoot }] = await Promise.all([
        import("node:fs/promises"),
        import("@arclivo/storage"),
      ]);
      await access(getStorageRoot(env.STORAGE_ROOT), constants.R_OK | constants.W_OK);
    })(),
  ]);
  const dependencies = {
    database: database.status === "fulfilled" ? "ok" : "unavailable",
    redis: redis.status === "fulfilled" ? "ok" : "unavailable",
    storage: storage.status === "fulfilled" ? "ok" : "unavailable",
  };
  const ready =
    database.status === "fulfilled" &&
    redis.status === "fulfilled" &&
    storage.status === "fulfilled";

  return NextResponse.json(
    { status: ready ? "ok" : "not_ready", dependencies },
    { status: ready ? 200 : 503 },
  );
}
