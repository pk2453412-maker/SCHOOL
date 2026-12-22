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
    "../../packages/database/prisma/migrations/20270503000100_hostel_warden_workspace/migration.sql",
    import.meta.url,
  ),
  "utf8",
);
const db = new PGlite();
const school = "10000000-0000-4000-8000-000000000001";
const otherSchool = "10000000-0000-4000-8000-000000000002";
const hostel = "20000000-0000-4000-8000-000000000001";
const allocation = "30000000-0000-4000-8000-000000000001";
const user = "40000000-0000-4000-8000-000000000001";
const observation = "50000000-0000-4000-8000-000000000001";

try {
  // Use the existing tables' composite keys without importing unrelated modules or school data.
  await db.exec(`
    CREATE ROLE arclivo_app;
    CREATE TABLE hostels (id uuid, school_id uuid, PRIMARY KEY (id, school_id));
    CREATE TABLE hostel_allocations (id uuid, school_id uuid, PRIMARY KEY (id, school_id));
    CREATE TABLE hostel_rooms (id uuid, school_id uuid, PRIMARY KEY (id, school_id));
    CREATE TABLE hostel_buildings (id uuid, school_id uuid, PRIMARY KEY (id, school_id));
    CREATE TABLE hostel_floors (id uuid, school_id uuid, PRIMARY KEY (id, school_id));
    INSERT INTO hostels VALUES ('${hostel}', '${school}'), ('${hostel}', '${otherSchool}');
    INSERT INTO hostel_allocations VALUES ('${allocation}', '${school}');
  `);
  await db.exec(migration);
  await db.exec(`SET ROLE arclivo_app; SET app.current_school_id = '${school}';`);
  await db.query(
    `INSERT INTO hostel_session_observations
    (id, school_id, hostel_id, allocation_id, attendance_date, session, status, actor_user_id, updated_at)
    VALUES ($1, $2, $3, $4, '2026-12-22', 'NIGHT', 'PRESENT', $5, now())`,
    [observation, school, hostel, allocation, user],
  );
  assert.equal(
    (await db.query("SELECT status FROM hostel_session_observations")).rows[0].status,
    "PRESENT",
  );
  await assert.rejects(
    db.query(
      `INSERT INTO hostel_session_observations
    (id, school_id, hostel_id, allocation_id, attendance_date, session, status, actor_user_id, updated_at)
    VALUES (gen_random_uuid(), $1, $2, $3, '2026-12-22', 'NIGHT', 'PRESENT', $4, now())`,
      [school, hostel, allocation, user],
    ),
    { code: "23505" },
  );
  await db.exec(`SET app.current_school_id = '${otherSchool}';`);
  assert.equal((await db.query("SELECT id FROM hostel_session_observations")).rows.length, 0);
  await assert.rejects(
    db.query(
      "INSERT INTO hostel_staff_assignments (id, school_id, hostel_id, user_id) VALUES (gen_random_uuid(), $1, $2, $3)",
      [school, hostel, user],
    ),
    { code: "42501" },
  );
  console.log(
    "Phase 12 migration applied in isolated Postgres. Persistence, duplicate session enforcement and tenant isolation passed.",
  );
} finally {
  await db.close();
}
