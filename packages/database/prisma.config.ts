import { config as loadEnv } from "dotenv";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, env } from "prisma/config";

if (process.env.QA_ENVIRONMENT !== "isolated-test") {
  loadEnv({ path: resolve(dirname(fileURLToPath(import.meta.url)), "../../.env") });
}

const shadowDatabaseUrl = process.env.DATABASE_SHADOW_URL;

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    url: env("DATABASE_MIGRATION_URL"),
    ...(shadowDatabaseUrl ? { shadowDatabaseUrl } : {}),
  },
});
