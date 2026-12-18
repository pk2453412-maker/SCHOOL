import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import pg from "pg";

const { Pool } = pg;
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const loopbackNames = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);
const isolatedName = /(^|[_-])(qa|test)([_-]|$)/i;

function fail(message) {
  throw new Error(message);
}

function getLocalRedisDb(value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    fail("REDIS_URL is invalid.");
  }
  if (!loopbackNames.has(url.hostname)) fail("Redis must use a loopback host for isolated QA.");
  const indexText = url.pathname.replace(/^\//, "");
  const index = indexText ? Number(indexText) : 0;
  if (!Number.isInteger(index) || index < 1 || index > 15)
    fail("Redis must use a dedicated logical database from 1 through 15.");
  return index;
}

async function main() {
  if (process.env.NODE_ENV === "production")
    fail("QA isolation verification is disabled in production.");
  if (process.env.ARCLIVO_QA_ENABLED !== "true")
    fail("Set ARCLIVO_QA_ENABLED=true only in the isolated QA process.");

  const databaseUrl = process.env.DATABASE_URL;
  const qaDatabaseUrl = process.env.ARCLIVO_QA_DATABASE_URL;
  if (!databaseUrl || !qaDatabaseUrl || databaseUrl !== qaDatabaseUrl) {
    fail("DATABASE_URL must exactly match the explicit ARCLIVO_QA_DATABASE_URL.");
  }
  let database = new URL(databaseUrl);
  const databaseName = decodeURIComponent(database.pathname.replace(/^\//, ""));
  const runtimeRoleExpected = decodeURIComponent(database.username);
  if (!loopbackNames.has(database.hostname) || !isolatedName.test(databaseName)) {
    fail("The database must be a local database explicitly named for QA or tests.");
  }
  if (
    !runtimeRoleExpected ||
    /^(postgres|root|admin|migration|backup)$/i.test(runtimeRoleExpected)
  ) {
    fail("Use a restricted application runtime role, not a privileged database account.");
  }

  const appUrl = new URL(process.env.QA_BASE_URL ?? "");
  if (
    !loopbackNames.has(appUrl.hostname) ||
    !["http:", "https:"].includes(appUrl.protocol) ||
    appUrl.username ||
    appUrl.password
  ) {
    fail("QA_BASE_URL must be a local HTTP(S) application origin without embedded credentials.");
  }
  const storageSetting = process.env.STORAGE_ROOT;
  if (!storageSetting) fail("STORAGE_ROOT must point to an isolated QA directory.");
  const storageRoot = path.resolve(repoRoot, storageSetting);
  const expectedStorageRoot = path.resolve(repoRoot, "storage/qa");
  if (storageRoot.toLowerCase() !== expectedStorageRoot.toLowerCase()) {
    fail("STORAGE_ROOT must be exactly the repository storage/qa directory.");
  }
  const actualStorageRoot = await fs.realpath(storageRoot).catch(() => null);
  const expectedRealRoot = await fs.realpath(expectedStorageRoot).catch(() => null);
  if (
    !actualStorageRoot ||
    !expectedRealRoot ||
    actualStorageRoot.toLowerCase() !== expectedRealRoot.toLowerCase()
  ) {
    fail(
      "The isolated storage/qa directory must exist and must not resolve through an external path.",
    );
  }
  const redisDbIndexExpected = getLocalRedisDb(process.env.REDIS_URL ?? "");

  const pool = new Pool({
    connectionString: databaseUrl,
    max: 1,
    connectionTimeoutMillis: 3_000,
    options: "-c default_transaction_read_only=on -c statement_timeout=3000",
  });
  let roleEvidence;
  try {
    const result = await pool.query({
      text: `
        SELECT current_database() AS database_name,
               current_user AS runtime_role,
               r.rolsuper AS role_is_superuser,
               r.rolbypassrls AS role_bypasses_rls,
               EXISTS (
                 SELECT 1
                 FROM pg_roles privileged
                 WHERE privileged.rolname = ANY($1::text[])
                   AND pg_has_role(current_user, privileged.oid, 'MEMBER')
               ) AS role_inherits_privileged_membership
        FROM pg_roles r
        WHERE r.rolname = current_user
      `,
      values: [
        [
          "postgres",
          "arclivo_migration",
          "arclivo_platform_admin_runtime",
          "arclivo_backup_runtime",
          "arclivo_backup",
        ],
      ],
    });
    roleEvidence = result.rows[0];
  } catch {
    fail("Could not verify the QA database runtime role using a read-only probe.");
  } finally {
    await pool.end();
  }

  if (
    !roleEvidence ||
    roleEvidence.database_name !== databaseName ||
    roleEvidence.runtime_role !== runtimeRoleExpected
  ) {
    fail("Connected database identity did not match the explicit QA configuration.");
  }
  if (
    roleEvidence.role_is_superuser ||
    roleEvidence.role_bypasses_rls ||
    roleEvidence.role_inherits_privileged_membership
  ) {
    fail("The configured database role is privileged or can bypass tenant row security.");
  }

  const webRequire = createRequire(path.join(repoRoot, "apps/web/package.json"));
  const Redis = webRequire("ioredis");
  const redis = new Redis(process.env.REDIS_URL, {
    lazyConnect: true,
    connectTimeout: 3_000,
    maxRetriesPerRequest: 1,
    enableOfflineQueue: false,
  });
  let redisDbIndexActual;
  try {
    await redis.connect();
    if ((await redis.ping()) !== "PONG") fail("Redis did not confirm the isolated QA connection.");
    const clientInfo = await redis.client("INFO");
    redisDbIndexActual = Number(/(?:^|\s)db=(\d+)/.exec(clientInfo)?.[1]);
  } catch {
    fail(
      "Could not verify the isolated Redis database using read-only PING and CLIENT INFO probes.",
    );
  } finally {
    redis.disconnect();
  }
  if (redisDbIndexActual !== redisDbIndexExpected)
    fail("Connected Redis database did not match the explicit QA configuration.");

  const manifest = {
    schemaVersion: 1,
    status: "PASS",
    verifiedAt: new Date().toISOString(),
    baseOrigin: appUrl.origin,
    databaseUrlSha256: createHash("sha256").update(databaseUrl).digest("hex"),
    databaseName,
    runtimeRole: roleEvidence.runtime_role,
    roleIsSuperuser: false,
    roleBypassesRls: false,
    roleInheritsPrivilegedMembership: false,
    storageRoot: actualStorageRoot,
    redisDbIndex: redisDbIndexActual,
  };
  const output = path.join(repoRoot, "artifacts/qa/environment-isolation.json");
  await fs.mkdir(path.dirname(output), { recursive: true });
  await fs.writeFile(output, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  process.stdout.write(
    `${JSON.stringify({ ...manifest, output: path.relative(repoRoot, output).replaceAll(path.sep, "/") }, null, 2)}\n`,
  );
}

main().catch((error) => {
  process.stderr.write(
    `${error instanceof Error ? error.message : "QA isolation verification failed."}\n`,
  );
  process.exitCode = 1;
});
