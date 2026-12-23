import { spawn } from "node:child_process";
import { parseEnv } from "node:util";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { readQaConfigFiles, verifyPostgresIsolation, workspaceRoot } from "./core.mjs";

const env = { ...process.env, ...(await readQaConfigFiles(workspaceRoot)) };
const schoolCode = env.QA_MOBILE_FIXTURE_SCHOOL_CODE ?? "SPS-DEMO-001";
if (!/^[A-Z0-9][A-Z0-9-]{1,31}$/.test(schoolCode)) throw new Error("Invalid fictional school code.");
if (schoolCode !== "SPS-DEMO-001" && !process.argv.includes("--personas-only")) {
  throw new Error("Create the QA school and its owner before loading its personas with --personas-only.");
}
const isolation = await verifyPostgresIsolation(env);
if (!isolation.safe) throw new Error(isolation.errors.join(" "));

const resolveDatabase = createRequire(resolve(workspaceRoot, "packages/database/package.json"));
const { Client } = resolveDatabase("pg");
const bootstrap = new URL(env.QA_DATABASE_URL);
if (
  bootstrap.hostname !== "127.0.0.1" ||
  bootstrap.pathname !== "/arclivo_qa" ||
  !env.QA_POSTGRES_BOOTSTRAP_PASSWORD
) {
  throw new Error("The mobile fixture loader requires the dedicated local QA Compose database.");
}
bootstrap.username = "arclivo_qa_bootstrap";
bootstrap.password = env.QA_POSTGRES_BOOTSTRAP_PASSWORD;

for (const url of [bootstrap.href, env.QA_MIGRATION_DATABASE_URL, env.QA_PLATFORM_DATABASE_URL, env.QA_AUTH_DATABASE_URL]) {
  const client = new Client({ connectionString: url, connectionTimeoutMillis: 5000 });
  try {
    await client.connect();
    const { rows: [row] } = await client.query(
      "SELECT marker, instance_id, current_database() AS database_name, host(inet_server_addr()) AS address " +
      "FROM qa_control.environment_marker WHERE marker_name = 'environment'",
    );
    if (row?.marker !== isolation.marker || row.instance_id !== env.QA_DATABASE_INSTANCE_ID ||
        row.database_name !== isolation.databaseName || row.address !== isolation.serverAddress) {
      throw new Error("A fixture database connection does not match the verified QA instance.");
    }
  } finally {
    await client.end();
  }
}

const seedEnv = {
  ...env,
  NODE_ENV: "development",
  ALLOW_DEVELOPMENT_SEED: "true",
  DATABASE_URL: env.QA_DATABASE_URL,
  DATABASE_MIGRATION_URL: env.QA_MIGRATION_DATABASE_URL,
  PLATFORM_ADMIN_DATABASE_URL: env.QA_PLATFORM_DATABASE_URL,
  AUTH_RESOLVER_DATABASE_URL: env.QA_AUTH_DATABASE_URL,
};
delete seedEnv.DEMO_SCHOOL_CODE;
delete seedEnv.DEMO_SCHOOL_ADMIN_EMAIL;
delete seedEnv.DEMO_SCHOOL_ADMIN_USERNAME;

const stages = [
  ["database", "prisma/seed.ts", { PLATFORM_ADMIN_DATABASE_URL: bootstrap.href }],
  ["permissions", "src/server/seed-authorization.ts", {}],
  ["auth", "scripts/create-demo-school-admin.ts", {
    POSTGRES_USER: bootstrap.username, POSTGRES_PASSWORD: env.QA_POSTGRES_BOOTSTRAP_PASSWORD,
  }],
  ["auth", "scripts/seed-mobile-demo-school.ts", {}],
];

const selectedStages = process.argv.includes("--personas-only") ? stages.slice(-1) : stages;
for (const [pkg, entry, overrides] of selectedStages) {
  const cwd = resolve(workspaceRoot, "packages", pkg);
  const child = spawn(process.execPath, ["--conditions=react-server", "--import", "tsx", entry], {
    cwd,
    env: { ...seedEnv, ...overrides },
    stdio: "inherit",
    windowsHide: true,
  });
  const code = await new Promise((done, reject) => {
    child.once("error", reject);
    child.once("close", done);
  });
  if (code !== 0) throw new Error(`Mobile QA seed stopped at ${pkg}/${entry} with exit code ${code}.`);
}

