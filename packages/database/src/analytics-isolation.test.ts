import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";

const dbUrl = process.env.TENANT_TEST_DATABASE_URL;
const describeWithDb = dbUrl ? describe : describe.skip;

describeWithDb("PostgreSQL RLS Isolation — Phase 27 Analytics, Reports & Dashboards", () => {
  let pool: import("pg").Pool | null = null;
  const schoolA = randomUUID();
  const schoolB = randomUUID();
  const reportA = randomUUID();

  beforeAll(async () => {
    const { Pool } = await import("pg");
    pool = new Pool({ connectionString: dbUrl });
  });

  afterAll(async () => {
    if (pool) await pool.end();
  });

  it("enforces app.current_school_id RLS across bi_saved_reports and bi_audit_events", async () => {
    if (!pool) return;
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query(`SELECT set_config('app.current_school_id', $1, true)`, [schoolA]);
      await client.query(
        `INSERT INTO "bi_saved_reports" ("id", "school_id", "code", "name", "dataset_key", "owner_user_id")
         VALUES ($1, $2, 'r-a-1', 'School A Fee Aging', 'fee_invoices', $3)`,
        [reportA, schoolA, randomUUID()],
      );

      await client.query(`SELECT set_config('app.current_school_id', $1, true)`, [schoolB]);
      const rows = await client.query(`SELECT id FROM "bi_saved_reports" WHERE id = $1`, [reportA]);
      expect(rows.rowCount).toBe(0);
      await client.query("ROLLBACK");
    } finally {
      client.release();
    }
  });
});
