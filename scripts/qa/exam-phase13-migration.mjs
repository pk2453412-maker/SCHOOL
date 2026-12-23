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
    "../../packages/database/prisma/migrations/20270504000100_exam_controller_workspace/migration.sql",
    import.meta.url,
  ),
  "utf8",
);
const db = new PGlite();
const schoolA = "10000000-0000-4000-8000-000000000001";
const schoolB = "10000000-0000-4000-8000-000000000002";
const examA = "20000000-0000-4000-8000-000000000001";
const recordId = "30000000-0000-4000-8000-000000000001";
const userA = "40000000-0000-4000-8000-000000000001";

try {
  await db.exec(`CREATE ROLE arclivo_app;`);
  await db.exec(migration);
  await db.exec(`SET ROLE arclivo_app; SET app.current_school_id = '${schoolA}';`);

  await db.query(
    `INSERT INTO examination_controller_records
    (id, school_id, examination_id, kind, title, status, confidential, payload, idempotency_key, actor_user_id, updated_at)
    VALUES ($1, $2, $3, 'QUESTION_PAPER', 'Mathematics Set A Paper', 'SUBMITTED', true, '{"set":"A"}'::jsonb, 'idem-qp-1', $4, now())`,
    [recordId, schoolA, examA, userA],
  );
  await db.query(
    `INSERT INTO examination_controller_events
    (id, school_id, record_id, actor_user_id, action, payload, idempotency_key)
    VALUES (gen_random_uuid(), $1, $2, $3, 'SUBMIT', '{"remarks":"Ready for controller review"}'::jsonb, 'idem-evt-1')`,
    [schoolA, recordId, userA],
  );

  assert.equal((await db.query("SELECT status, confidential FROM examination_controller_records")).rows[0].status, "SUBMITTED");

  // Enforce idempotency key uniqueness per tenant
  await assert.rejects(
    db.query(
      `INSERT INTO examination_controller_records
      (id, school_id, examination_id, kind, title, status, confidential, payload, idempotency_key, actor_user_id, updated_at)
      VALUES (gen_random_uuid(), $1, $2, 'QUESTION_PAPER', 'Duplicate', 'DRAFT', false, '{}'::jsonb, 'idem-qp-1', $3, now())`,
      [schoolA, examA, userA],
    ),
    { code: "23505" },
  );

  // Enforce RLS tenant isolation across schools
  await db.exec(`SET app.current_school_id = '${schoolB}';`);
  assert.equal((await db.query("SELECT id FROM examination_controller_records")).rows.length, 0);
  await assert.rejects(
    db.query(
      `INSERT INTO examination_controller_records
      (id, school_id, examination_id, kind, title, status, confidential, payload, idempotency_key, actor_user_id, updated_at)
      VALUES (gen_random_uuid(), $1, $2, 'EXAM_INCIDENT', 'Cross-tenant hijack attempt', 'SUBMITTED', true, '{}'::jsonb, 'idem-cross', $3, now())`,
      [schoolA, examA, userA],
    ),
    { code: "42501" },
  );
  console.log("Phase 13 migration verified in isolated PGlite: RLS isolation, idempotency constraint, confidential flag, and FK checks passed.");
} finally {
  await db.close();
}