const fixtureAccounts = parseEnv(await readFile(resolve(workspaceRoot, ".env.test.mobile-accounts"), "utf8"));
const accountPrefix = schoolCode === "SPS-DEMO-001" ? "SUNRISE_" : `QA_${schoolCode.replaceAll("-", "_")}_`;
const emailSuffix = schoolCode === "SPS-DEMO-001" ? "@sunrise-demo.local" : `@${schoolCode.toLowerCase()}.arclivo.invalid`;
const fixtureEmails = Object.entries(fixtureAccounts)
  .filter(([key, value]) => key.startsWith(accountPrefix) && key.endsWith("_EMAIL") && value.endsWith(emailSuffix))
  .map(([, value]) => value);
const branchRoleKeys = [
  "BRANCH_ADMIN", "RECEPTIONIST", "FRONT_OFFICE_STAFF", "ADMISSION_MANAGER",
  "LIBRARIAN", "TRANSPORT_MANAGER", "HOSTEL_WARDEN", "INVENTORY_MANAGER",
  "TRANSPORT_DRIVER", "BUS_ATTENDANT", "INVENTORY_CLERK", "PROCUREMENT_MANAGER", "ASSET_MANAGER",
];
const fixtureDb = new Client({ connectionString: bootstrap.href, connectionTimeoutMillis: 5000 });
try {
  await fixtureDb.connect();
  await fixtureDb.query("BEGIN");
  const { rows: [branch] } = await fixtureDb.query(
    "SELECT b.id, b.school_id FROM branches b JOIN schools s ON s.id = b.school_id " +
    "WHERE s.school_code = $1 AND b.code = 'MAIN' AND b.is_active",
    [schoolCode],
  );
  if (!branch) throw new Error("The fictional QA school has no active main branch.");
  if (schoolCode !== "SPS-DEMO-001") {
    await fixtureDb.query(`INSERT INTO academic_sessions
      (id, school_id, name, code, start_date, end_date, is_current, status, created_at, updated_at)
      SELECT gen_random_uuid(), school_id, 'Previous academic session', 'QA-HISTORY',
        (start_date - interval '1 year')::date, (start_date - interval '1 day')::date,
        false, 'ARCHIVED', now(), now()
      FROM academic_sessions WHERE school_id = $1 AND is_current
      ON CONFLICT (school_id, code) DO NOTHING`, [branch.school_id]);
  }
  const memberships = await fixtureDb.query(
    "INSERT INTO branch_memberships (id, user_id, school_id, membership_id, branch_id, is_primary, is_active, created_at, updated_at) " +
    "SELECT gen_random_uuid(), m.user_id, m.school_id, m.id, $1, true, true, now(), now() " +
    "FROM school_memberships m JOIN users u ON u.id = m.user_id " +
    "WHERE m.school_id = $2 AND m.status = 'ACTIVE' AND u.normalized_email = ANY($3) " +
    "ON CONFLICT (membership_id, branch_id) DO NOTHING",
    [branch.id, branch.school_id, fixtureEmails],
  );
  const assignments = await fixtureDb.query(
    "UPDATE school_role_assignments a SET branch_id = $1, updated_at = now() " +
    "FROM roles r, school_memberships m, users u " +
    "WHERE a.role_id = r.id AND a.membership_id = m.id AND m.user_id = u.id " +
    "AND a.school_id = $2 AND u.normalized_email = ANY($3) AND r.key = ANY($4) " +
    "AND a.status = 'ACTIVE' AND a.branch_id IS NULL",
    [branch.id, branch.school_id, fixtureEmails, branchRoleKeys],
  );
  if (memberships.rowCount || assignments.rowCount) {
    await fixtureDb.query("UPDATE authorization_versions SET version = version + 1 WHERE school_id = $1", [branch.school_id]);
  }
  await fixtureDb.query("COMMIT");
  console.log(`Mobile QA fixtures: ${fixtureEmails.length} accounts, ${memberships.rowCount} new branch memberships, ${assignments.rowCount} branch role assignments.`);
} catch (error) {
  await fixtureDb.query("ROLLBACK").catch(() => {});
  throw error;
} finally {
  await fixtureDb.end();
}
