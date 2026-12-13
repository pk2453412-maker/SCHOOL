import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";

const dbUrl = process.env.TENANT_TEST_DATABASE_URL;
const describeWithDb = dbUrl ? describe : describe.skip;

describeWithDb("PostgreSQL RLS Isolation — Phase 27 Analytics, Reports & Dashboards", () => {
  let pool: import("pg").Pool | null = null;
  const schoolA = randomUUID();
  const schoolB = randomUUID();
  const reportA = randomUUID();
  const eventA = randomUUID();

  beforeAll(async () => {
    const { Pool } = await import("pg");
    pool = new Pool({ connectionString: dbUrl });
  });

  afterAll(async () => {
    if (pool) await pool.end();
  });

  it("enforces app.current_school_id RLS across bi_saved_reports and bi_audit_events", async () => {
    if (!pool) throw new Error("Analytics database fixture was not initialized");
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      for (const schoolId of [schoolB, schoolA]) {
        await client.query(`SELECT set_config('app.current_school_id', $1, true)`, [schoolId]);
        const code = `BI-${schoolId.slice(0, 12)}`;
        await client.query(
          `INSERT INTO "schools" ("id", "school_code", "slug", "name", "updated_at")
           VALUES ($1, $2, $3, 'Analytics fixture school', now())`,
          [schoolId, code, code.toLowerCase()],
        );
      }
      await client.query(
        `INSERT INTO "bi_saved_reports" ("id", "school_id", "code", "name", "dataset_key", "owner_user_id")
         VALUES ($1, $2, 'r-a-1', 'School A Fee Aging', 'fee_invoices', $3)`,
        [reportA, schoolA, randomUUID()],
      );
      await client.query(
        `INSERT INTO "bi_audit_events" ("id", "school_id", "action", "entity_type", "entity_id")
         VALUES ($1, $2, 'REPORT_CREATED', 'SAVED_REPORT', $3)`,
        [eventA, schoolA, reportA],
      );
      expect((await client.query(`SELECT id FROM "bi_saved_reports" WHERE id = $1`, [reportA])).rowCount).toBe(1);
      expect((await client.query(`SELECT id FROM "bi_audit_events" WHERE id = $1`, [eventA])).rowCount).toBe(1);

      await client.query(`SELECT set_config('app.current_school_id', $1, true)`, [schoolB]);
      const rows = await client.query(`SELECT id FROM "bi_saved_reports" WHERE id = $1`, [reportA]);
      expect(rows.rowCount).toBe(0);
      expect((await client.query(`SELECT id FROM "bi_audit_events" WHERE id = $1`, [eventA])).rowCount).toBe(0);
    } finally {
      try {
        await client.query("ROLLBACK");
      } finally {
        client.release();
      }
    }
  });
});
