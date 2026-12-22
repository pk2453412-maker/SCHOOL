import assert from "node:assert/strict";
import { createHmac, randomBytes, randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { readQaConfigFiles, verifyPostgresIsolation, workspaceRoot } from "./core.mjs";

const env = { ...process.env, ...(await readQaConfigFiles(workspaceRoot)) };
process.loadEnvFile(resolve(workspaceRoot, ".env.test.mobile-accounts"));
const isolation = await verifyPostgresIsolation(env);
assert(isolation.safe, isolation.errors?.join(" "));

const origin = new URL(process.env.QA_BASE_URL || env.QA_APP_ORIGIN).origin;
const outDir = resolve(workspaceRoot, "artifacts/qa/hr-mobile-phase2");
await mkdir(outDir, { recursive: true });

async function api(path, { token, method = "GET", body, cookie } = {}) {
  const res = await fetch(new URL(path, origin), {
    method,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    redirect: "error",
    signal: AbortSignal.timeout(90_000),
  });
  const payload = await res.json().catch(() => null);
  return { status: res.status, payload, headers: res.headers };
}

const challenge = randomBytes(32).toString("hex");
const ready = await api(`/api/qa/mobile-ready?challenge=${challenge}`);
assert.equal(ready.status, 200);
assert.equal(
  ready.payload?.proof,
  createHmac("sha256", env.QA_AUTH_SECRET).update(`mobile-qa:${challenge}`).digest("hex"),
);

async function loginBearer(prefix) {
  const r = await api("/api/v1/mobile/auth/login", {
    method: "POST",
    body: {
      context: "school",
      schoolCode: process.env[`SUNRISE_${prefix}_CODE`],
      identifier: process.env[`SUNRISE_${prefix}_EMAIL`],
      password: process.env[`SUNRISE_${prefix}_PASSWORD`],
      deviceType: "ANDROID",
      deviceName: "HR Phase 2 QA",
      deviceKeyId: randomUUID(),
    },
  });
  assert.equal(r.status, 200, `${prefix} login failed: ${r.status}`);
  return r.payload.data.tokens.accessToken;
}

const checks = [];
async function check(name, category, fn) {
  try {
    const evidence = await fn();
    checks.push({ name, category, status: "PASS", evidence });
    console.log(`PASS [${category}] ${name}`);
  } catch (e) {
    checks.push({
      name,
      category,
      status: "FAIL",
      detail: e instanceof Error ? e.message : String(e),
    });
    console.log(`FAIL [${category}] ${name}: ${e instanceof Error ? e.message : e}`);
  }
}

const tokens = {};
for (const p of ["HR", "TEACHER", "ACCOUNTANT", "LIBRARIAN", "SCHOOL_ADMIN", "PRINCIPAL", "STUDENT", "PARENT"]) {
  if (process.env[`SUNRISE_${p}_EMAIL`]) tokens[p] = await loginBearer(p);
}

let mobileReports = null;
for (const [label, path] of [
  ["HR Workforce Reports", "/api/v1/school/hr/reports"],
  ["HR Metadata (Depts/Designations)", "/api/v1/school/hr/metadata"],
  ["HR Organization Chart", "/api/v1/school/hr/organization-chart"],
  ["Employees Directory", "/api/v1/school/employees?page=0&pageSize=20"],
  ["Departments", "/api/v1/school/departments"],
  ["Designations", "/api/v1/school/designations"],
  ["Employee Attendance Register", `/api/v1/school/attendance/employees?date=${new Date().toISOString().slice(0, 10)}`],
  ["Attendance Dashboard", `/api/v1/school/attendance/dashboard?date=${new Date().toISOString().slice(0, 10)}`],
  ["Work Shifts", "/api/v1/school/attendance/shifts"],
  ["Leave Types", "/api/v1/school/leave/types"],
  ["Employee Leave Applications", "/api/v1/school/leave/applications?applicantKind=EMPLOYEE"],
  ["Attendance Corrections", "/api/v1/school/attendance/corrections"],
  ["Onboarding List", "/api/v1/school/hr/onboarding"],
  ["Recruitment Dashboard", "/api/v1/school/hr/recruitment/dashboard"],
  ["Payroll Periods", "/api/v1/school/payroll/periods"],
  ["Assets Directory", "/api/v1/school/assets?limit=25"],
  ["Employee Self-Service Profile", "/api/v1/school/self-service/employee/profile"],
  ["Employee Self-Service Attendance", "/api/v1/school/self-service/employee/attendance"],
  ["Employee Self-Service Leave", "/api/v1/school/self-service/employee/leave"],
  ["Employee Self-Service Payslips", "/api/v1/school/self-service/employee/payslips"],
]) {
  await check(label, "HR_API", async () => {
    const r = await api(path, { token: tokens.HR });
    assert.equal(r.status, 200, `Expected 200, got ${r.status}`);
    if (path === "/api/v1/school/hr/reports") mobileReports = r.payload.data;
    return { status: r.status };
  });
}

// Connected ERP cross-role dashboard checks
for (const [role, path] of [
  ["TEACHER", "/api/v1/mobile/dashboards/teacher"],
  ["ACCOUNTANT", "/api/v1/school/finance/dashboard"],
  ["LIBRARIAN", "/api/v1/mobile/dashboards/librarian"],
  ["SCHOOL_ADMIN", "/api/v1/mobile/dashboards/admin"],
  ["PRINCIPAL", "/api/v1/mobile/dashboards/principal"],
  ["STUDENT", "/api/v1/mobile/dashboards/student"],
  ["PARENT", "/api/v1/mobile/dashboards/parent"],
]) {
  if (!tokens[role]) continue;
  await check(`${role} connected dashboard reachable`, "CONNECTED_ERP", async () => {
    const r = await api(path, { token: tokens[role] });
    assert.equal(r.status, 200, `Expected 200, got ${r.status}`);
    return { status: r.status };
  });
}

// RBAC boundary checks
await check("Student blocked from HR reports", "RBAC", async () => {
  const r = await api("/api/v1/school/hr/reports", { token: tokens.STUDENT });
  assert(r.status === 403 || r.status === 401, `Got ${r.status}`);
  return { status: r.status };
});

await check("HR blocked from Student dashboard", "RBAC", async () => {
  const r = await api("/api/v1/mobile/dashboards/student", { token: tokens.HR });
  assert(r.status === 403 || r.status === 401, `Got ${r.status}`);
  return { status: r.status };
});

// Web-Cookie vs Android-Bearer exact parity
await check("Web-Cookie & Android-Bearer HR Workforce Reports Parity", "SYNC_PARITY", async () => {
  const webLogin = await api("/api/auth/login", {
    method: "POST",
    body: {
      identifier: process.env.SUNRISE_HR_EMAIL,
      password: process.env.SUNRISE_HR_PASSWORD,
      schoolCode: process.env.SUNRISE_HR_CODE,
      context: "school",
      deviceType: "WEB",
    },
  });
  assert.equal(webLogin.status, 200);
  const cookie = (webLogin.headers.getSetCookie?.() ?? []).map((c) => c.split(";")[0]).join("; ");
  const webReports = (await api("/api/v1/school/hr/reports", { cookie })).payload?.data;
  assert.equal(webReports.pendingDocumentVerifications, mobileReports.pendingDocumentVerifications);
  assert.equal(webReports.pendingOnboardings, mobileReports.pendingOnboardings);
  assert.deepEqual(webReports.byStatus, mobileReports.byStatus);
  return {
    pendingDocumentVerifications: webReports.pendingDocumentVerifications,
    pendingOnboardings: webReports.pendingOnboardings,
  };
});

const summary = {
  testedAt: new Date().toISOString(),
  origin,
  database: isolation.databaseName,
  total: checks.length,
  passed: checks.filter((c) => c.status === "PASS").length,
  failed: checks.filter((c) => c.status === "FAIL").length,
  checks,
};
await writeFile(resolve(outDir, "hr-phase2-results.json"), JSON.stringify(summary, null, 2));
console.log(JSON.stringify({ total: summary.total, passed: summary.passed, failed: summary.failed }, null, 2));
if (summary.failed > 0) process.exitCode = 1;
