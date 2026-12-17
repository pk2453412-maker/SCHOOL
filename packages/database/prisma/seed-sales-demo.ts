import fs from "node:fs";
import path from "node:path";
import dotenv from "dotenv";
import { hash } from "@node-rs/argon2";
import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";
import { PrismaClient } from "../generated/client/client";
import {
  assertSafeSalesDemoSeedEnvironment,
  generateDemoPassword,
  runSalesDemoSeed,
  SALES_DEMO_ACCOUNTS,
} from "./seed-sales-demo-lib";

const ARGON2_OPTIONS = {
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
  hashLength: 32,
} as const;

function parseSimpleEnvFile(content: string): Map<string, string> {
  const entries = new Map<string, string>();
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIdx = line.indexOf("=");
    if (eqIdx <= 0) continue;
    const key = line.slice(0, eqIdx).trim();
    const val = line.slice(eqIdx + 1).trim().replace(/^"(.*)"$/, "$1");
    entries.set(key, val);
  }
  return entries;
}

function ensureLocalDemoCredentials(): {
  passwords: Record<"A" | "B", string>;
  credentialsFilePath: string;
} {
  const repoRoot = path.resolve(process.cwd(), "../..");
  const credsPath = path.join(repoRoot, ".env.local-demo-accounts");
  const existingContent = fs.existsSync(credsPath) ? fs.readFileSync(credsPath, "utf8") : "";
  const parsed = parseSimpleEnvFile(existingContent);

  const additions: string[] = [];
  const passwords: Record<"A" | "B", string> = { A: "", B: "" };

  for (const account of SALES_DEMO_ACCOUNTS) {
    const existingEmail = parsed.get(account.envEmailKey);
    const existingPass = parsed.get(account.envPasswordKey);
    if (!existingEmail) {
      additions.push(`${account.envEmailKey}=${account.email}`);
    }
    if (existingPass && existingPass.length >= 12) {
      passwords[account.key] = existingPass;
    } else {
      const generated = generateDemoPassword();
      passwords[account.key] = generated;
      additions.push(`${account.envPasswordKey}=${generated}`);
    }
  }

  if (additions.length > 0) {
    const prefix = existingContent && !existingContent.endsWith("\n") ? "\n" : "";
    const block = [
      prefix + "# Local Development Sales Executive Accounts (ignored by git)",
      ...additions,
      "",
    ].join("\n");
    fs.writeFileSync(credsPath, existingContent + block, "utf8");
  }

  return { passwords, credentialsFilePath: credsPath };
}

async function main() {
  const rootEnvPath = path.resolve(process.cwd(), "../../.env");
  if (fs.existsSync(rootEnvPath)) {
    dotenv.config({ path: rootEnvPath, override: false });
  } else {
    dotenv.config({ override: false });
  }

  assertSafeSalesDemoSeedEnvironment({
    nodeEnv: process.env.NODE_ENV,
    allowDevelopmentSeed: process.env.ALLOW_DEVELOPMENT_SEED,
    databaseUrl: process.env.DATABASE_URL,
    authResolverUrl: process.env.AUTH_RESOLVER_DATABASE_URL,
    platformAdminUrl: process.env.PLATFORM_ADMIN_DATABASE_URL,
  });

  const pgUser = process.env.POSTGRES_USER ?? "postgres";
  const pgPassword = process.env.POSTGRES_PASSWORD;
  if (!pgPassword) {
    throw new Error("POSTGRES_PASSWORD is required to bootstrap local platform_memberships fixtures.");
  }

  const bootstrapUrl = new URL(process.env.DATABASE_URL!);
  bootstrapUrl.username = pgUser;
  bootstrapUrl.password = pgPassword;

  const authPool = new pg.Pool({ connectionString: process.env.AUTH_RESOLVER_DATABASE_URL });
  const adminPool = new pg.Pool({ connectionString: process.env.PLATFORM_ADMIN_DATABASE_URL });
  const appPool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
  const bootstrapPool = new pg.Pool({ connectionString: bootstrapUrl.toString() });

  const authPrisma = new PrismaClient({ adapter: new PrismaPg(authPool) });
  const adminPrisma = new PrismaClient({ adapter: new PrismaPg(adminPool) });
  const appPrisma = new PrismaClient({ adapter: new PrismaPg(appPool) });

  try {
    const { passwords, credentialsFilePath } = ensureLocalDemoCredentials();

    const summary = await runSalesDemoSeed({
      authPrisma,
      adminPrisma,
      appPrisma,
      bootstrapPgQuery: async (sql, values) => {
        await bootstrapPool.query(sql, values);
      },
      hashPassword: (password) => hash(password, ARGON2_OPTIONS),
      accountPasswords: passwords,
    });

    console.info("Sales executive demo fixtures ready:", summary);
    console.info("Local demo credentials saved in:", credentialsFilePath);
  } finally {
    await Promise.all([
      authPrisma.$disconnect(),
      adminPrisma.$disconnect(),
      appPrisma.$disconnect(),
      authPool.end(),
      adminPool.end(),
      appPool.end(),
      bootstrapPool.end(),
    ]);
  }
}

main().catch((err) => {
  console.error("Failed to seed sales demo fixtures:", err instanceof Error ? err.message : err);
  process.exit(1);
});
