import { createRequire } from "node:module";
import { appendFile, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { parseEnv } from "node:util";

const root = process.cwd();
const output = process.argv[2];
if (!output) throw new Error("A metrics output path is required.");
const env = parseEnv(await readFile(resolve(root, ".env.test.local"), "utf8"));
const url = new URL(env.QA_DATABASE_URL ?? "");
if (
  url.hostname !== "127.0.0.1" ||
  url.pathname !== "/arclivo_qa" ||
  decodeURIComponent(url.username) !== "arclivo_app_runtime"
) {
  throw new Error("Database monitor refused a non-QA database target.");
}
const databaseRequire = createRequire(resolve(root, "packages/database/package.json"));
const { Pool } = databaseRequire("pg");
const pool = new Pool({
  connectionString: url.href,
  max: 1,
  connectionTimeoutMillis: 3000,
  options: "-c default_transaction_read_only=on -c statement_timeout=2000",
});

try {
  while (true) {
    const timestamp = new Date().toISOString();
    const stats = await pool.query(`
      SELECT numbackends, xact_commit, xact_rollback, blks_read, blks_hit,
             tup_returned, tup_fetched, temp_files, temp_bytes, deadlocks
      FROM pg_stat_database WHERE datname = current_database()
    `);
    const activity = await pool.query(`
      SELECT count(*) FILTER (WHERE state = 'active')::int AS active_queries,
             count(*) FILTER (WHERE state = 'active' AND wait_event_type IS NOT NULL)::int AS active_waiting_queries,
             coalesce(max(extract(epoch FROM now() - query_start) * 1000)
               FILTER (WHERE state = 'active'), 0)::bigint AS longest_active_query_ms
      FROM pg_stat_activity
      WHERE datname = current_database() AND pid <> pg_backend_pid()
    `);
    await appendFile(
      output,
      `${JSON.stringify({ timestampUtc: timestamp, ...stats.rows[0], ...activity.rows[0] })}\n`,
      "utf8",
    );
    await new Promise((resolvePromise) => setTimeout(resolvePromise, 2000));
  }
} catch (error) {
  if (error?.code !== "57P01" && error?.code !== "ECONNRESET") {
    await appendFile(
      output,
      `${JSON.stringify({ timestampUtc: new Date().toISOString(), monitorError: error?.code ?? "sampling_error" })}\n`,
      "utf8",
    ).catch(() => {});
  }
} finally {
  await pool.end().catch(() => {});
}
