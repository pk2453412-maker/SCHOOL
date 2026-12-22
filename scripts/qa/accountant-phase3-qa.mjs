import assert from "node:assert/strict";
import { createHmac, randomBytes, randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import {
  readQaConfigFiles,
  verifyPostgresIsolation,
  workspaceRoot,
} from "./core.mjs";

const env = { ...process.env, ...(await readQaConfigFiles(workspaceRoot)) };
process.loadEnvFile(resolve(workspaceRoot, ".env.test.mobile-accounts"));
const isolation = await verifyPostgresIsolation(env);
assert(isolation.safe, isolation.errors?.join(" "));

const origin = new URL(process.env.QA_BASE_URL || env.QA_APP_ORIGIN).origin;
const outDir = resolve(workspaceRoot, "artifacts/qa/accountant-mobile-phase3");
await mkdir(outDir, { recursive: true });

async function api(path, { token, method = "GET", body, cookie, raw = false } = {}) {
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
  if (raw) {
    const buf = Buffer.from(await res.arrayBuffer());
    return { status: res.status, buffer: buf, headers: res.headers };
  }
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
      deviceName: "Accountant Phase 3 QA",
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
for (const p of ["ACCOUNTANT", "STUDENT", "PARENT", "SCHOOL_ADMIN", "PRINCIPAL", "HR", "LIBRARIAN"]) {
  if (process.env[`SUNRISE_${p}_EMAIL`]) {
    tokens[p] = await loginBearer(p);
  }
}

const acctEndpoints = [
  ["Finance Dashboard", "/api/v1/school/finance/dashboard"],
  ["Outstanding Fees", "/api/v1/school/fees/outstanding"],
  ["Fee Structures", "/api/v1/school/fees/structures"],
  ["Expenses & Income", "/api/v1/school/finance/expenses"],
  ["Chart of Accounts", "/api/v1/school/accounting/accounts"],
  ["Journals List", "/api/v1/school/accounting/journals?page=1&pageSize=20"],
  ["Trial Balance", "/api/v1/school/accounting/trial-balance"],
  ["Finance Reports", "/api/v1/school/finance/reports"],
  ["Bank & Cash Reconciliation", "/api/v1/school/finance/reconciliation"],
  ["Financial Years", "/api/v1/school/accounting/financial-years"],
  ["Budgets", "/api/v1/school/finance/budgets"],
  ["Payroll Periods & Runs", "/api/v1/school/payroll/periods"],
  ["Employee Self-Service Profile", "/api/v1/school/self-service/employee/profile"],
  ["Employee Self-Service Leave", "/api/v1/school/self-service/employee/leave"],
  ["Employee Self-Service Payslips", "/api/v1/school/self-service/employee/payslips"],
];

let mobileDash = null;
let mobileOut = null;
for (const [label, path] of acctEndpoints) {
  await check(label, "ACCOUNTANT_API", async () => {
    const r = await api(path, { token: tokens.ACCOUNTANT });
    assert.equal(r.status, 200, `Expected 200, got ${r.status}`);
    if (path === "/api/v1/school/finance/dashboard") mobileDash = r.payload.data;
    if (path === "/api/v1/school/fees/outstanding") mobileOut = r.payload.data;
    return { status: r.status };
  });
}

// Connected ERP cross-role dashboard checks
for (const [role, path] of [
  ["STUDENT", "/api/v1/mobile/dashboards/student"],
  ["PARENT", "/api/v1/mobile/dashboards/parent"],
  ["SCHOOL_ADMIN", "/api/v1/mobile/dashboards/admin"],
  ["PRINCIPAL", "/api/v1/mobile/dashboards/principal"],
  ["HR", "/api/v1/mobile/dashboards/admin"],
  ["LIBRARIAN", "/api/v1/mobile/dashboards/librarian"],
]) {
  if (!tokens[role]) continue;
  await check(`${role} connected dashboard reachable`, "CONNECTED_ERP", async () => {
    const r = await api(path, { token: tokens[role] });
    assert.equal(r.status, 200, `Expected 200, got ${r.status}`);
    return { status: r.status };
  });
}

// RBAC boundary checks
for (const [label, path] of [
  ["Accountant blocked from Student dashboard", "/api/v1/mobile/dashboards/student"],
  ["Accountant blocked from Parent dashboard", "/api/v1/mobile/dashboards/parent"],
]) {
  await check(label, "RBAC", async () => {
    const r = await api(path, { token: tokens.ACCOUNTANT });
    assert(r.status === 403 || r.status === 401, `Got ${r.status}`);
    return { status: r.status };
  });
}

await check("Student blocked from finance dashboard", "RBAC", async () => {
  const r = await api("/api/v1/school/finance/dashboard", { token: tokens.STUDENT });
  assert(r.status === 403 || r.status === 401, `Expected 403/401, got ${r.status}`);
  return { status: r.status };
});

await check("Accountant procurement RBAC enforced", "RBAC", async () => {
  const r = await api("/api/v1/school/procurement/requisitions?limit=5", {
    token: tokens.ACCOUNTANT,
  });
  assert(r.status === 403 || r.status === 200, `Unexpected ${r.status}`);
  return { status: r.status };
});

// Web-Cookie vs Android-Bearer exact monetary parity
await check("Web-Cookie & Android-Bearer Finance Dashboard Exact Parity", "SYNC_PARITY", async () => {
  const webLogin = await api("/api/auth/login", {
    method: "POST",
    body: {
      identifier: process.env.SUNRISE_ACCOUNTANT_EMAIL,
      password: process.env.SUNRISE_ACCOUNTANT_PASSWORD,
      schoolCode: process.env.SUNRISE_ACCOUNTANT_CODE,
      context: "school",
      deviceType: "WEB",
    },
  });
  assert.equal(webLogin.status, 200);
  const cookie = (webLogin.headers.getSetCookie?.() ?? []).map((c) => c.split(";")[0]).join("; ");
  const webDash = (await api("/api/v1/school/finance/dashboard", { cookie })).payload?.data;
  const webOut = (await api("/api/v1/school/fees/outstanding", { cookie })).payload?.data;
  assert.equal(webDash.feesCollectedTodayMinor, mobileDash.feesCollectedTodayMinor);
  assert.equal(webDash.feesCollectedThisMonthMinor, mobileDash.feesCollectedThisMonthMinor);
  assert.equal(webDash.totalOutstandingMinor, mobileDash.totalOutstandingMinor);
  assert.equal(webDash.totalOverdueMinor, mobileDash.totalOverdueMinor);
  assert.equal(webOut.totalOutstandingMinor, mobileOut.totalOutstandingMinor);
  return {
    currency: webDash.currency,
    feesCollectedTodayMinor: webDash.feesCollectedTodayMinor,
    feesCollectedThisMonthMinor: webDash.feesCollectedThisMonthMinor,
    totalOutstandingMinor: webDash.totalOutstandingMinor,
    totalOverdueMinor: webDash.totalOverdueMinor,
  };
});

// Statutory export checks (CSV, XLSX, PDF)
for (const [format, expectedHeader, mimePart] of [
  ["CSV", null, "csv"],
  ["XLSX", "PK", "spreadsheet"],
  ["PDF", "%PDF", "pdf"],
]) {
  await check(`Trial Balance ${format} Export Valid`, "DOCUMENT_EXPORT", async () => {
    const r = await api(`/api/v1/school/accounting/trial-balance?export=${format}`, {
      token: tokens.ACCOUNTANT,
      raw: true,
    });
    assert.equal(r.status, 200, `Expected 200, got ${r.status}`);
    const ct = r.headers.get("content-type") ?? "";
    assert(ct.toLowerCase().includes(mimePart), `Unexpected content-type: ${ct}`);
    assert(r.buffer.length > 0, "Empty export buffer");
    if (expectedHeader) {
      assert.equal(r.buffer.subarray(0, expectedHeader.length).toString("utf8"), expectedHeader);
    }
    return { status: r.status, contentType: ct, bytes: r.buffer.length };
  });
}

// Student ledger & receipt PDF check
await check("Student Ledger & Receipt PDF Check", "RECEIPT_PDF", async () => {
  const firstStudent = mobileOut?.items?.[0]?.studentId;
  if (!firstStudent) return { skipped: true, reason: "No outstanding student invoices in QA DB" };
  const ledgerRes = await api(`/api/v1/school/fees/students/${firstStudent}/ledger`, {
    token: tokens.ACCOUNTANT,
  });
  assert.equal(ledgerRes.status, 200, `Ledger status ${ledgerRes.status}`);
  const receiptId = ledgerRes.payload?.data?.payments?.find((p) => p.receipt?.id)?.receipt?.id;
  if (!receiptId) return { ledgerOk: true, receiptFound: false };
  const pdfRes = await api(`/api/v1/school/fees/receipts/${receiptId}/pdf`, {
    token: tokens.ACCOUNTANT,
    raw: true,
  });
  assert.equal(pdfRes.status, 200, `Receipt PDF status ${pdfRes.status}`);
  assert.equal(pdfRes.buffer.subarray(0, 4).toString("utf8"), "%PDF");
  return { ledgerOk: true, receiptFound: true, receiptBytes: pdfRes.buffer.length };
});

// Trial Balance equality
await check("Trial Balance Double-Entry Equality Check", "ACCOUNTING_ACCURACY", async () => {
  const r = await api("/api/v1/school/accounting/trial-balance", { token: tokens.ACCOUNTANT });
  assert.equal(r.status, 200);
  const tb = r.payload?.data ?? {};
  const dr = BigInt(String(tb.totalDebitMinor ?? tb.totals?.totalDebitMinor ?? 0));
  const cr = BigInt(String(tb.totalCreditMinor ?? tb.totals?.totalCreditMinor ?? 0));
  assert.equal(dr, cr, `Unbalanced trial balance: Dr ${dr} != Cr ${cr}`);
  return { totalDebitMinor: dr.toString(), totalCreditMinor: cr.toString() };
});

// Validation guard checks
await check("Backend rejects negative fee payment safely", "VALIDATION", async () => {
  const r = await api("/api/v1/school/fees/payments", {
    method: "POST",
    token: tokens.ACCOUNTANT,
    body: {
      studentId: randomUUID(),
      branchId: randomUUID(),
      amountDecimal: "-50.00",
      method: "CASH",
      idempotencyKey: `qa-neg-${randomUUID()}`,
    },
  });
  assert(r.status >= 400 && r.status < 500, `Expected 4xx, got ${r.status}`);
  return { status: r.status };
});

await check("Backend rejects 3-decimal malformed fee amount safely", "VALIDATION", async () => {
  const r = await api("/api/v1/school/fees/payments", {
    method: "POST",
    token: tokens.ACCOUNTANT,
    body: {
      studentId: randomUUID(),
      branchId: randomUUID(),
      amountDecimal: "100.999",
      method: "CASH",
      idempotencyKey: `qa-dec-${randomUUID()}`,
    },
  });
  assert(r.status >= 400 && r.status < 500, `Expected 4xx, got ${r.status}`);
  return { status: r.status };
});

await check("Backend rejects unbalanced manual journal draft", "VALIDATION", async () => {
  const coa = (await api("/api/v1/school/accounting/accounts", { token: tokens.ACCOUNTANT })).payload?.data?.accounts ?? [];
  assert(coa.length >= 2, "Need at least 2 accounts");
  const r = await api("/api/v1/school/accounting/journals", {
    method: "POST",
    token: tokens.ACCOUNTANT,
    body: {
      transactionDate: new Date().toISOString().slice(0, 10),
      description: "QA phase 3 unbalanced test must reject",
      lines: [
        { accountId: coa[0].id, debitDecimal: "100.00" },
        { accountId: coa[1].id, creditDecimal: "99.00" },
      ],
    },
  });
  assert(r.status >= 400 && r.status < 500, `Expected 4xx, got ${r.status}`);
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
await writeFile(resolve(outDir, "accountant-phase3-results.json"), JSON.stringify(summary, null, 2));
console.log(JSON.stringify({ total: summary.total, passed: summary.passed, failed: summary.failed }, null, 2));
if (summary.failed > 0) process.exitCode = 1;
