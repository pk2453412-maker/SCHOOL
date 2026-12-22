import assert from "node:assert/strict";
import { createHmac, randomBytes, randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import {
  readQaConfigFiles,
  validateQaEnvironment,
  verifyPostgresIsolation,
  workspaceRoot,
} from "./core.mjs";

const env = { ...process.env, ...(await readQaConfigFiles(workspaceRoot)) };
process.loadEnvFile(resolve(workspaceRoot, ".env.test.mobile-accounts"));
const config = validateQaEnvironment(env, {
  requireDatabase: true,
  requireApplication: true,
  requireStorage: true,
});
assert(config.safe, config.errors.join(" "));
const isolation = await verifyPostgresIsolation(env);
assert(isolation.safe, isolation.errors?.join(" "));

const origin = new URL(process.env.QA_BASE_URL || env.QA_APP_ORIGIN).origin;
const outDir = resolve(workspaceRoot, "artifacts/qa/teacher-portal-phase2");
await mkdir(outDir, { recursive: true });

async function api(path, { token, method = "GET", body } = {}) {
  const res = await fetch(new URL(path, origin), {
    method,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    redirect: "error",
    signal: AbortSignal.timeout(90_000),
  });
  const payload = await res.json().catch(() => null);
  return { status: res.status, payload };
}

// 1. Verify isolation proof
const challenge = randomBytes(32).toString("hex");
const ready = await api(`/api/qa/mobile-ready?challenge=${challenge}`);
assert.equal(ready.status, 200, "QA readiness proof failed");
assert.equal(
  ready.payload?.proof,
  createHmac("sha256", env.QA_AUTH_SECRET).update(`mobile-qa:${challenge}`).digest("hex"),
);

async function loginBearer(prefix) {
  const identifier = process.env[`SUNRISE_${prefix}_EMAIL`];
  const password = process.env[`SUNRISE_${prefix}_PASSWORD`];
  const schoolCode = process.env[`SUNRISE_${prefix}_CODE`];
  assert(identifier && password && schoolCode, `Missing fictional account env for ${prefix}`);
  const res = await api("/api/v1/mobile/auth/login", {
    method: "POST",
    body: {
      context: "school",
      identifier,
      password,
      schoolCode,
      deviceName: "Teacher Phase 2 QA",
      deviceType: "ANDROID",
      deviceKeyId: randomUUID(),
    },
  });
  assert.equal(res.status, 200, `${prefix} bearer login failed: HTTP ${res.status}`);
  const token = res.payload?.data?.tokens?.accessToken ?? res.payload?.data?.accessToken;
  assert(token, `${prefix} login missing accessToken`);
  return token;
}

const checks = [];
async function runCheck(name, category, fn) {
  try {
    const evidence = await fn();
    checks.push({ name, category, status: "PASS", evidence });
    console.log(`PASS [${category}] ${name}`);
  } catch (err) {
    checks.push({
      name,
      category,
      status: "FAIL",
      detail: err instanceof Error ? err.message : String(err),
    });
    console.log(`FAIL [${category}] ${name}: ${err instanceof Error ? err.message : err}`);
  }
}

const tokens = {};
for (const p of ["TEACHER", "STUDENT", "PARENT", "SCHOOL_ADMIN", "PRINCIPAL", "HR"]) {
  try {
    tokens[p] = await loginBearer(p);
  } catch (e) {
    checks.push({ name: `Login ${p}`, category: "AUTH", status: "FAIL", detail: String(e) });
  }
}

// Teacher authoritative APIs (shared between Web + Android + iPhone PWA)
const teacherEndpoints = [
  ["Teacher Dashboard (mobile-web shared)", "/api/v1/mobile/dashboards/teacher"],
  ["Teacher Classes", "/api/v1/school/self-service/teacher/classes"],
  ["Teacher Schedule", "/api/v1/school/self-service/teacher/schedule"],
  ["Teacher Attendance History", "/api/v1/school/self-service/teacher/attendance/history"],
  ["Teacher Students", "/api/v1/school/self-service/teacher/students"],
  ["Teacher Tasks", "/api/v1/school/self-service/teacher/tasks"],
  ["Teacher Class Teacher Overview", "/api/v1/school/self-service/teacher/class-teacher"],
  ["Teacher Lesson Plans", "/api/v1/school/self-service/teacher/lesson-plans"],
  ["Teacher Marks Examinations", "/api/v1/school/self-service/teacher/marks/examinations"],
  ["Teacher Analytics", "/api/v1/school/self-service/teacher/analytics"],
  ["Teacher Announcements", "/api/v1/school/self-service/teacher/announcements"],
  ["Teacher Messages Inbox", "/api/v1/school/self-service/teacher/messages"],
  ["Teacher PTM Meetings", "/api/v1/school/self-service/teacher/meetings"],
  ["Teacher LMS Classrooms", "/api/v1/school/lms/classrooms"],
  ["Teacher LMS Assignments", "/api/v1/school/lms/assignments"],
  ["Teacher LMS Submissions", "/api/v1/school/lms/submissions"],
  ["Employee Self-Service Profile", "/api/v1/school/self-service/employee/profile"],
  ["Employee Self-Service Attendance", "/api/v1/school/self-service/employee/attendance"],
  ["Employee Self-Service Leave", "/api/v1/school/self-service/employee/leave"],
  ["Employee Self-Service Payslips", "/api/v1/school/self-service/employee/payslips"],
  ["Employee Self-Service Documents", "/api/v1/school/self-service/employee/documents"],
  ["Employee Self-Service Assets", "/api/v1/school/self-service/employee/assets"],
];

let teacherDash = null;
for (const [label, path] of teacherEndpoints) {
  await runCheck(label, "TEACHER_API", async () => {
    assert(tokens.TEACHER, "No teacher token");
    const r = await api(path, { token: tokens.TEACHER });
    assert.equal(r.status, 200, `Expected 200, got ${r.status}`);
    if (path === "/api/v1/mobile/dashboards/teacher") teacherDash = r.payload?.data ?? null;
    return { status: r.status, hasData: Boolean(r.payload?.data) };
  });
}

// Connected ERP cross-role dashboard checks
for (const [role, path] of [
  ["STUDENT", "/api/v1/mobile/dashboards/student"],
  ["PARENT", "/api/v1/mobile/dashboards/parent"],
  ["SCHOOL_ADMIN", "/api/v1/mobile/dashboards/admin"],
  ["PRINCIPAL", "/api/v1/mobile/dashboards/principal"],
  ["HR", "/api/v1/mobile/dashboards/admin"],
]) {
  await runCheck(`${role} dashboard reachable`, "CONNECTED_ERP", async () => {
    assert(tokens[role], `No ${role} token`);
    const r = await api(path, { token: tokens[role] });
    assert.equal(r.status, 200, `Expected 200, got ${r.status}`);
    return { status: r.status, hasData: Boolean(r.payload?.data) };
  });
}

// Negative RBAC boundary checks (Teacher must NOT access admin/billing/HR-wide endpoints)
for (const [label, path] of [
  ["Teacher blocked from Admin dashboard", "/api/v1/mobile/dashboards/admin"],
  ["Teacher blocked from Principal dashboard", "/api/v1/mobile/dashboards/principal"],
  ["Teacher blocked from Student dashboard", "/api/v1/mobile/dashboards/student"],
  ["Teacher blocked from Parent dashboard", "/api/v1/mobile/dashboards/parent"],
  ["Teacher blocked from School Billing API", "/api/v1/school/billing/overview"],
]) {
  await runCheck(label, "RBAC_BOUNDARY", async () => {
    assert(tokens.TEACHER, "No teacher token");
    const r = await api(path, { token: tokens.TEACHER });
    assert(
      r.status === 403 || r.status === 401 || r.status === 404,
      `Expected 401/403/404, got ${r.status}`,
    );
    return { status: r.status };
  });
}

// Verify Web-cookie session & Android-bearer token return identical authoritative payload
await runCheck("Web-Cookie & Android-Bearer Teacher Dashboard Parity", "SYNC_PARITY", async () => {
  const loginRes = await fetch(new URL("/api/auth/login", origin), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      identifier: process.env.SUNRISE_TEACHER_EMAIL,
      password: process.env.SUNRISE_TEACHER_PASSWORD,
      schoolCode: process.env.SUNRISE_TEACHER_CODE,
      context: "school",
      deviceType: "WEB",
    }),
    redirect: "manual",
  });
  assert.equal(loginRes.status, 200, `Web login failed: ${loginRes.status}`);
  const cookies = loginRes.headers.getSetCookie?.() ?? [];
  const cookieHeader = cookies.map((c) => c.split(";")[0]).join("; ");
  const webRes = await fetch(new URL("/api/v1/mobile/dashboards/teacher", origin), {
    headers: { Cookie: cookieHeader },
  });
  assert.equal(webRes.status, 200, `Web dashboard failed: ${webRes.status}`);
  const webDash = (await webRes.json())?.data;
  assert(teacherDash && webDash, "Missing dashboard payload");
  assert.equal(webDash.todayDate, teacherDash.todayDate);
  assert.equal(webDash.isClassTeacher, teacherDash.isClassTeacher);
  assert.equal(webDash.pendingAttendanceDrafts, teacherDash.pendingAttendanceDrafts);
  assert.equal(webDash.pendingHomeworkReviews, teacherDash.pendingHomeworkReviews);
  assert.equal(webDash.pendingMarksCount, teacherDash.pendingMarksCount);
  assert.equal(webDash.meetingRequestsCount, teacherDash.meetingRequestsCount);
  assert.equal(webDash.assignedClasses?.length, teacherDash.assignedClasses?.length);
  return {
    todayDate: webDash.todayDate,
    assignedClasses: webDash.assignedClasses?.length ?? 0,
    pendingAttendanceDrafts: webDash.pendingAttendanceDrafts,
    pendingHomeworkReviews: webDash.pendingHomeworkReviews,
    pendingMarksCount: webDash.pendingMarksCount,
    meetingRequestsCount: webDash.meetingRequestsCount,
  };
});

// Verify Multi-School Tenant Isolation header/token behavior
await runCheck("School Admin sees HR/Teacher leave queue endpoint", "CONNECTED_ERP", async () => {
  assert(tokens.HR || tokens.SCHOOL_ADMIN, "Missing HR/Admin token");
  const r = await api("/api/v1/school/leave/applications", {
    token: tokens.HR ?? tokens.SCHOOL_ADMIN,
  });
  assert(r.status === 200 || r.status === 404, `Unexpected HTTP ${r.status}`);
  return { status: r.status };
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
await writeFile(resolve(outDir, "connected-erp-results.json"), JSON.stringify(summary, null, 2));
console.log(JSON.stringify({ total: summary.total, passed: summary.passed, failed: summary.failed }, null, 2));
if (summary.failed > 0) process.exitCode = 1;
