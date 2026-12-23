import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { config } from "dotenv";
import pg from "pg";

if (process.env.QA_ENVIRONMENT !== "isolated-test") {
  config({ path: fileURLToPath(new URL("../../../.env", import.meta.url)), quiet: true });
}
const connectionString = process.env.DATABASE_MIGRATION_URL;
if (!connectionString) throw new Error("DATABASE_MIGRATION_URL is required.");
const schema = new URL(connectionString).searchParams.get("schema") ?? "public";
if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(schema)) throw new Error("Unsupported migration schema name.");
const db = new pg.Client({ connectionString, connectionTimeoutMillis: 5000 });
try {
  await db.connect();
  const [{ history }] = (await db.query("SELECT to_regclass($1) AS history", [schema + '."_prisma_migrations"'])).rows;
  if (history) {
    const result = await db.query(
      `SELECT migration_name, checksum FROM "${schema}"."_prisma_migrations" WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL`,
    );
    for (const row of result.rows) {
      const name = row.migration_name;
      if (!/^\d{14}_[a-zA-Z0-9_-]+$/.test(name)) throw new Error("Invalid migration name in database history.");
      const sql = await readFile(new URL("../prisma/migrations/" + name + "/migration.sql", import.meta.url), "utf8")
        .catch(() => { throw new Error("Applied migration is missing from this checkout: " + name); });
      const lf = sql.replaceAll("\r\n", "\n");
      const checksum = [lf, lf.replaceAll("\n", "\r\n")].map(text => createHash("sha256").update(text).digest("hex"));
      if (!checksum.includes(row.checksum)) {
        throw new Error("Applied migration differs from this checkout: " + name + ". Review the live schema and migration history before deploying.");
      }
    }
  }
} finally {
  await db.end();
}
