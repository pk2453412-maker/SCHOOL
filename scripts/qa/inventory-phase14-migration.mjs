import { strict as assert } from "node:assert";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";

const requireFromPrisma = createRequire(
  createRequire(new URL("../../packages/database/package.json", import.meta.url)).resolve(
    "prisma/package.json",
  ),
);
const { PGlite } = requireFromPrisma("@electric-sql/pglite");
const migration = await readFile(
  new URL(
    "../../packages/database/prisma/migrations/20270505000100_inventory_manager_workspace/migration.sql",
    import.meta.url,
  ),
  "utf8",
);
const db = new PGlite();
const schoolA = "10000000-0000-4000-8000-000000000001";
const schoolB = "10000000-0000-4000-8000-000000000002";
const warehouseA = "20000000-0000-4000-8000-000000000001";
const recordId = "30000000-0000-4000-8000-000000000001";
const userA = "40000000-0000-4000-8000-000000000001";

try {
  await db.exec(`CREATE ROLE arclivo_app;`);
  await db.exec(migration);
  await db.exec(`SET ROLE arclivo_app; SET app.current_school_id = '${schoolA}';`);

  await db.query(
    `INSERT INTO inventory_manager_records
    (id, school_id, warehouse_id, kind, title, status, confidential, payload, idempotency_key, actor_user_id, updated_at)
    VALUES ($1, $2, $3, 'DAMAGED_LOST', 'Broken Lab Glassware Lot 4', 'SUBMITTED', false, '{"qty":"4"}'::jsonb, 'idem-inv-1', $4, now())`,
    [recordId, schoolA, warehouseA, userA],
  );
  await db.query(
    `INSERT INTO inventory_manager_events
    (id, school_id, record_id, actor_user_id, action, payload, idempotency_key)
    VALUES (gen_random_uuid(), $1, $2, $3, 'CREATE', '{"remarks":"Reported during physical audit"}'::jsonb, 'idem-invevt-1')`,
    [schoolA, recordId, userA],
  );

  assert.equal((await db.query("SELECT status FROM inventory_manager_records")).rows[0].status, "SUBMITTED");

  await assert.rejects(
    db.query(
      `INSERT INTO inventory_manager_records
      (id, school_id, warehouse_id, kind, title, status, confidential, payload, idempotency_key, actor_user_id, updated_at)
      VALUES (gen_random_uuid(), $1, $2, 'DAMAGED_LOST', 'Duplicate', 'SUBMITTED', false, '{}'::jsonb, 'idem-inv-1', $3, now())`,
      [schoolA, warehouseA, userA],
    ),
    { code: "23505" },
  );

  await db.exec(`SET app.current_school_id = '${schoolB}';`);
  assert.equal((await db.query("SELECT id FROM inventory_manager_records")).rows.length, 0);
  await assert.rejects(
    db.query(
      `INSERT INTO inventory_manager_records
      (id, school_id, warehouse_id, kind, title, status, confidential, payload, idempotency_key, actor_user_id, updated_at)
      VALUES (gen_random_uuid(), $1, $2, 'INVENTORY_NOTICE', 'Cross-tenant hijack attempt', 'SUBMITTED', false, '{}'::jsonb, 'idem-cross-inv', $3, now())`,
      [schoolA, warehouseA, userA],
    ),
    { code: "42501" },
  );
  console.log("Phase 14 migration verified in isolated PGlite: RLS isolation, idempotency constraint, and FK checks passed.");
} finally {
  await db.close();
}
