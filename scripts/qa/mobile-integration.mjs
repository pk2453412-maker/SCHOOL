import assert from "node:assert/strict";
import { createHmac, randomBytes, randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import {
  readQaConfigFiles, validateQaEnvironment, verifyPostgresIsolation, workspaceRoot,
} from "./core.mjs";

const env = { ...process.env, ...await readQaConfigFiles(workspaceRoot) };
process.loadEnvFile(resolve(workspaceRoot, ".env.test.mobile-accounts"));
const credentials = process.env;
const config = validateQaEnvironment(env, {
  requireDatabase: true, requireApplication: true, requireRedis: true, requireStorage: true,
});
assert(config.safe, config.errors.join(" "));
const database = await verifyPostgresIsolation(env);
assert(database.safe, database.errors?.join(" "));

const origin = new URL(env.QA_APP_ORIGIN).origin;
async function request(path, { token, method = "GET", body } = {}) {
  assert(path.startsWith("/api/") && !path.includes("://"), "Only configured QA API paths may be used.");
  const response = await fetch(new URL(path, origin), {
    method,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    redirect: "error",
    signal: AbortSignal.timeout(90_000),
  });
  const payload = await response.json().catch(() => null);
  return { status: response.status, payload };
}

const challenge = randomBytes(32).toString("hex");
const ready = await request(`/api/qa/mobile-ready?challenge=${challenge}`);
assert.equal(ready.status, 200, "QA app did not provide isolation proof");
assert.equal(
  ready.payload?.proof,
  createHmac("sha256", env.QA_AUTH_SECRET).update(`mobile-qa:${challenge}`).digest("hex"),
  "QA app is not using the verified QA launch environment",
);

const results = [];
const output = resolve(workspaceRoot, "artifacts/qa/mobile-v2-phase5-6");
await mkdir(output, { recursive: true });
const report = resolve(output, `api-${new Date().toISOString().replaceAll(":", "-")}.json`);
const writeReport = (status) => writeFile(report, JSON.stringify({
  status, database: database.databaseName, results,
}, null, 2));
await writeReport("IN_PROGRESS");
console.log(`Writing ${report}`);

async function check(name, fn) {
  try {
    const evidence = await fn();
    results.push({ name, status: "PASS", evidence });
    console.log(`PASS ${name}`);
  } catch (error) {
    const detail = error instanceof Error ? error.message : "Unknown failure";
    results.push({ name, status: "FAIL", detail });
    console.log(`FAIL ${name}: ${detail}`);
  }
  await writeReport("IN_PROGRESS");
}

function data(result, expected = 200) {
  assert.equal(result.status, expected, `Expected HTTP ${expected}, got ${result.status} (${result.payload?.error?.code ?? "no API error code"})`);
  assert(result.payload?.data, "Response missing data envelope");
  return result.payload.data;
}

const personas = [
  ["PARENT", "PARENT", "parent"],
  ["TEACHER", "TEACHER", "teacher"],
  ["STUDENT", "STUDENT", "student"],
  ["EMPLOYEE", "EMPLOYEE", "employee"],
  ["PRINCIPAL", "ADMIN", "principal"],
  ["HR", "ADMIN", "admin"],
  ["ACCOUNTANT", "ADMIN", "admin"],
  ["LIBRARIAN", "EMPLOYEE", "employee"],
  ["SCHOOL_ADMIN", "ADMIN", "admin"],
  ["RECEPTIONIST", "EMPLOYEE", "employee"],
  ["ADMISSION_MANAGER", "ADMIN", "admin"],
  ["TRANSPORT_MANAGER", "EMPLOYEE", "employee"],
  ["HOSTEL_WARDEN", "EMPLOYEE", "employee"],
  ["INVENTORY_MANAGER", "EMPLOYEE", "employee"],
  ["EXAMINATION_CONTROLLER", "ADMIN", "principal"],
  ["ACADEMIC_COORDINATOR", "ADMIN", "principal"],
  ["VICE_PRINCIPAL", "ADMIN", "principal"],
  ["BRANCH_ADMIN", "ADMIN", "admin"],
  ["WEBSITE_MANAGER", "ADMIN", "admin"],
];
const selection = process.argv.slice(2);
assert(selection.every((key) => personas.some(([persona]) => persona === key)), "Unknown mobile QA persona");
const selectedPersonas = selection.length ? personas.filter(([key]) => selection.includes(key)) : personas;
const sessions = new Map();
for (const [persona, role, dashboard] of selectedPersonas) {
  await check(`${persona} mobile login and bootstrap`, async () => {
    const prefix = `SUNRISE_${persona}`;
    const identifier = credentials[`${prefix}_EMAIL`];
    const password = credentials[`${prefix}_PASSWORD`];
    const schoolCode = credentials[`${prefix}_CODE`];
    assert(identifier?.endsWith("@sunrise-demo.local") && password && schoolCode === "SPS-DEMO-001",
      "Fictional mobile QA credential is missing");
    const auth = data(await request("/api/v1/mobile/auth/login", {
      method: "POST",
      body: { context: "school", schoolCode, identifier, password, deviceType: "ANDROID", deviceName: "QA API client", deviceKeyId: randomUUID() },
    }));
    assert(auth.authenticated && auth.tokens?.accessToken, "Account requires further authentication");
    const token = auth.tokens.accessToken;
    const session = { token, dashboard };
    sessions.set(persona, session);
    const bootstrap = data(await request("/api/v1/mobile/me", { token }));
    assert.equal(bootstrap.school.code, schoolCode);
    assert(bootstrap.workspaces.availableRoles.includes(role), `Expected ${role} workspace is missing`);
    session.bootstrap = bootstrap;
    return { workspace: role, roleKeys: bootstrap.workspaces.roleKeys };
  });
}

for (const [persona, session] of sessions) {
  if (!session.bootstrap) continue;
  await check(`${persona} dashboard`, async () => {
    const payload = data(await request(`/api/v1/mobile/dashboards/${session.dashboard}`, session));
    return { fields: Object.keys(payload).sort() };
  });
}

const parent = sessions.get("PARENT");
const teacher = sessions.get("TEACHER");
if (parent?.bootstrap && teacher?.bootstrap) {
  await check("Teacher attendance draft, submission, and Parent read-back", async () => {
    const dashboard = data(await request("/api/v1/mobile/dashboards/teacher", teacher));
    const assigned = dashboard.assignedClasses[0];
    const academicSessionId = teacher.bootstrap.academicSession.currentSession?.id;
    assert(assigned?.sectionId && academicSessionId, "Assigned fictional class or active session is missing");
    const date = new Date();
    date.setUTCDate(date.getUTCDate() - 7);
    while (date.getUTCDay() === 0 || date.getUTCDay() === 6) date.setUTCDate(date.getUTCDate() - 1);
    const scope = {
      branchId: assigned.branchId,
      academicClassId: assigned.academicClassId,
      sectionId: assigned.sectionId,
      academicSessionId,
      attendanceDate: date.toISOString().slice(0, 10),
    };
    const path = `/api/v1/school/attendance/students?${new URLSearchParams(scope)}`;
    const register = data(await request(path, teacher));
    const children = new Set(parent.bootstrap.workspaces.identities.children.map((child) => child.id));
    const linked = register.roster.find((row) => children.has(row.studentId));
    assert(linked, "Assigned attendance register lacks a linked fictional child");
    const records = register.roster.map(({ studentId, studentEnrollmentId }) => ({
      studentId, studentEnrollmentId, status: "PRESENT",
    }));
    const draft = data(await request("/api/v1/school/attendance/students/bulk", {
      ...teacher, method: "POST", body: { ...scope, records, source: "MANUAL_TEACHER", submitImmediately: false },
    }));
    assert.equal(draft.session.submissionState, "DRAFT");
    data(await request("/api/v1/school/attendance/students/submit", {
      ...teacher, method: "POST", body: { sessionId: draft.session.id, action: "SUBMIT" },
    }));
    const saved = data(await request(path, teacher));
    assert.equal(saved.session.submissionState, "SUBMITTED");
    assert.equal(saved.roster.find((row) => row.studentId === linked.studentId)?.status, "PRESENT");
    const parentPath = `/api/v1/school/self-service/parent/attendance?studentId=${linked.studentId}&month=${scope.attendanceDate.slice(0, 7)}`;
    const received = data(await request(parentPath, parent));
    const day = received.children[0]?.days.find((row) => row.date === scope.attendanceDate);
    assert.equal(day?.status, "PRESENT");
    return { sessionState: saved.session.submissionState, parentStatus: day.status, recorded: records.length };
  });
}
if (parent?.bootstrap) {
  const children = parent.bootstrap.workspaces.identities.children;
  const child = children[0];
  await check("Parent attendance for both linked children", async () => {
    assert.equal(children.length, 2, "Expected two linked fictional children");
    const days = [];
    for (const linked of children) {
      const attendance = data(await request(`/api/v1/school/self-service/parent/attendance?studentId=${linked.id}`, parent));
      assert.equal(attendance.children.length, 1);
      assert.equal(attendance.children[0].studentId, linked.id);
      days.push(attendance.children[0].days.length);
    }
    return { children: children.length, recordedDays: days };
  });
  for (const [key, field] of [["homework", "assignments"], ["results", "results"], ["report-cards", "reportCards"]]) {
    await check(`Parent ${key}`, async () => {
      assert(child?.id, "Linked child is missing");
      const value = data(await request(`/api/v1/school/self-service/parent/${key}?studentId=${child.id}`, parent));
      assert(Array.isArray(value[field]));
      return { records: value[field].length };
    });
  }
  await check("Parent released documents", async () => {
    assert(child?.id, "Linked child is missing");
    const value = data(await request("/api/v1/school/self-service/parent/documents", {
      ...parent, method: "POST", body: { studentId: child.id },
    }));
    assert(Array.isArray(value.documents));
    return { records: value.documents.length };
  });
}

for (const [persona, path, property] of [
  ["EMPLOYEE", "/self-service/employee/attendance", "attendance"],
  ["EMPLOYEE", "/self-service/employee/leave", "leaveTypes"],
  ["EMPLOYEE", "/self-service/employee/tasks", "tasks"],
  ["EMPLOYEE", "/self-service/employee/payslips", "payslips"],
  ["HR", "/hr/reports", "byDepartment"],
  ["LIBRARIAN", "/library/books", "books"],
  ["TRANSPORT_MANAGER", "/transport/trips", "trips"],
  ["HOSTEL_WARDEN", "/hostel/rooms", "rooms"],
  ["INVENTORY_MANAGER", "/inventory/balances", "balances"],
]) {
  const session = sessions.get(persona);
  if (!session?.bootstrap) continue;
  await check(`${persona} ${path} contract`, async () => {
    const value = data(await request(`/api/v1/school${path}`, session));
    assert(Object.hasOwn(value, property), `Expected ${property} in response`);
    return { records: Array.isArray(value[property]) ? value[property].length : value[property].days?.length };
  });
}

const receptionist = sessions.get("RECEPTIONIST") ?? sessions.get("EMPLOYEE");
if (receptionist?.bootstrap) {
  await check("Reception visitor check-in, idempotency, and check-out", async () => {
    const payload = { visitorName: "Fictional Mobile QA Visitor", purpose: "Isolated mobile QA", visitorCount: 2, idempotencyKey: randomUUID() };
    const checkIn = async () => data(await request("/api/v1/school/front-office/visitors", {
      ...receptionist, method: "POST", body: payload,
    }), 201).visitor;
    const first = await checkIn();
    assert.equal(first.status, "CHECKED_IN");
    assert.equal((await checkIn()).id, first.id);
    const list = async () => data(await request("/api/v1/school/front-office", receptionist)).visitors;
    assert.equal((await list()).filter((row) => row.id === first.id).length, 1);
    const result = data(await request(`/api/v1/school/front-office/visitors/${first.id}/checkout`, {
      ...receptionist, method: "PATCH", body: { idempotencyKey: randomUUID() },
    }));
    assert.equal(result.visitor.status, "CHECKED_OUT");
    assert.equal((await list()).find((row) => row.id === first.id)?.status, "CHECKED_OUT");
    return { state: result.visitor.status, idempotent: true };
  });
}

for (const [persona, session] of sessions) {
  await check(`${persona} logout revokes session`, async () => {
    data(await request("/api/v1/mobile/auth/logout", { ...session, method: "POST", body: {} }));
    const result = await request("/api/v1/mobile/me", session);
    assert.equal(result.status, 401);
    return { protectedStatus: result.status };
  });
}

const failed = results.some(({ status }) => status === "FAIL");
await writeReport(failed ? "FAIL" : "PASS");
console.log(`Wrote ${report}`);
if (failed) process.exitCode = 1;
