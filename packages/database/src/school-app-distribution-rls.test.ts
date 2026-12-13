import { randomUUID } from "node:crypto";
import { Client } from "pg";
import { expect, it } from "vitest";
import type { Prisma } from "../generated/client/client";
import { activateApprovedSchoolAppRelease } from "./mobile-app-publication";

const fixtureUrl = process.env.DISTRIBUTION_TEST_FIXTURE_DATABASE_URL;
const runtimeUrl = process.env.DISTRIBUTION_TEST_RUNTIME_DATABASE_URL;

it.skipIf(!fixtureUrl || !runtimeUrl)("isolates three schools' published release pointers under the restricted login", async () => {
  const aUrl = new URL(fixtureUrl!);
  const rUrl = new URL(runtimeUrl!);
  if (aUrl.hostname !== "127.0.0.1" || aUrl.host !== rUrl.host || aUrl.pathname !== rUrl.pathname ||
      !/^\/arclivo_(?:phase2|blocker)_[a-z0-9_]+$/.test(rUrl.pathname)) throw new Error("Use a dedicated loopback white-label test database.");
  const fixture = new Client(fixtureUrl);
  const runtime = new Client(runtimeUrl);
  const schools = ["Sunrise", "Oxford", "Hillside"].map((name, i) => ({
    name, id: randomUUID(), app: randomUUID(), release: randomUUID(), next: randomUUID(),
    slug: "phase2-" + name.toLowerCase() + "-" + randomUUID().slice(0, 8),
    color: ["#112266", "#336633", "#661122"][i],
  }));
  const [a, b, c] = schools as [typeof schools[number], typeof schools[number], typeof schools[number]];
  const user = randomUUID();
  const membership = randomUUID();
  type SqlTag = (chunks: TemplateStringsArray, ...values: unknown[]) => Promise<unknown>;
  const bind = (chunks: TemplateStringsArray) => chunks.reduce((sql, part, index) => sql + (index ? `$${index}` : "") + part, "");
  const queryRaw: SqlTag = (chunks, ...values) => runtime.query(bind(chunks), values).then(result => result.rows);
  const executeRaw: SqlTag = (chunks, ...values) => runtime.query(bind(chunks), values).then(result => result.rowCount);
  const publishTx = { $queryRaw: queryRaw, $executeRaw: executeRaw } as unknown as Prisma.TransactionClient;
  async function release(school: typeof a, id: string, version: number) {
    await fixture.query(
      "INSERT INTO school_application_releases (id,release_identifier,school_id,application_id,platform,status,version_name,pwa_asset_version,immutable_snapshot,verification_passed,approved_by_user_id,approved_at,published_at,created_by_user_id,updated_at) VALUES ($1::uuid,$1::uuid::text,$2,$3,'IPHONE_PWA','PUBLISHED',$4,$5,$6,TRUE,$7,now(),now(),$7,now())",
      [id, school.id, school.app, version + ".0.0", version, JSON.stringify({ color: school.color }), user],
    );
  }
  async function scoped(schoolId: string, sql: string, args: unknown[] = []) {
    await runtime.query("BEGIN");
    try {
      await runtime.query("SELECT set_config('app.current_school_id', $1, true)", [schoolId]);
      return await runtime.query(sql, args);
    } finally {
      await runtime.query("ROLLBACK");
    }
  }
  await fixture.connect();
  await runtime.connect();
  try {
    const { rows } = await runtime.query("SELECT rolsuper, rolbypassrls, pg_has_role('arclivo_app','member') AS app, pg_has_role('arclivo_migrator','member') AS migrator FROM pg_roles WHERE rolname=current_user");
    expect(rows[0]).toEqual({ rolsuper: false, rolbypassrls: false, app: true, migrator: false });
    await fixture.query("BEGIN");
    for (const s of schools) {
      await fixture.query("INSERT INTO schools (id,school_code,slug,name,status,updated_at) VALUES ($1,$2,$3,$4,'ACTIVE',now())", [s.id, s.slug.slice(0, 32), s.slug, s.name]);
      await fixture.query("INSERT INTO school_applications (id,school_id,application_name,short_name,slug,created_by_user_id,updated_at) VALUES ($1,$2,$3,$3,$4,$5,now())", [s.app,s.id,s.name,s.slug,user]);
      await fixture.query("INSERT INTO application_identifiers (id,school_id,application_id,android_package,pwa_stable_id) VALUES (gen_random_uuid(),$1,$2,$3,$4)", [s.id,s.app,"com.arclivolabs.school." + s.slug.replaceAll("-", ""),"/app/" + s.slug + "/"]);
      await fixture.query("INSERT INTO domains (id,school_id,hostname,normalized_hostname,type,verification_status,certificate_status,lifecycle_status,routing_status,updated_at) VALUES (gen_random_uuid(),$1,$2,$2,'CUSTOM','VERIFIED','ACTIVE','ACTIVE','ACTIVE',now())", [s.id,s.slug + ".example.test"]);
      await release(s, s.release, 1);
      await fixture.query("INSERT INTO application_distribution_configurations (id,school_id,application_id,active_iphone_release_id,updated_at) VALUES (gen_random_uuid(),$1,$2,$3,now())", [s.id,s.app,s.release]);
    }
    await fixture.query("COMMIT");
    const lookup = "SELECT active_iphone_release_id FROM application_distribution_configurations";
    for (const s of schools) {
      expect((await scoped(s.id, lookup)).rows).toEqual([{ active_iphone_release_id: s.release }]);
      expect((await scoped(s.id, "SELECT pwa_stable_id FROM application_identifiers")).rows).toEqual([{ pwa_stable_id: "/app/" + s.slug + "/" }]);
    }
    expect((await scoped(a.id, "SELECT id FROM school_application_releases WHERE school_id=$1", [b.id])).rowCount).toBe(0);
    expect((await scoped(a.id, "UPDATE school_application_releases SET status='WITHDRAWN' WHERE id=$1", [a.release])).rowCount).toBe(0);
    await expect(fixture.query("UPDATE application_distribution_configurations SET active_iphone_release_id=$1 WHERE school_id=$2", [b.release,a.id])).rejects.toMatchObject({ code: "23503" });
    await expect(fixture.query("UPDATE school_application_releases SET immutable_snapshot='{}' WHERE id=$1", [a.release])).rejects.toThrow("immutable");
    await expect(release(a, a.next, 2)).rejects.toMatchObject({ code: "23505" });
    await fixture.query(
      "INSERT INTO school_application_releases (id,release_identifier,school_id,application_id,platform,status,version_name,pwa_asset_version,immutable_snapshot,verification_passed,approved_at,approved_by_user_id,created_by_user_id,updated_at) VALUES ($1::uuid,$1::uuid::text,$2,$3,'IPHONE_PWA','APPROVED','2.0.0',2,$4,TRUE,now(),$5,$5,now())",
      [a.next,a.id,a.app,JSON.stringify({ pwaStartUrl: "https://" + a.slug + ".example.test/app/" + a.slug + "/launch" }),user],
    );
    await fixture.query("UPDATE school_application_releases SET status='SCHEDULED', scheduled_at=now()-interval '1 minute', scheduled_by_user_id=$2, scheduled_by_membership_id=$3, schedule_authorized_at=now()-interval '2 minutes', schedule_two_factor_at=now()-interval '2 minutes' WHERE id=$1", [a.next,user,membership]);
    await runtime.query("BEGIN");
    await runtime.query("SELECT set_config('app.current_platform_membership_id',$1,true)", [membership]);
    await expect(activateApprovedSchoolAppRelease(publishTx, { releaseId: a.next, expectedLockVersion: 1, actorUserId: user }, async () => false)).rejects.toMatchObject({ status: 409 });
    await expect(activateApprovedSchoolAppRelease(publishTx, { releaseId: a.next, expectedLockVersion: 0, actorUserId: user }, async () => false))
      .rejects.toMatchObject({ status: 409 });
    await expect(activateApprovedSchoolAppRelease(publishTx, { releaseId: a.next, expectedLockVersion: 0, actorUserId: user, scheduled: true }, async () => false))
      .resolves.toMatchObject({ status: "PUBLISHED", lockVersion: 1 });
    await runtime.query("COMMIT");
    for (const [s, expected] of [[a,a.next],[b,b.release],[c,c.release]] as const) {
      expect((await scoped(s.id, lookup)).rows).toEqual([{ active_iphone_release_id: expected }]);
    }
  } finally {
    await fixture.query("ROLLBACK");
    await runtime.query("ROLLBACK");
    for (const s of schools) {
      await fixture.query("DELETE FROM application_release_history WHERE school_id=$1", [s.id]);
      await fixture.query("DELETE FROM domains WHERE school_id=$1", [s.id]);
      await fixture.query("DELETE FROM application_distribution_configurations WHERE school_id=$1", [s.id]);
      await fixture.query("DELETE FROM school_application_releases WHERE school_id=$1", [s.id]);
      await fixture.query("DELETE FROM application_identifiers WHERE school_id=$1", [s.id]);
      await fixture.query("DELETE FROM school_applications WHERE school_id=$1", [s.id]);
      await fixture.query("DELETE FROM schools WHERE id=$1", [s.id]);
    }
    await Promise.all([runtime.end(), fixture.end()]);
  }
}, 15_000);
