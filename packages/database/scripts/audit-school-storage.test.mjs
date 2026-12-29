import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { cp, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import pg from "pg";
import { auditSchool, compareSchool } from "./audit-school-storage.mjs";

const a = randomUUID(),
  b = randomUUID();
const key = "private/schools/" + a + "/documents/item";
const asset = {
  key,
  status: "ACTIVE",
  bytes: "5",
  checksum: createHash("sha256").update("hello").digest("hex"),
};

async function setup(t) {
  const root = await mkdtemp(join(tmpdir(), "school-audit-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(join(root, "private", "schools", a, "documents"), { recursive: true });
  await writeFile(join(root, key), "hello");
  return root;
}

test("isolates each school, tracks physical leftovers and checks content on restore", async (t) => {
  const root = await setup(t);
  const restored = await setup(t);
  await cp(root, restored, { recursive: true });
  const report = await compareSchool(restored, a, [asset], true);
  assert.equal(report.diskBytes, "5");
  assert.equal(report.wrongChecksum, 0);
  assert.equal((await compareSchool(root, b, [asset], true)).invalidKeys, 1);
  assert.equal((await compareSchool(root, b, [])).files, 0);
  await writeFile(join(restored, key), "other");
  assert.equal((await compareSchool(restored, a, [asset], true)).wrongChecksum, 1);
  await writeFile(join(restored, key), "truncated");
  assert.equal((await compareSchool(restored, a, [asset])).wrongSize, 1);
  assert.equal((await compareSchool(restored, a, [])).untrackedBytes, "9");
  assert.equal(
    (await compareSchool(restored, a, [{ ...asset, status: "DELETED" }])).retainedBytes,
    "9",
  );
  await rm(join(restored, key));
  assert.equal((await compareSchool(restored, a, [asset])).missing, 1);
  assert.equal((await compareSchool(root, a, [asset], true)).wrongChecksum, 0);
  assert.equal(
    (await compareSchool(root, a, [{ ...asset, key: key + "/../secret" }])).invalidKeys,
    1,
  );
});

test("refuses a redirected school subtree", async (t) => {
  const root = await setup(t);
  await symlink(
    join(root, "private", "schools", a),
    join(root, "private", "schools", b),
    "junction",
  );
  await assert.rejects(compareSchool(root, b, []), /Unsafe storage/);
});

const url = process.env.SCHOOL_STORAGE_QA_URL;
test(
  "tests the reporting migration and two restricted tenant sessions in disposable PostgreSQL",
  { skip: !url },
  async (t) => {
    const target = new URL(url);
    assert.ok(["127.0.0.1", "localhost"].includes(target.hostname));
    assert.equal(target.pathname, "/school_storage_qa");
    const client = new pg.Client({ connectionString: url });
    await client.connect();
    const prefix = "audit_" + randomUUID().replaceAll("-", "");
    const runtime = prefix + "_runtime",
      migrator = prefix + "_reader";
    const migration = await readFile(
      new URL(
        "../prisma/migrations/20270520000000_school_storage_monitor/migration.sql",
        import.meta.url,
      ),
      "utf8",
    );
    try {
      await client.query("BEGIN");
      // Keep roles, tables and the context stub inside a rollback-only fixture.
      await client.query(`
      CREATE ROLE ${runtime} NOLOGIN;
      CREATE ROLE ${migrator} NOLOGIN;
      CREATE SCHEMA ${prefix};
      SET LOCAL search_path=${prefix};
      GRANT USAGE ON SCHEMA ${prefix} TO ${runtime},${migrator};
      CREATE FUNCTION company_admin_database_context() RETURNS boolean LANGUAGE sql AS $$ SELECT coalesce(current_setting('qa.admin',true),'')='yes' $$;
      CREATE TABLE file_assets(school_id uuid,category text,size_bytes bigint,lifecycle_status text,storage_key text,checksum_sha256 text);
      CREATE TABLE school_access_plans(school_id uuid,selection jsonb);
      CREATE TABLE usage_counters(school_id uuid,resource_key text,used_value text,reserved_value text);
      CREATE TABLE usage_reservations(school_id uuid,resource_key text,amount text,status text,expires_at timestamptz);
      INSERT INTO file_assets VALUES ('${a}','DOC',5,'ACTIVE','${key}','${asset.checksum}'),('${b}','DOC',9,'UPLOADING','second',null),('${a}','DOC',99,'DELETED','old',null);
      INSERT INTO school_access_plans VALUES ('${a}','{"storage":{"baseGiB":3}}');
      INSERT INTO usage_counters VALUES ('${a}','storageBytes','8','1');
      INSERT INTO usage_reservations VALUES ('${a}','storageBytes','1','RESERVED',now()+interval '1 hour'),('${a}','storageBytes','8','RESERVED',now()-interval '1 hour');
      GRANT SELECT ON ALL TABLES IN SCHEMA ${prefix} TO ${runtime};
    `);
      for (const table of [
        "file_assets",
        "school_access_plans",
        "usage_counters",
        "usage_reservations",
      ]) {
        await client.query(`ALTER TABLE ${table} ENABLE ROW LEVEL SECURITY;
        CREATE POLICY tenant ON ${table} FOR SELECT TO ${runtime} USING(school_id=nullif(current_setting('app.current_school_id',true),'')::uuid)`);
      }
      await client.query(
        migration
          .replaceAll("public.", prefix + ".")
          .replaceAll("arclivo_migrator", migrator)
          .replaceAll("arclivo_app", runtime),
      );
      await client.query("SET LOCAL ROLE " + runtime);
      for (const id of [a, b]) {
        await client.query("SELECT set_config('app.current_school_id',$1,true)", [id]);
        const result = await client.query("SELECT DISTINCT school_id FROM file_assets");
        assert.deepEqual(result.rows, [{ school_id: id }]);
        await client.query("SAVEPOINT denied");
        await assert.rejects(client.query("SELECT * FROM company_storage_metrics()"), {
          code: "42501",
        });
        await client.query("ROLLBACK TO denied");
      }
      await client.query("SET LOCAL qa.admin='yes'");
      const metrics = await client.query("SELECT * FROM company_storage_metrics()");
      assert.equal(metrics.rowCount, 2);
      const school = metrics.rows.find((item) => item.school_id === a);
      assert.deepEqual(school.categories, [{ category: "DOC", bytes: "5", count: 1 }]);
      assert.equal(school.terms.baseGiB, 3);
      assert.equal(school.reserved, "1");
      assert.equal(school.counter_used, "8");
      assert.equal(metrics.rows.find((item) => item.school_id === b).categories[0].bytes, "9");
      assert.equal(JSON.stringify(metrics.rows).includes(asset.key), false);
    } finally {
      await client.query("ROLLBACK");
      await client.end();
    }
  },
);

test(
  "reconciles restored PostgreSQL metadata with a separate copy of the school files",
  { skip: !url },
  async (t) => {
    const target = new URL(url);
    assert.ok(["127.0.0.1", "localhost"].includes(target.hostname));
    assert.equal(target.pathname, "/school_storage_qa");
    const root = await setup(t);
    const copy = await mkdtemp(join(tmpdir(), "school-restore-"));
    t.after(() => rm(copy, { recursive: true, force: true }));
    await cp(root, copy, { recursive: true });
    const db = new pg.Client({ connectionString: url });
    await db.connect();
    try {
      await db.query(`
      CREATE TEMP TABLE schools(id uuid);
      CREATE TEMP TABLE file_assets(school_id uuid,storage_key text,lifecycle_status text,size_bytes bigint,checksum_sha256 text);
      CREATE TEMP TABLE usage_counters(school_id uuid,resource_key text,used_value text,reserved_value text);
      CREATE TEMP TABLE usage_reservations(school_id uuid,resource_key text,amount text,status text,expires_at timestamptz);
      INSERT INTO schools VALUES ('${a}');
      INSERT INTO usage_counters VALUES ('${a}','storageBytes','5','0');`);
      await db.query("INSERT INTO file_assets VALUES ($1,$2,$3,$4,$5)", [
        a,
        asset.key,
        asset.status,
        asset.bytes,
        asset.checksum,
      ]);
      const backup = JSON.stringify((await db.query("SELECT * FROM file_assets")).rows);
      await db.query("TRUNCATE pg_temp.file_assets");
      assert.equal((await auditSchool(db, copy, a, true)).untracked, 1);
      await db.query(
        "INSERT INTO file_assets SELECT * FROM json_populate_recordset(NULL::file_assets,$1)",
        [backup],
      );
      assert.equal((await auditSchool(db, copy, a, true)).review, false);
      await db.query("UPDATE usage_counters SET used_value='99'");
      assert.equal((await auditSchool(db, copy, a, true)).counterMismatch, true);
      assert.equal(
        (await db.query("SELECT used_value FROM usage_counters")).rows[0].used_value,
        "99",
      );
    } finally {
      await db.end();
    }
  },
);
