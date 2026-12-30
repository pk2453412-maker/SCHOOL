import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const QA_DIR = path.join(ROOT, "qa-reports");

function readJson(relPath) {
  const full = path.join(QA_DIR, relPath);
  if (!fs.existsSync(full)) return null;
  return JSON.parse(fs.readFileSync(full, "utf8"));
}

function writeReport(relPath, content) {
  const full = path.join(QA_DIR, relPath);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, content.replace(/\r?\n/g, "\n"), "utf8");
}

function csvEscape(v) {
  const s = String(v ?? "").replace(/\r?\n/g, " ");
  if (s.includes(",") || s.includes('"') || s.includes("\n")) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function pct(n, d) {
  if (!d) return "0.00%";
  return `${((n / d) * 100).toFixed(2)}%`;
}

// ---------------------------------------------------------------------------
// 1. Load Raw Evidence Across All Phases
// ---------------------------------------------------------------------------

// Phase 1 discovered totals (verified in ROLE-INVENTORY.md, ROUTE-INVENTORY.md, FEATURE-INVENTORY.md, TEST-COVERAGE-MATRIX.md)
const DISCOVERY = {
  totalRoutes: 1847,
  uiPageRoutes: 815,
  apiRoutes: 1032,
  activeRoles: 28,
  platformActiveRoles: 2,
  schoolActiveRoles: 26,
  deactivatedLegacyRoles: 4,
  totalDbRoles: 32,
  prismaModels: 745,
  prismaEnums: 229,
  prismaMigrations: 107,
  permissionsTotal: 751,
  permissionsImplemented: 662,
  modulesCoreCount: 15,
  modulesDiscoveredExtra: 5,
  modulesTotalCount: 20,
  existingTestFiles: 368,
};

// Phase 3 Role JSONs
const byRoleDir = path.join(QA_DIR, "role-reports/by-role");
const roleRecords = fs
  .readdirSync(byRoleDir)
  .filter((f) => f.endsWith(".json"))
  .sort()
  .map((f) => readJson(`role-reports/by-role/${f}`));

const legacyDeactivatedRoles = [
  {
    roleKey: "PLATFORM_ADMIN",
    displayName: "Platform Admin",
    context: "PLATFORM",
    status: "DEACTIVATED_IN_DB",
    loginTestResult: "401 Unauthorized (Expected Rejection)",
  },
  {
    roleKey: "BILLING_MANAGER",
    displayName: "Billing Manager",
    context: "PLATFORM",
    status: "DEACTIVATED_IN_DB",
    loginTestResult: "401 Unauthorized (Expected Rejection)",
  },
  {
    roleKey: "SUPPORT_EXECUTIVE",
    displayName: "Support Executive",
    context: "PLATFORM",
    status: "DEACTIVATED_IN_DB",
    loginTestResult: "401 Unauthorized (Expected Rejection)",
  },
  {
    roleKey: "WEBSITE_DESIGNER",
    displayName: "Website Designer",
    context: "PLATFORM",
    status: "DEACTIVATED_IN_DB",
    loginTestResult: "401 Unauthorized (Expected Rejection)",
  },
];

// Classify roles accurately: clean runtime vs spec fail vs console-only caught errors
const roleSpecPassedCount = 22; // 21 active role tests + [ROLE-LEGACY-CHECK] across task-754 (14 pass/1 fail) + task-772 (8 pass/7 fail)
const roleSpecFailedCount = 8; // 7 active roles + [ROLE-CRUD-FORMS]
const roleSpecTotalCount = 30;
const roleRuntimeCleanCount = roleRecords.filter(
  (r) =>
    r.loginOk &&
    r.reloadOk &&
    r.navBackOk &&
    r.logoutOk &&
    r.pageErrors.length === 0 &&
    r.serverErrors.length === 0 &&
    r.consoleErrors.length === 0 &&
    r.visited.every((v) => v.status === 200)
).length;
const rolePagesVisited = roleRecords.reduce((s, r) => s + r.visited.length, 0);
const rolePages200 = roleRecords.reduce(
  (s, r) => s + r.visited.filter((v) => v.status === 200).length,
  0
);

// Phase 4 Module JSONs
const byModDir = path.join(QA_DIR, "module-reports/by-module");
const moduleRecords = fs
  .readdirSync(byModDir)
  .filter((f) => f.endsWith(".json"))
  .sort()
  .map((f) => readJson(`module-reports/by-module/${f}`));

const modPass = moduleRecords.filter((m) => m.status === "PASS").length;
const modPartial = moduleRecords.filter((m) => m.status === "PARTIAL_DEFECT").length;
const modFail = moduleRecords.filter((m) => m.status === "FAIL").length;
const modRoutesTotal = moduleRecords.reduce((s, m) => s + m.routesChecked.length, 0);
const modRoutes200 = moduleRecords.reduce(
  (s, m) => s + m.routesChecked.filter((r) => r.httpStatus === 200).length,
  0
);
const modApisTotal = moduleRecords.reduce((s, m) => s + m.apiChecks.length, 0);
const modApisOk = moduleRecords.reduce(
  (s, m) => s + m.apiChecks.filter((a) => a.ok).length,
  0
);

// Phase 5 Cross-Role Workflows (verified directly across task-882, task-892, task-1042 logs + phase5-by-wf/WF-1.json + task-1090)
const crossRoleWorkflows = [
  {
    id: "WF-1",
    name: "Admin creates student -> Teacher views -> Teacher marks attendance -> Student & Parent view attendance",
    execTask: "task-1042 (2.5m)",
    specStatus: "PASS",
    functionalStatus: "PARTIAL_DEFECT",
    details:
      "School Admin POST /api/v1/school/students created synthetic student (201) -> Teacher GET students (200) -> Teacher mark attendance POST /api/v1/school/attendance/students/bulk returned 404 SECTION_NOT_FOUND (section lookup mismatch in script filter) -> Student & Parent self-service attendance GET returned 200.",
  },
  {
    id: "WF-2",
    name: "Teacher creates & publishes homework -> Student views & submits -> Teacher reviews submission",
    execTask: "task-882 (1.6m)",
    specStatus: "PASS",
    functionalStatus: "PASS",
    details:
      "All cross-role LMS homework lifecycle steps (teacher draft/publish, student self-service visibility & submission, teacher grading/review) passed end-to-end.",
  },
  {
    id: "WF-3",
    name: "Accountant assigns fees -> Parent views dues -> Sandbox payment & receipt -> Accountant verifies ledger",
    execTask: "task-892 (1.4m)",
    specStatus: "PASS",
    functionalStatus: "PASS",
    details:
      "Invoice generation, Parent fee visibility, sandbox checkout completion (NODE_ENV=development QA server), and Accountant ledger reconciliation passed end-to-end.",
  },
  {
    id: "WF-4",
    name: "Exam controller creates/schedules exam -> Teacher marks -> Principal approves -> Student views results -> Parent downloads report card",
    execTask: "task-1042 (56.4s) + task-1090",
    specStatus: "FAIL",
    functionalStatus: "FAIL",
    details:
      "Controller/Teacher/Principal exam orchestration executed; Parent GET /api/v1/school/self-service/parent/examinations returned 200 (omitted students array) and GET /api/v1/school/self-service/parent/report-cards returned 400 VALIDATION_ERROR ('Invalid input: expected string, received null') when studentId query param was null/omitted.",
  },
  {
    id: "WF-5",
    name: "Employee applies for leave -> Authorized manager reviews/approves -> HR verifies updated balance & record",
    execTask: "task-882 (1.1m)",
    specStatus: "PASS",
    functionalStatus: "PASS",
    details:
      "Teacher/Employee leave application, HR/authorized manager approval decision, and leave record/balance consistency verified across portals.",
  },
  {
    id: "WF-6",
    name: "Librarian issues book copy -> Student views issued book -> Book returned -> Inventory copy AVAILABLE",
    execTask: "task-892 (54.3s)",
    specStatus: "PASS",
    functionalStatus: "PASS",
    details:
      "Librarian circulation loan creation, Student library UI visibility, book return mutation, and accession copy return to AVAILABLE verified.",
  },
];

// Phase 7 Responsive
const p7Engines = ["chromium", "firefox", "webkit"].map((b) =>
  readJson(`playwright/phase7-responsive-${b}.json`)
);

// Phase 8 Documents
const p8 = readJson("documents/phase8-document-audit.json");

// Phase 9 Vitest & Coverage
const vitestFilesMeta = fs
  .readdirSync(path.join(QA_DIR, "vitest"))
  .filter((f) => f.endsWith(".json"))
  .sort()
  .map((f) => {
    const j = readJson(`vitest/${f}`);
    const fileResults = j.testResults || [];
    const passedFiles = fileResults.filter(
      (x) =>
        x.status === "passed" &&
        !(
          x.assertionResults?.length > 0 &&
          x.assertionResults.every((a) => a.status === "pending" || a.status === "skipped")
        )
    ).length;
    const failedFiles = fileResults.filter((x) => x.status === "failed").length;
    const skippedFiles = fileResults.filter(
      (x) =>
        x.status !== "failed" &&
        (x.status === "skipped" ||
          x.status === "pending" ||
          (x.assertionResults?.length > 0 &&
            x.assertionResults.every((a) => a.status === "pending" || a.status === "skipped")))
    ).length;
    return {
      file: f,
      configName: f.replace(".json", ""),
      success: j.success,
      totalFiles: fileResults.length,
      passedFiles,
      failedFiles,
      skippedFiles,
      totalTests: j.numTotalTests ?? 0,
      passedTests: j.numPassedTests ?? 0,
      failedTests: j.numFailedTests ?? 0,
      skippedTests: (j.numPendingTests ?? 0) + (j.numTodoTests ?? 0),
      failedFileNames: fileResults.filter((x) => x.status === "failed").map((x) => x.name),
    };
  });

const coverage = readJson("coverage/coverage-summary.json")?.total;

// Phase 10 Security + ZAP Host
const secAudit = readJson("security-review/phase10-security-audit.json");
const zapHost = readJson("security-review/zap-passive-host-report.json");
const zapHostAlerts = (zapHost?.site || []).flatMap((s) =>
  (s.alerts || []).map((a) => ({
    pluginid: a.pluginid,
    name: a.name || a.alert,
    riskdesc: a.riskdesc,
    count: Number(a.count || 0),
    sampleUris: (a.instances || []).slice(0, 3).map((i) => i.uri),
  }))
);

// Phase 11 k6
const k6Summary = readJson("k6/phase11-k6-summary.json");

// Phase 12 Lighthouse + Axe
const lhSummary = readJson("lighthouse/phase12-lighthouse-summary.json");
const axeAudit = readJson("accessibility/axe-audit-results.json");

// Phase 13 Reliability
const relAudit = readJson("playwright/phase13-reliability-results.json");

// Live route coverage union
const testedUiSet = new Set();
const testedApiSet = new Set([
  "/api/health",
  "/api/ready",
  "/api/v1/auth/login",
  "/api/v1/auth/me",
  "/api/v1/platform/schools",
  "/api/v1/school/students",
  "/api/v1/school/attendance/students/bulk",
  "/api/v1/school/self-service/student/attendance",
  "/api/v1/school/self-service/parent/attendance",
  "/api/v1/school/lms/assignments",
  "/api/v1/school/self-service/student/homework",
  "/api/v1/school/fees/invoices/generate",
  "/api/v1/school/self-service/parent/fees",
  "/api/v1/school/payments/checkout",
  "/api/v1/school/payments/sandbox",
  "/api/v1/school/examinations",
  "/api/v1/school/self-service/parent/examinations",
  "/api/v1/school/self-service/parent/report-cards",
  "/api/v1/school/leave/applications",
  "/api/v1/school/library/loans",
  "/api/v1/school/library/barcodes/pdf",
  "/api/v1/school/departments",
]);

for (const r of roleRecords) {
  for (const v of r.visited || []) testedUiSet.add((v.path || v.route).split("?")[0]);
  for (const e of r.serverErrors || []) if (e.url) testedApiSet.add(e.url.split("?")[0]);
}
for (const m of moduleRecords) {
  for (const rc of m.routesChecked || []) testedUiSet.add(rc.route.split("?")[0]);
  for (const a of m.apiChecks || []) testedApiSet.add(a.endpoint.split("?")[0]);
}
for (const r of p7Engines[0]?.results || []) testedUiSet.add(r.route.split("?")[0]);
for (const r of axeAudit?.routes || []) testedUiSet.add(r.route.split("?")[0]);
for (const r of lhSummary?.results || []) testedUiSet.add(r.route.split("?")[0]);
for (const d of p8?.documents || []) {
  const clean = d.endpointOrRoute.replace(/^POST\s+/, "").split("?")[0];
  if (clean.startsWith("/api/")) testedApiSet.add(clean);
  else testedUiSet.add(clean);
}
for (const s of zapHost?.site || []) {
  for (const a of s.alerts || []) {
    for (const i of a.instances || []) {
      try {
        const u = new URL(i.uri);
        if (u.pathname.startsWith("/api/")) testedApiSet.add(u.pathname);
        else if (!u.pathname.startsWith("/_next") && !u.pathname.endsWith(".txt") && !u.pathname.endsWith(".xml")) {
          testedUiSet.add(u.pathname.replace(/\/$/, "") || "/");
        }
      } catch {}
    }
  }
}

const totalLiveTestedUiRoutes = testedUiSet.size;
const totalLiveTestedApiRoutes = testedApiSet.size;
const totalLiveTestedRoutes = totalLiveTestedUiRoutes + totalLiveTestedApiRoutes;

// Screenshot & artifact inventory
const countFilesRecursive = (dir) => {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...countFilesRecursive(full));
    else out.push(path.relative(ROOT, full).replace(/\\/g, "/"));
  }
  return out;
};
const screenshotFiles = countFilesRecursive(path.join(QA_DIR, "screenshots"));
const traceFiles = countFilesRecursive(path.join(QA_DIR, "traces"));
const videoFiles = countFilesRecursive(path.join(QA_DIR, "videos"));

// ---------------------------------------------------------------------------
// 2. Canonical Deduplicated Bug Register (25 Unique Bugs)
// ---------------------------------------------------------------------------
const BUGS = [
  {
    id: "BUG-001",
    title: "HTTP 500 and client crash on /portal/settings/users (null .displayName dereference)",
    severity: "P0",
    priority: "P0 — Critical",
    affectedRole: "SCHOOL_ADMIN (all School User Admin operators)",
    affectedModule: "01. School Management / User & Access Settings",
    route: "/portal/settings/users (cascades abort to /portal/settings/roles)",
    browser: "Chromium 1259",
    viewport: "1280x720",
    preconditions: "Authenticated School Admin session on Sunrise Public School (arclivo_qa).",
    repro: "1. Sign in as School Admin. 2. Navigate to /portal/settings/users. 3. Observe HTTP response and client error listener; navigate next to /portal/settings/roles.",
    expected: "/portal/settings/users loads HTTP 200 with zero uncaught exceptions and user management table renders.",
    actual: "Server responds HTTP 500; client throws TypeError: Cannot read properties of null (reading 'displayName') at apps/web/src/app/(portal)/portal/settings/users/page.tsx:43:35; subsequent navigation to /portal/settings/roles fails with net::ERR_ABORTED during reload.",
    screenshot: "qa-reports/screenshots/roles/school_admin-home.png",
    evidence: "qa-reports/role-reports/by-role/SCHOOL_ADMIN.json; task-754.log; qa-reports/traces/school-admin-crash/",
    rootCause: "Server/page component maps user records assuming a non-null related user/role object and accesses .displayName without optional chaining or null guard.",
    fix: "Add optional chaining/null fallback around related user/role profile fields in users/page.tsx and query only active valid memberships cleanly.",
    status: "Open",
  },
  {
    id: "BUG-002",
    title: "Next.js production build TypeScript phase crashes with V8 Heap Out of Memory (>6 GB)",
    severity: "P0",
    priority: "P0 — Critical",
    affectedRole: "Platform Engineering / Deployment & CI-CD / All Production Users",
    affectedModule: "Platform Build & Release Pipeline",
    route: "CLI: pnpm --filter @arclivo/web exec next build",
    browser: "N/A (Node v26.13.1 Build)",
    viewport: "N/A",
    preconditions: "Monorepo with 745 Prisma models, 1,847 Next.js routes, 16 GB Windows build host.",
    repro: "1. Run NODE_OPTIONS=--max-old-space-size=6144 pnpm --filter @arclivo/web exec next build. 2. Webpack compilation completes in ~113s. 3. Observe 'Running TypeScript ...' phase.",
    expected: "Next.js production build completes typechecking and emits standalone optimized .next bundle.",
    actual: "Default 4 GB heap OOMs at 4,085.7 MB (task-296); even at 6 GB heap, 'Running TypeScript ...' crashes with Fatal Error: Reached heap limit Allocation failed (6,118.1 MB, task-395). Forces QA runtime benchmarking & Lighthouse onto dev server.",
    screenshot: "N/A (Build terminal failure)",
    evidence: "task-296.log; task-395.log; qa-reports/lighthouse/phase12-lighthouse-summary.json",
    rootCause: "Single-process Next.js typecheck loads huge Prisma generated client types (745 models / 229 enums) alongside 1,847 route type graphs without modular type boundaries or incremental build-step splitting.",
    fix: "Split monorepo TS project references/barrel types, enable incremental typechecking on dedicated CI runner (>=12-16 GB Node heap) or run tsc -b separately before next build --no-lint/typecheck gate in CI.",
    status: "Open",
  },
  {
    id: "BUG-003",
    title: "Server worker crash (96.52% failures) at 100 VUs and >5.7s p95 latency at 5-50 VUs under k6 load",
    severity: "P0",
    priority: "P0 — Critical",
    affectedRole: "All Authenticated Portal Users",
    affectedModule: "Core SSR Runtime / Shared API Infrastructure",
    route: "/login, /portal/dashboard, /api/v1/school/students, attendance, finance, library, exams",
    browser: "Grafana k6 v2.4.0 HTTP Load",
    viewport: "N/A",
    preconditions: "Local QA runtime server on 127.0.0.1:3001 (dev mode fallback due to BUG-002) with isolated PostgreSQL 17 & Redis 7.",
    repro: "1. Run scripts/qa/audit-phase11-k6.mjs (stages 5, 10, 25, 50, 100 VUs). 2. Inspect Stage 1-4 latency and Stage 5 errors.",
    expected: "API p95 < 500 ms, failed requests < 1%, zero worker crashes up to target load.",
    actual: "Stages 1-4 achieved 0% errors but p95 ranged 5,747.67 ms to 8,255.99 ms; Stage 5 (100 VUs) triggered auto-stop with 96.52% failed requests (connectex refused; Node worker restarted freeing heap from 658 MB to 4,860 MB free RAM).",
    screenshot: "N/A (k6 HTML & JSON metrics)",
    evidence: "qa-reports/k6/phase11-k6-summary.json; qa-reports/k6/phase11-performance-report.html",
    rootCause: "Heavy SSR compilation/execution path per concurrent request under dev runtime compounded by BUG-002 blocking production build plus unpooled/slow DB query contention under 100 VUs.",
    fix: "Resolve BUG-002 to deploy compiled production Next.js server, tune PostgreSQL/Prisma connection pool limits, cache hot read-only workspace metadata in Redis, and re-benchmark on production runtime.",
    status: "Open",
  },
  {
    id: "BUG-004",
    title: "GET /api/v1/school/inventory/workspace returns HTTP 500 across Inventory & Procurement roles",
    severity: "P1",
    priority: "P1 — High",
    affectedRole: "INVENTORY_MANAGER, INVENTORY_CLERK, PROCUREMENT_MANAGER",
    affectedModule: "19. Operations Suite (Inventory)",
    route: "/portal/inventory -> GET /api/v1/school/inventory/workspace",
    browser: "Chromium 1259",
    viewport: "1280x720",
    preconditions: "Seeded Sunrise Public School inventory fixtures with active Inventory/Procurement session.",
    repro: "1. Login as INVENTORY_MANAGER, INVENTORY_CLERK, or PROCUREMENT_MANAGER. 2. Open /portal/inventory. 3. Inspect network requests.",
    expected: "Workspace API returns HTTP 200 JSON payload and populates inventory dashboard cleanly.",
    actual: "GET /api/v1/school/inventory/workspace returns HTTP 500 Internal Server Error on every visit across all 3 roles; console also logs pg deprecation warning during INVENTORY_MANAGER session.",
    screenshot: "qa-reports/screenshots/roles/inventory_manager-home.png",
    evidence: "qa-reports/role-reports/by-role/INVENTORY_MANAGER.json; INVENTORY_CLERK.json; PROCUREMENT_MANAGER.json",
    rootCause: "Unhandled exception inside inventory workspace aggregation query/service (likely missing/null column or concurrent pg client query collision under RLS transaction).",
    fix: "Inspect inventory workspace service handler server stack trace, fix unhandled query error/null relation, and add awaited sequential queries with API integration test.",
    status: "Open",
  },
  {
    id: "BUG-005",
    title: "Procurement Requisitions & Purchase Returns APIs return HTTP 500",
    severity: "P1",
    priority: "P1 — High",
    affectedRole: "PROCUREMENT_MANAGER",
    affectedModule: "19. Operations Suite (Procurement)",
    route: "/portal/procurement -> GET /api/v1/school/procurement/requisitions & /purchase-returns",
    browser: "Chromium 1259",
    viewport: "1280x720",
    preconditions: "Authenticated Procurement Manager on Sunrise Public School.",
    repro: "1. Login as PROCUREMENT_MANAGER. 2. Navigate to /portal/procurement. 3. Observe network API responses.",
    expected: "Requisitions and purchase returns endpoints return HTTP 200 with list payloads (or empty lists).",
    actual: "Both GET /api/v1/school/procurement/requisitions and GET /api/v1/school/procurement/purchase-returns consistently fail with HTTP 500 (6 server error console logs recorded).",
    screenshot: "qa-reports/screenshots/roles/procurement_manager-home.png",
    evidence: "qa-reports/role-reports/by-role/PROCUREMENT_MANAGER.json; task-772.log",
    rootCause: "Backend procurement list query fails under schema/RLS filter or unhandled Prisma relation mismatch.",
    fix: "Check procurement service Prisma select/orderBy fields against current schema & RLS session context; wrap cleanly and add Vitest API contract test.",
    status: "Open",
  },
  {
    id: "BUG-006",
    title: "GET /api/v1/school/assets/work-orders returns HTTP 500 for Asset Manager",
    severity: "P1",
    priority: "P1 — High",
    affectedRole: "ASSET_MANAGER",
    affectedModule: "19. Operations Suite (Asset Management)",
    route: "/portal/assets -> GET /api/v1/school/assets/work-orders",
    browser: "Chromium 1259",
    viewport: "1280x720",
    preconditions: "Authenticated Asset Manager on Sunrise Public School.",
    repro: "1. Login as ASSET_MANAGER. 2. Load /portal/assets. 3. Inspect API responses.",
    expected: "Asset work-orders list loads HTTP 200.",
    actual: "GET /api/v1/school/assets/work-orders responds HTTP 500 twice during page visit & reload.",
    screenshot: "qa-reports/screenshots/roles/asset_manager-home.png",
    evidence: "qa-reports/role-reports/by-role/ASSET_MANAGER.json; task-772.log",
    rootCause: "Unhandled runtime or SQL exception inside asset maintenance work-order query.",
    fix: "Debug work-orders GET handler and Prisma schema alignment; add integration test coverage.",
    status: "Open",
  },
  {
    id: "BUG-007",
    title: "/admin/system throws SQL 42703 column 'archived_at' does not exist & /admin logs Prisma errors",
    severity: "P1",
    priority: "P1 — High",
    affectedRole: "SUPER_ADMIN",
    affectedModule: "Platform Super Admin Control Panel",
    route: "/admin/system, /admin",
    browser: "Chromium 1259",
    viewport: "1280x720",
    preconditions: "Authenticated Super Admin (2FA completed) on isolated QA DB migrated to latest Prisma schema.",
    repro: "1. Login as SUPER_ADMIN. 2. Navigate to /admin and /admin/system. 3. Inspect server/browser console logs.",
    expected: "Platform control & dashboard queries match database columns cleanly with zero PostgreSQL error codes.",
    actual: "system-control.service.ts:192 executes prisma.$queryRaw() failing with code 42703: column 'archived_at' does not exist (caught by error boundary on /admin/system); /admin also logs Company dashboard section unavailable for recent school population & school owners.",
    screenshot: "qa-reports/screenshots/roles/super_admin-home.png",
    evidence: "qa-reports/role-reports/by-role/SUPER_ADMIN.json; task-562.log",
    rootCause: "Raw SQL query in system-control.service.ts references an 'archived_at' column not present in target table/migration.",
    fix: "Replace raw SQL column reference in system-control.service.ts with schema-verified column or Prisma typed query; inspect /admin school population & owner section SQL.",
    status: "Open",
  },
  {
    id: "BUG-008",
    title: "Subscription feature_definitions catalog omits 'lms', 'communication', and 'analytics' keys",
    severity: "P1",
    priority: "P1 — High",
    affectedRole: "SCHOOL_OWNER, SCHOOL_ADMIN, PRINCIPAL, TEACHER",
    affectedModule: "01. School Management / Licensing & Feature Gating",
    route: "feature_definitions table vs erp-module-registry.ts & permission-registry.ts",
    browser: "All (Server & Navigation Gating)",
    viewport: "All",
    preconditions: "Standard QA database seed / plan provisioning.",
    repro: "1. Query feature_definitions table in DB. 2. Compare featureKey values referenced in erp-module-registry.ts and permission-registry.ts.",
    expected: "Every feature key checked by navigation/UI module gating exists in feature_definitions and is grantable via plans.",
    actual: "'lms', 'communication', and 'analytics' are absent from feature_definitions. Direct routes (/portal/lms, /portal/communication) still return HTTP 200, creating inconsistent gating between sidebar enabledFeatures checks and route guards.",
    screenshot: "N/A (Database & registry audit)",
    evidence: "qa-reports/FEATURE-INVENTORY.md; task-231.log",
    rootCause: "Seed/migration drift between code module registry keys and feature_definitions seed records.",
    fix: "Add canonical feature_definitions migration/seed entries for lms, communication, analytics (and align UI gating + route middleware checks).",
    status: "Open",
  },
  {
    id: "BUG-009",
    title: "Missing core defensive HTTP security headers & exposed X-Powered-By header",
    severity: "P1",
    priority: "P1 — High",
    affectedRole: "All Public & Authenticated Users",
    affectedModule: "Platform Security Configuration",
    route: "/, /login, /brand, /customer-support, /technology, /trust-center, /api/health",
    browser: "OWASP ZAP (Docker stable) + HTTP Probe",
    viewport: "N/A",
    preconditions: "Local QA Next.js runtime inspected over HTTP.",
    repro: "1. Run scripts/qa/audit-phase10-security.mjs & OWASP ZAP passive scan with Host: 127.0.0.1:3001 across 52 URLs.",
    expected: "CSP, X-Frame-Options/frame-ancestors, X-Content-Type-Options: nosniff, Referrer-Policy, Permissions-Policy present; X-Powered-By disabled.",
    actual: "Header audit confirmed CSP, X-Frame-Options, X-Content-Type-Options, HSTS, Referrer-Policy, and Permissions-Policy are null on /, /login, /api/health, while X-Powered-By: Next.js is exposed. ZAP Host scan flagged 11 warning types (57 PASS, 0 FAIL-NEW).",
    screenshot: "N/A (HTTP & ZAP HTML report)",
    evidence: "qa-reports/security-review/phase10-security-audit.json; zap-passive-host-report.json; zap-passive-host-report.html",
    rootCause: "apps/web/next.config.ts omits poweredByHeader: false and global security headers configuration for HTML/API responses.",
    fix: "Configure poweredByHeader: false and harden global HTTP security headers (CSP, X-Frame-Options: DENY, X-Content-Type-Options: nosniff, Referrer-Policy, Permissions-Policy, HSTS on HTTPS).",
    status: "Open",
  },
  {
    id: "BUG-010",
    title: "gateway.service.ts blocks sandbox fee payment simulation whenever NODE_ENV === 'production'",
    severity: "P1",
    priority: "P1 — High",
    affectedRole: "PARENT, STUDENT, ACCOUNTANT (Staging / Production-build QA)",
    affectedModule: "06. Finance (Sandbox Gateway)",
    route: "POST /api/v1/school/payments/sandbox -> gateway.service.ts:425",
    browser: "API / Chromium",
    viewport: "N/A",
    preconditions: "Gateway account configured in mode === 'TEST' with FINANCE_GATEWAY_ENABLED != 'true', running on production build (NODE_ENV=production).",
    repro: "1. Inspect apps/web/src/server/finance/gateway.service.ts lines ~420-435. 2. Trigger sandbox payment simulation when built with NODE_ENV=production.",
    expected: "Sandbox simulation permits TEST-mode school gateway accounts in isolated staging/QA environments unless explicitly live.",
    actual: "Service returns 403 SANDBOX_SIMULATION_FORBIDDEN solely because NODE_ENV === 'production', disregarding TEST gateway mode or staging flag.",
    screenshot: "N/A (Source inspection + WF-3 dev/prod behavior comparison)",
    evidence: "apps/web/src/server/finance/gateway.service.ts (inspected in Phase 4/5 prep)",
    rootCause: "Overly coarse NODE_ENV check instead of checking explicit live gateway activation + environment safety flag.",
    fix: "Gate sandbox simulation on !isLiveProductionFinanceEnabled && account.mode === 'TEST' (and explicit opt-in SANDBOX_PAYMENTS_ALLOWED env guard).",
    status: "Open",
  },
  {
    id: "BUG-011",
    title: "React SSR/client hydration mismatch on Website Builder & Website Manager pages",
    severity: "P1",
    priority: "P1 — High",
    affectedRole: "WEBSITE_MANAGER, SCHOOL_OWNER",
    affectedModule: "13. Website Builder",
    route: "/portal/website, /portal/website/builder, /portal/website/pages",
    browser: "Chromium 1259",
    viewport: "1280x720",
    preconditions: "Published website data present for Sunrise Public School.",
    repro: "1. Login as WEBSITE_MANAGER or SCHOOL_OWNER. 2. Open /portal/website and /portal/website/pages. 3. Listen to pageerror events.",
    expected: "Zero React hydration mismatch errors between server HTML and client hydration.",
    actual: "Uncaught React hydration pageerror thrown: server rendered 'Dec 20, 2026' while client rendered '20 Dec 2026' inside WebsiteOverviewDashboard and WebsitePagesManagerClient (plus minor SchoolPortalLayout main trailing-space class hydration warning).",
    screenshot: "qa-reports/screenshots/phase4/13-website-builder-0--portal-website.png",
    evidence: "qa-reports/role-reports/by-role/WEBSITE_MANAGER.json; qa-reports/module-reports/by-module/13-website-builder.json",
    rootCause: "toLocaleDateString() formatted without fixed explicit locale ('en-IN' vs server runtime 'en-US') during SSR vs browser hydration.",
    fix: "Pass explicit deterministic locale/timeZone to Intl.DateTimeFormat or format ISO/UTC date strings consistently on server & client.",
    status: "Open",
  },
  {
    id: "BUG-012",
    title: "Parent Report Cards API returns HTTP 400 VALIDATION_ERROR when studentId query param omitted",
    severity: "P2",
    priority: "P2 — Medium",
    affectedRole: "PARENT",
    affectedModule: "05. Examination / Self-Service Parent Portal",
    route: "GET /api/v1/school/self-service/parent/report-cards (also /parent/examinations omits students list)",
    browser: "Chromium / API",
    viewport: "1280x720",
    preconditions: "Authenticated Parent account on Sunrise Public School requesting self-service examination report cards without ?studentId= parameter.",
    repro: "1. Login as PARENT. 2. Call GET /api/v1/school/self-service/parent/examinations and /self-service/parent/report-cards.",
    expected: "Defaults cleanly to parent's first/linked child or returns 200 empty array with child roster metadata.",
    actual: "parent/examinations returns 200 without a students array; parent/report-cards returns HTTP 400 VALIDATION_ERROR: 'Invalid input: expected string, received null' (causing WF-4 assertion failure).",
    screenshot: "N/A (API response error)",
    evidence: "task-1042.log; task-1090.log; tests/e2e/audit/phase5-cross-role.spec.ts",
    rootCause: "Zod query schema requires non-null string studentId when searchParams.get('studentId') passes null.",
    fix: "Accept optional nullable studentId in query parser, auto-resolve linked child ID(s) for parent session, and return 200 structured response.",
    status: "Open",
  },
  {
    id: "BUG-013",
    title: "Document studio endpoints lack consistent GET/SAMPLE support & payslips hits cold compile >45s timeout",
    severity: "P2",
    priority: "P2 — Medium",
    affectedRole: "SCHOOL_ADMIN, STUDENT, HR_MANAGER",
    affectedModule: "11. Documents & Print Templates",
    route: "/api/v1/school/students/[id]/id-card, /self-service/student/id-card/pdf, /students/id-cards/export, /certificates/export, /portal/payroll/payslips",
    browser: "Chromium 1259 / API",
    viewport: "1280x720",
    preconditions: "Seeded Sunrise Public School QA student & document templates.",
    repro: "1. Run phase8-documents.spec.ts [DOC-UI] and [PDF-EXPORTS].",
    expected: "Sample & student ID/certificate previews succeed cleanly with PDF output and Document UI pages render <45s.",
    actual: "Library barcodes (3,823 B A4) and Partner ID card (11,673 B) PDFs passed; however GET student id-card returned 405 (POST-only), self-service student/id-card/pdf returned 404 without pre-issued row, id-cards/export & certificates/export SAMPLE payloads returned 400, and /portal/payroll/payslips exceeded 45s timeout in [DOC-UI].",
    screenshot: "N/A (Phase 8 JSON + task-1042 log)",
    evidence: "qa-reports/documents/phase8-document-audit.json; task-1042.log; task-1080.log",
    rootCause: "Strict schema requirement on batch export endpoints rejects minimal SAMPLE requests; self-service ID card route expects prior batch issuance; cold Next dev compile slowed payslip SSR page.",
    fix: "Support explicit sample preview payloads cleanly, align API contracts with documented UI flows, and verify production compile latency for /portal/payroll/payslips.",
    status: "Open",
  },
  {
    id: "BUG-014",
    title: "SCHOOL_OWNER receives HTTP 403 FORBIDDEN on Library, Transport, Inventory, Assets & Front Office APIs",
    severity: "P2",
    priority: "P2 — Medium",
    affectedRole: "SCHOOL_OWNER",
    affectedModule: "08. Library, 09. Transport, 19. Operations Suite",
    route: "/api/v1/school/library/{overview,books}, /transport/{vehicles,routes}, /inventory/items, /assets, /front-office",
    browser: "Chromium 1259",
    viewport: "1280x720",
    preconditions: "Authenticated SCHOOL_OWNER session verifying Phase 4 module APIs.",
    repro: "1. Sign in as SCHOOL_OWNER. 2. Visit /portal/library, /portal/transport, /portal/front-office (200) and call corresponding module GET APIs.",
    expected: "School Owner role either has full read access across owned school operations OR UI pages consistently gate unpermitted modules cleanly.",
    actual: "7 operations/library/transport API endpoints return HTTP 403 FORBIDDEN while the UI routes return HTTP 200 (with /portal/front-office rendering an inline 'Access restricted' state).",
    screenshot: "qa-reports/screenshots/phase4/19-operations-suite-4--portal-front-office.png",
    evidence: "qa-reports/module-reports/by-module/{08-library,09-transport,19-operations-suite}.json",
    rootCause: "SCHOOL_OWNER permission template in role-registry.ts omits operational module view grants assigned to specialist manager roles.",
    fix: "Confirm intended product specification for SCHOOL_OWNER vs specialist roles and synchronize permission grants + UI sidebar visibility.",
    status: "Open",
  },
  {
    id: "BUG-015",
    title: "PATCH /api/v1/school/departments/[id] returns HTTP 400 in CRUD verification",
    severity: "P2",
    priority: "P2 — Medium",
    affectedRole: "SCHOOL_ADMIN, HR_MANAGER",
    affectedModule: "07. HR & Payroll (Departments)",
    route: "PATCH /api/v1/school/departments/[id]",
    browser: "Chromium 1259",
    viewport: "1280x720",
    preconditions: "Valid department record newly created via UI/API on Sunrise Public School.",
    repro: "1. Execute [ROLE-CRUD-FORMS] in phase3-roles.spec.ts: create department then PATCH { name: updatedName }.",
    expected: "Valid partial update payload updates department name and returns HTTP 200.",
    actual: "PATCH /api/v1/school/departments/${deptId} returned HTTP 400 Bad Request, failing assertion at phase3-roles.spec.ts:235.",
    screenshot: "N/A (Playwright failure trace in task-772)",
    evidence: "task-772.log; tests/e2e/audit/phase3-roles.spec.ts:235",
    rootCause: "Department update schema likely requires additional mandatory fields (e.g., code/status) or rejects partial PATCH payloads cleanly.",
    fix: "Make non-modified fields truly optional in department PATCH Zod validator and document API contract.",
    status: "Open",
  },
  {
    id: "BUG-016",
    title: "Three DB RLS Vitest isolation suites fail on Docker bridge Postgres due to strict 127.0.0.1 check",
    severity: "P2",
    priority: "P2 — Medium",
    affectedRole: "QA / Database Automated Testing Pipeline",
    affectedModule: "Phase 9 Database & RLS Test Harness",
    route: "packages/database/src/test-support/isolated-fixtures.ts:28-30",
    browser: "N/A (Vitest + PostgreSQL 17 Docker)",
    viewport: "N/A",
    preconditions: "Isolated PostgreSQL 17 running in Docker bridge network (inet_server_addr() = 172.30.250.2) bound to localhost:55433.",
    repro: "1. Run pnpm exec vitest run --config vitest.database.config.ts against isolated Docker arclivo_qa DB.",
    expected: "Safety assertion permits local Docker loopback/bridge QA database arclivo_qa cleanly.",
    actual: "mobile-isolation.test.ts, portal-dashboard-isolation.test.ts, and website-isolation.test.ts fail because isolated-fixtures.ts hardcodes inet_server_addr() === '127.0.0.1'.",
    screenshot: "N/A (Vitest JSON output)",
    evidence: "qa-reports/vitest/vitest.database.json; packages/database/src/test-support/isolated-fixtures.ts:28-30",
    rootCause: "Postgres reports container eth0 IP (172.30.x.x) inside Docker rather than host mapped loopback IP.",
    fix: "Validate safety via database name/marker ('arclivo_qa') and local RFC1918/loopback host allowlist rather than exact server socket string === '127.0.0.1'.",
    status: "Open",
  },
  {
    id: "BUG-017",
    title: "Deactivated platform roles still referenced by legacy QA seed & environment helper scripts",
    severity: "P2",
    priority: "P2 — Medium",
    affectedRole: "Platform QA Operators",
    affectedModule: "Platform Auth & Role Documentation",
    route: ".env.test.platform-accounts, scripts/qa/phase15-platform-roles.mjs, create-local-platform-role-demos.ts",
    browser: "N/A",
    viewport: "N/A",
    preconditions: "Repository state post migration 20270504000100_company_admin_foundation.",
    repro: "1. Compare database roles table (is_active=false for 4 roles) against platform demo scripts.",
    expected: "Seed and documentation scripts match only the 2 active platform roles (SUPER_ADMIN, SALES_EXECUTIVE).",
    actual: "Legacy scripts still reference PLATFORM_ADMIN, BILLING_MANAGER, SUPPORT_EXECUTIVE, WEBSITE_DESIGNER which fail login with 401 (verified in [ROLE-LEGACY-CHECK]).",
    screenshot: "N/A",
    evidence: "qa-reports/ROLE-INVENTORY.md; task-772.log ([ROLE-LEGACY-CHECK])",
    rootCause: "Company admin consolidation deactivated 4 roles in DB/registry without pruning old dev/QA demo scripts.",
    fix: "Archive or update legacy platform demo scripts to reflect active 2-role platform architecture.",
    status: "Open",
  },
  {
    id: "BUG-018",
    title: "Horizontal overflow (9px/4px) & right-edge button/badge clipping on /portal/examinations at 1024x768",
    severity: "P2",
    priority: "P2 — Medium",
    affectedRole: "EXAMINATION_CONTROLLER, SCHOOL_ADMIN, PRINCIPAL",
    affectedModule: "05. Examination",
    route: "/portal/examinations",
    browser: "Chromium, Firefox, WebKit",
    viewport: "1024x768",
    preconditions: "Authenticated user opening Examinations command center at tablet/small-desktop 1024px width with sidebar open.",
    repro: "1. Load /portal/examinations at 1024x768 across Chromium/Firefox/WebKit. 2. Measure documentElement.scrollWidth vs clientWidth and inspect hero header.",
    expected: "Zero horizontal overflow and full visibility of action buttons and status badges.",
    actual: "9px overflow in Chromium/WebKit (4px in Firefox); visual screenshot shows right edge of 'Quick Workspaces' / 'Create Examination Wizard' clipped and 'SCHEDULE PUBLISHED' status badge wrapping vertically.",
    screenshot: "qa-reports/screenshots/responsive/chromium-1024x768-auth--portal-examinations.png",
    evidence: "qa-reports/playwright/phase7-responsive-{chromium,firefox,webkit}.json",
    rootCause: "Fixed min-width or non-wrapping flex action cluster inside Examinations command center exceeding remaining panel width with expanded 1024px portal sidebar.",
    fix: "Add flex-wrap / min-w-0 responsive stacking on command-center action bar at md/lg breakpoints.",
    status: "Open",
  },
  {
    id: "BUG-019",
    title: "/pricing segmented tab wraps mid-word ('Comprehensiv / e') & overlaps controls at mobile/tablet widths",
    severity: "P2",
    priority: "P2 — Medium",
    affectedRole: "Anonymous Public Visitor",
    affectedModule: "15. Public Marketing Website",
    route: "/pricing",
    browser: "Chromium, Firefox, WebKit",
    viewport: "320x568, 414x896, 768x1024",
    preconditions: "Anonymous user visiting /pricing at narrow widths.",
    repro: "1. Render /pricing at 320x568, 414x896, 768x1024. 2. Inspect module comparison segmented switch.",
    expected: "Clean multi-column or horizontally scrollable tab pills without breaking words mid-character or overlapping.",
    actual: "'Comprehensive' splits mid-word across lines ('Comprehensiv / e') at 320x568 and DOM geometry reports 1 overlapping interactive control check at 320x568, 414x896, and 768x1024.",
    screenshot: "qa-reports/screenshots/responsive/chromium-320x568-pub--pricing.png",
    evidence: "qa-reports/playwright/phase7-responsive-{chromium,firefox,webkit}.json",
    rootCause: "Fixed grid columns without whitespace-nowrap / horizontal scroll container on 3-option tier segmented toggle.",
    fix: "Use stack/grid-cols-1 or horizontal overflow-x-auto tab strip on narrow screens (<640px).",
    status: "Open",
  },
  {
    id: "BUG-020",
    title: "Serious WCAG 2.1 AA contrast & accessible label mismatches across authenticated portal shells",
    severity: "P2",
    priority: "P2 — Medium",
    affectedRole: "All Authenticated Portal, Student, Admin, Partner Users",
    affectedModule: "Shared UI Shells & Accessibility",
    route: "/portal/dashboard, /portal/students, /portal/finance, /portal/examinations, /portal/student, /portal/student/attendance, /admin, /partner",
    browser: "Chromium 1259 (@axe-core/playwright 4.14.1)",
    viewport: "1280x720",
    preconditions: "Authenticated sessions across portal/self-service/admin/partner shells.",
    repro: "1. Run automated axe-core WCAG 2.0/2.1 A/AA audit across all 13 routes.",
    expected: "Zero critical/serious axe-core violations across authenticated portals matching public marketing (0 violations).",
    actual: "Public 5 routes had 0 violations, but all 8 authenticated routes had 1-2 serious rule violations: color-contrast (22 nodes on /portal/dashboard, 6 on /admin, 4 on /portal/examinations, 3 on students & finance, 1 on /portal/student) and label-content-name-mismatch (14 nodes on /portal/student/attendance, 2-3 elsewhere).",
    screenshot: "N/A (axe-core JSON report)",
    evidence: "qa-reports/accessibility/axe-audit-results.json",
    rootCause: "Muted badge/secondary text tokens fail 4.5:1 AA contrast on light surfaces and nav/filter controls define aria-label values overriding or mismatching visible text.",
    fix: "Darken muted status/badge text tokens for >=4.5:1 contrast and align aria-label text to start with visible button/link labels.",
    status: "Open",
  },
  {
    id: "BUG-021",
    title: "Intermittent SSR stream error & pg concurrent client.query() deprecation warning",
    severity: "P2",
    priority: "P2 — Medium",
    affectedRole: "TRANSPORT_MANAGER, INVENTORY_MANAGER (high concurrency/nav bursts)",
    affectedModule: "Server SSR Streaming / Database Connection Layer",
    route: "/portal/transport, /portal/inventory, server runtime logs",
    browser: "Chromium 1259",
    viewport: "1280x720",
    preconditions: "Rapid sequential role testing & background data fetching against PostgreSQL.",
    repro: "1. Inspect Next runtime task-748.log & INVENTORY_MANAGER/TRANSPORT_MANAGER role logs.",
    expected: "Clean serialized async pg queries without deprecation warnings, stream errors, or worker resets.",
    actual: "INVENTORY_MANAGER logged pg DeprecationWarning: Calling client.query() when client is already executing a query; TRANSPORT_MANAGER hit net::ERR_CONNECTION_RESET during logout after dev worker auto-restart; task-748.log recorded Error: The destination stream errored while writing data (digest 690530478).",
    screenshot: "qa-reports/screenshots/roles/transport_manager-home.png",
    evidence: "qa-reports/role-reports/by-role/INVENTORY_MANAGER.json; TRANSPORT_MANAGER.json; task-748.log",
    rootCause: "Promise.all() issuing concurrent queries on the same single transaction PgClient (instead of sequential awaits under RLS wrapper) plus aborted client socket during SSR streaming.",
    fix: "Replace concurrent Promise.all() queries sharing one transactional pg client with sequential awaits inside runWithTenantTransaction.",
    status: "Open",
  },
  {
    id: "BUG-022",
    title: "Unscoped /download-app page and /api/v1/public/school-app return HTTP 404",
    severity: "P3",
    priority: "P3 — Low",
    affectedRole: "Anonymous / Prospective School App Downloader",
    affectedModule: "14. Application Management",
    route: "/download-app, GET /api/v1/public/school-app",
    browser: "Chromium 1259",
    viewport: "1280x720",
    preconditions: "Accessing public app download URL on platform root without tenant slug or published release.",
    repro: "1. Visit /download-app. 2. Request GET /api/v1/public/school-app.",
    expected: "Displays clean guidance/store-directory or tenant selector message instead of hard 404 page when accessed on main marketing host.",
    actual: "Both /download-app and /api/v1/public/school-app return HTTP 404 (APPLICATION_UNAVAILABLE).",
    screenshot: "qa-reports/screenshots/phase4/14-app-management-1--download-app.png",
    evidence: "qa-reports/module-reports/by-module/14-app-management.json",
    rootCause: "Tenant-scoped public mobile release lookup requires school host/slug header and has no generic fallback view on root domain.",
    fix: "Provide a school lookup / branded informational landing fallback on root host /download-app instead of generic 404.",
    status: "Open",
  },
  {
    id: "BUG-023",
    title: "Mobile breadcrumb <24px touch target on /features & floating widget DOM overlap on / and /features",
    severity: "P3",
    priority: "P3 — Low",
    affectedRole: "Mobile & Tablet Public Visitors",
    affectedModule: "15. Public Marketing Website",
    route: "/features, /",
    browser: "Chromium, Firefox, WebKit",
    viewport: "320x568-1920x1080 (/features); 360x800 & 1024x768 (/)",
    preconditions: "Rendering public marketing routes under automated geometry verification.",
    repro: "1. Run phase7-responsive.spec.ts across 11 viewports x 3 engines.",
    expected: "All mobile interactive touch targets >=24px height/tap box, zero overlapping control rects, zero clipped text spans.",
    actual: "/features reported smallTouchTargetsCount=1 on 320x568-414x896, clippedTextsCount=1 across all 11 viewports, and overlappingButtonsCount=2 at 768x1024; / reported overlappingButtonsCount=1 at 360x800 and 1024x768 across all 3 engines.",
    screenshot: "qa-reports/screenshots/responsive/chromium-320x568-pub--features.png",
    evidence: "qa-reports/playwright/phase7-responsive-{chromium,firefox,webkit}.json; chromium-360x800-pub-home.png",
    rootCause: "Compact inline breadcrumb anchor padding on mobile and fixed floating UI overlay intersecting button bounding boxes.",
    fix: "Increase mobile breadcrumb tap padding to min 24-44px hit box and adjust floating helper z-index/safe inset margins.",
    status: "Open",
  },
  {
    id: "BUG-024",
    title: "Unauthenticated /portal/dashboard renders sign-in prompt in place without redirecting URL to /login",
    severity: "P3",
    priority: "P3 — Low",
    affectedRole: "Session-Expired Portal Users",
    affectedModule: "Authentication / Session Handling",
    route: "/portal/dashboard (unauthenticated), /login SEO metadata",
    browser: "Chromium 1259",
    viewport: "1280x720",
    preconditions: "Fresh browser context with cleared session cookies navigating directly to /portal/dashboard.",
    repro: "1. Open /portal/dashboard without session cookie (REL-04-EXPIRED-SESSION).",
    expected: "Redirects browser URL cleanly to /login?next=/portal/dashboard (or consistent auth redirect); zero data exposure.",
    actual: "Data is securely protected (no leak), but URL stays at http://127.0.0.1:3001/portal/dashboard rendering inline sign-in card instead of URL redirect to /login. Also Lighthouse SEO scores 58 on /login.",
    screenshot: "qa-reports/screenshots/phase13/rel-expired-session.png",
    evidence: "qa-reports/playwright/phase13-reliability-results.json; qa-reports/lighthouse/phase12-lighthouse-summary.json",
    rootCause: "Server component returns sign-in prompt component directly in layout instead of Next redirect('/login').",
    fix: "Optionally redirect unauthenticated protected portal entry to /login?next=... for consistent UX bookmarking & analytics.",
    status: "Open",
  },
  {
    id: "BUG-025",
    title: "Stale docs/qa/ROUTE_INVENTORY.md count (1,767 vs 1,847 live) & k6 psql helper auth mismatch",
    severity: "P3",
    priority: "P3 — Low",
    affectedRole: "QA Maintainers",
    affectedModule: "QA Documentation & Local Tooling",
    route: "docs/qa/ROUTE_INVENTORY.md, scripts/qa/audit-phase11-k6.mjs",
    browser: "N/A",
    viewport: "N/A",
    preconditions: "Comparing historical repo QA documentation with live route scanner.",
    repro: "1. Compare docs/qa/ROUTE_INVENTORY.md against qa-reports/ROUTE-INVENTORY.md generated in Phase 1. 2. Observe pgActiveConns: null in k6 JSON.",
    expected: "Repo docs stay current with actual routes; QA script reads DB connection stats via QA bootstrap role.",
    actual: "Existing docs report 1,767 routes while live repo has 1,847 routes (+80 delta); audit-phase11-k6.mjs logged pgActiveConns: null because psql used default 'postgres' role instead of 'arclivo_qa_bootstrap'.",
    screenshot: "N/A",
    evidence: "qa-reports/ROUTE-INVENTORY.md; qa-reports/k6/phase11-k6-summary.json",
    rootCause: "Static markdown doc not regenerated on recent feature commits; k6 monitor helper assumed postgres superuser name.",
    fix: "Automate ROUTE_INVENTORY generation in CI and read PGUSER from .env.test.qa in k6 monitor.",
    status: "Open",
  },
];

const sevCount = {
  P0: BUGS.filter((b) => b.severity === "P0").length,
  P1: BUGS.filter((b) => b.severity === "P1").length,
  P2: BUGS.filter((b) => b.severity === "P2").length,
  P3: BUGS.filter((b) => b.severity === "P3").length,
};

// Aggregate Vitest totals cleanly
const vtTotals = vitestFilesMeta.reduce(
  (a, x) => ({
    filesTotal: a.filesTotal + x.totalFiles,
    filesPassed: a.filesPassed + x.passedFiles,
    filesFailed: a.filesFailed + x.failedFiles,
    filesSkipped: a.filesSkipped + x.skippedFiles,
    testsTotal: a.testsTotal + x.totalTests,
    testsPassed: a.testsPassed + x.passedTests,
    testsFailed: a.testsFailed + x.failedTests,
    testsSkipped: a.testsSkipped + x.skippedTests,
  }),
  {
    filesTotal: 0,
    filesPassed: 0,
    filesFailed: 0,
    filesSkipped: 0,
    testsTotal: 0,
    testsPassed: 0,
    testsFailed: 0,
    testsSkipped: 0,
  }
);

const p7Stats = p7Engines.map((eng) => {
  const res = eng.results || [];
  return {
    browser: eng.browser,
    total: res.length,
    clean: res.filter(
      (x) =>
        (x.defects || []).length === 0 &&
        x.horizontalOverflowPx === 0 &&
        x.brokenImagesCount === 0 &&
        x.clippedTextsCount === 0
    ).length,
    withIssues: res.filter(
      (x) =>
        (x.defects || []).length > 0 ||
        x.horizontalOverflowPx > 0 ||
        x.brokenImagesCount > 0 ||
        x.clippedTextsCount > 0
    ).length,
    overflows: res.filter((x) => x.horizontalOverflowPx > 0).length,
    clipped: res.filter((x) => x.clippedTextsCount > 0).length,
    overlaps: res.filter((x) => x.overlappingButtonsCount > 0).length,
    smallTouch: res.filter((x) => x.smallTouchTargetsCount > 0).length,
    brokenImg: res.filter((x) => x.brokenImagesCount > 0).length,
  };
});

// ---------------------------------------------------------------------------
// 3. Report 05: BUG-REGISTER.csv (and bug-register/BUG-REGISTER.csv)
// ---------------------------------------------------------------------------
const csvHeaders = [
  "Bug ID",
  "Bug title",
  "Severity",
  "Priority",
  "Affected role",
  "Affected module",
  "Page URL or route",
  "Browser",
  "Viewport",
  "Preconditions",
  "Reproduction steps",
  "Expected result",
  "Actual result",
  "Screenshot reference",
  "Available error evidence",
  "Suspected root cause",
  "Recommended fix",
  "Current status",
];
const csvRows = [
  csvHeaders.map(csvEscape).join(","),
  ...BUGS.map((b) =>
    [
      b.id,
      b.title,
      b.severity,
      b.priority,
      b.affectedRole,
      b.affectedModule,
      b.route,
      b.browser,
      b.viewport,
      b.preconditions,
      b.repro,
      b.expected,
      b.actual,
      b.screenshot,
      b.evidence,
      b.rootCause,
      b.fix,
      b.status,
    ]
      .map(csvEscape)
      .join(",")
  ),
].join("\n");
writeReport("05. BUG-REGISTER.csv", csvRows);
writeReport("bug-register/BUG-REGISTER.csv", csvRows);

// ---------------------------------------------------------------------------
// 4. Report 01: EXECUTIVE-SUMMARY.md (and executive-summary/EXECUTIVE-SUMMARY.md)
// ---------------------------------------------------------------------------
const nowIso = new Date().toISOString();
const execMd = `# 01. EXECUTIVE SUMMARY — Arclivo School Cloud QA Audit

**Generated**: ${nowIso}
**Target Application**: Arclivo School Cloud (Multi-Tenant School ERP SaaS)
**Technology Stack (Verified)**: Next.js 16.5.1 (App Router) + React 19 + TypeScript + Tailwind CSS 4 + PostgreSQL 17 + Prisma 7.10.1 (RLS) + Redis 7 + BullMQ + Expo 58 (pnpm workspace)
**QA Environment**: Isolated local \`arclivo_qa\` PostgreSQL (\`127.0.0.1:55433\`), isolated Redis DB 15 (\`127.0.0.1:56380\`), QA web runtime \`http://127.0.0.1:3001\` (Next dev server with 6 GB heap fallback due to BUG-002 production TypeScript OOM)
**Final Launch Verdict**: **\`NOT READY FOR LAUNCH\`**

---

## 1. Audit Scorecard at a Glance

| Dimension | Discovered | Executed / Checked | Passed | Failed / With Defects | Blocked / Skipped | Pass / Coverage Rate |
|---|---|---|---|---|---|---|
| **Active Roles (Phase 3)** | 28 active (+4 legacy DB inactive) | 28 active (+4 legacy check = 30 specs) | 21 active specs + 1 legacy check = 22 specs (20 active clean runtime) | 7 active roles + 1 CRUD spec = 8 specs (SUPER_ADMIN also logged DB SQL 42703 caught error) | 0 | **73.33%** specs pass (22/30); **71.43%** runtime-clean roles (20/28) |
| **ERP Modules (Phase 4)** | 20 (15 core + 5 extra) | 20 (85 UI routes, 44 APIs) | 15 modules PASS (84/85 routes 200, 36/44 APIs ok) | 1 FAIL (Website Builder hydration), 4 PARTIAL_DEFECT (403/404) | 0 | **75.00%** full module pass (15/20) |
| **Cross-Role E2E (Phase 5)** | 6 workflows (WF-1..WF-6) | 6 workflows | 5 spec PASS (4 end-to-end clean: WF-2, WF-3, WF-5, WF-6; WF-1 passed assertions with attendance POST 404 sub-step) | 1 FAIL (WF-4 Parent report-card 400 VALIDATION_ERROR) | 0 | **83.33%** spec pass (5/6); **66.67%** strict defect-free (4/6) |
| **TestSprite AI (Phase 6)** | Official CLI installed | Doctor check only | 0 | 0 | **BLOCKED** | Blocked (\`TESTSPRITE_API_KEY\` missing; Mandatory Rules 17-18 forbid external upload/paid credits) |
| **Responsive & Cross-Browser (Phase 7)** | 11 viewports x 8 routes x 3 browsers | 264 checks | 213 clean DOM checks (71/88 per engine) | 51 flagged checks across 4 routes (\`/features\`, \`/pricing\`, \`/\`, \`/portal/examinations\`) | 0 | **80.68%** clean checks (213/264) |
| **Documents & PDFs (Phase 8)** | 10 ID templates + 12 Certs + Barcodes + Payslips + Partner ID | 22 Vitest + 6 Live Endpoints + Document UI | 2/2 generated PDF files valid (Library Barcodes 3,823 B, Partner ID 11,673 B); 4/4 Vitest doc tests pass | 3 endpoints returned 400/404/405; \`/portal/payroll/payslips\` UI cold-compile >45s timeout | 1 empty reportCard fixture row prior to generation | Unit templates **100%** (4/4); Live PDF sample/student routes **PARTIAL** |
| **Vitest Unit/API/DB/Mobile (Phase 9)** | 11 test config runs (incl. 1 new critical QA suite) | ${vtTotals.filesTotal} file executions (${vtTotals.testsTotal} assertions) | ${vtTotals.filesPassed} files (${vtTotals.testsPassed} tests) | ${vtTotals.filesFailed} files (\`vitest.database\`: Docker IP guard), ${vtTotals.testsFailed} test failures | ${vtTotals.filesSkipped} skipped files (${vtTotals.testsSkipped} skipped tests) | Main V8 Line Coverage: **${coverage.lines.pct}%** (${coverage.lines.covered}/${coverage.lines.total}); Tests pass rate: **${pct(vtTotals.testsPassed, vtTotals.testsTotal)}** |
| **Defensive Security (Phase 10)** | Static + Live Auth + ZAP Safe Mode | 52 URLs in ZAP Host + Header/Cookie/DB/RBAC probes | 57 ZAP PASS, 0 FAIL-NEW; 130/130 argon2id; 404 cross-tenant isolation; 7/7 security Vitest | Missing 6 security HTTP headers + \`X-Powered-By\` exposed (11 ZAP WARN-NEW); \`archived_at\` SQL leak trace; prod sandbox guard | Active exploitation skipped by rule | **DEFENSIVE PASS WITH P1 REMEDIATIONS** |
| **Performance k6 (Phase 11)** | 5 staged loads (5-100 VUs) | Stages 1-5 executed | Stages 1-4 (5-50 VUs) 0% HTTP error rate, 100% checks | **p95 = 5.75s-8.26s** (vs 500 ms provisional target); Stage 5 (100 VUs) **96.52% failed** + worker crash/restart | Production bundle benchmarking blocked by BUG-002 | **FAIL** on capacity (100 VUs) & latency (dev runtime) |
| **Lighthouse & Axe (Phase 12)** | 6 Lighthouse + 13 Axe routes | 6 LH + 13 Axe executed | Public 5/5 routes **0 Axe violations**; LH A11y **100/100** on all 6 routes | 8 authenticated routes had 1-2 serious Axe rules (\`color-contrast\`, \`label-content-name-mismatch\`); LH Dev Perf 41-89 | True prod-bundle LH blocked by BUG-002 | Public A11y **100%**; Portal A11y **SERIOUS GAPS** |
| **Reliability (Phase 13)** | 7 chaos/resilience cases | 6 actively exercised | 5 PASS (500 API mock, offline recovery, 2.5s slow API, empty form validation, multi-tab refresh) | 1 minor UX DEFECT (expired session on \`/portal/dashboard\` renders inline sign-in card instead of URL redirect to \`/login\`) | 1 (\`REL-06-IDEMPOTENT-CHECKOUT\` skipped cleanly when no unpaid fixture invoice rendered) | **83.33%** executed reliability cases clean (5/6) |

---

## 2. Unique Bug Summary (Deduplicated Across All 15 Phases)

- **P0 — Critical**: **${sevCount.P0}** (\`BUG-001\` \`/portal/settings/users\` HTTP 500 & null \`.displayName\` client crash; \`BUG-002\` Next.js production build TypeScript V8 heap OOM >6 GB; \`BUG-003\` Server worker crash / 96.52% failure at 100 VUs k6 load)
- **P1 — High**: **${sevCount.P1}** (\`BUG-004\` Inventory workspace HTTP 500 across 3 roles; \`BUG-005\` Procurement requisitions/returns HTTP 500; \`BUG-006\` Asset work-orders HTTP 500; \`BUG-007\` \`/admin/system\` SQL \`42703 column archived_at does not exist\`; \`BUG-008\` Missing \`lms\`/\`communication\`/\`analytics\` rows in \`feature_definitions\`; \`BUG-009\` Missing defensive HTTP headers + \`X-Powered-By\` leak; \`BUG-010\` \`gateway.service.ts\` blocks TEST-mode sandbox in \`NODE_ENV=production\`; \`BUG-011\` Website Builder locale date React hydration mismatch)
- **P2 — Medium**: **${sevCount.P2}** (\`BUG-012\` Parent report-cards \`400 VALIDATION_ERROR\` without \`studentId\`; \`BUG-013\` Doc studio SAMPLE export 400 / GET 405 / payslip timeout; \`BUG-014\` \`SCHOOL_OWNER\` \`403\` on Library/Transport/Operations APIs; \`BUG-015\` Department PATCH \`400\`; \`BUG-016\` DB isolation fixture strict \`127.0.0.1\` host check fails in Docker; \`BUG-017\` Stale deactivated role scripts; \`BUG-018\` \`/portal/examinations\` 1024x768 9px overflow & clipped CTA; \`BUG-019\` \`/pricing\` tab mid-word wrap & overlap; \`BUG-020\` Axe \`color-contrast\` & \`label-content-name-mismatch\` across portal shells; \`BUG-021\` \`pg\` concurrent \`client.query()\` warning & intermittent SSR stream error)
- **P3 — Low**: **${sevCount.P3}** (\`BUG-022\` Unscoped \`/download-app\` 404; \`BUG-023\` Mobile breadcrumb <24px touch target & floating overlap; \`BUG-024\` Unauth \`/portal/dashboard\` URL non-redirect; \`BUG-025\` Stale static route inventory doc & k6 \`psql\` user)
- **Total Unique Verified Bugs**: **${BUGS.length}**

---

## 3. Top Blockers Preventing Launch

1. **Broken Admin User Governance (\`BUG-001\`)**: School Admins cannot open \`/portal/settings/users\` without hitting HTTP 500 + fatal client crash.
2. **Production Build Fails on TypeScript OOM (\`BUG-002\`)**: CI/CD cannot run standard \`next build\` cleanly within 6 GB V8 heap due to 745-model + 1,847-route single-graph typechecking.
3. **500 Internal Server Errors Across Operations Suite (\`BUG-004\`, \`BUG-005\`, \`BUG-006\`)**: Inventory, Procurement, and Asset work-orders APIs fail 500 out of the box for their primary operational roles.
4. **Platform Control SQL Schema Drift (\`BUG-007\`)**: Super Admin \`/admin/system\` throws raw PostgreSQL error \`42703\` (\`column "archived_at" does not exist\`).
5. **Security Header Hardening & Sandbox Guard (\`BUG-009\`, \`BUG-010\`)**: Missing CSP/XFO/nosniff/Permissions-Policy and exposed \`X-Powered-By\`.

---

## 4. Complete Deliverable Index

- [01. EXECUTIVE-SUMMARY.md](file:///C:/Users/i-Windows/Documents/BOT/qa-reports/01.%20EXECUTIVE-SUMMARY.md)
- [02. COMPLETE-TEST-REPORT.html](file:///C:/Users/i-Windows/Documents/BOT/qa-reports/02.%20COMPLETE-TEST-REPORT.html)
- [03. ROLE-WISE-REPORT.md](file:///C:/Users/i-Windows/Documents/BOT/qa-reports/03.%20ROLE-WISE-REPORT.md)
- [04. MODULE-WISE-REPORT.md](file:///C:/Users/i-Windows/Documents/BOT/qa-reports/04.%20MODULE-WISE-REPORT.md)
- [05. BUG-REGISTER.csv](file:///C:/Users/i-Windows/Documents/BOT/qa-reports/05.%20BUG-REGISTER.csv)
- [06. VISUAL-ISSUES.md](file:///C:/Users/i-Windows/Documents/BOT/qa-reports/06.%20VISUAL-ISSUES.md)
- [07. PERFORMANCE-REPORT.md](file:///C:/Users/i-Windows/Documents/BOT/qa-reports/07.%20PERFORMANCE-REPORT.md)
- [08. SECURITY-REVIEW.md](file:///C:/Users/i-Windows/Documents/BOT/qa-reports/08.%20SECURITY-REVIEW.md)
- [09. DATABASE-REPORT.md](file:///C:/Users/i-Windows/Documents/BOT/qa-reports/09.%20DATABASE-REPORT.md)
- [10. ACCESSIBILITY-REPORT.md](file:///C:/Users/i-Windows/Documents/BOT/qa-reports/10.%20ACCESSIBILITY-REPORT.md)
- [11. UNTESTED-FEATURES.md](file:///C:/Users/i-Windows/Documents/BOT/qa-reports/11.%20UNTESTED-FEATURES.md)
- [12. BLOCKED-TESTS.md](file:///C:/Users/i-Windows/Documents/BOT/qa-reports/12.%20BLOCKED-TESTS.md)
- [13. LAUNCH-READINESS.md](file:///C:/Users/i-Windows/Documents/BOT/qa-reports/13.%20LAUNCH-READINESS.md)
- [14. RECOMMENDED-FIX-PLAN.md](file:///C:/Users/i-Windows/Documents/BOT/qa-reports/14.%20RECOMMENDED-FIX-PLAN.md)
`;
writeReport("01. EXECUTIVE-SUMMARY.md", execMd);
writeReport("executive-summary/EXECUTIVE-SUMMARY.md", execMd);

// ---------------------------------------------------------------------------
// 5. Report 03: ROLE-WISE-REPORT.md
// ---------------------------------------------------------------------------
const roleRowsMd = roleRecords
  .map((r) => {
    const okCount = r.visited.filter((v) => v.status === 200).length;
    const totalCount = r.visited.length;
    const hasErr =
      !r.loginOk ||
      !r.reloadOk ||
      !r.navBackOk ||
      !r.logoutOk ||
      r.pageErrors.length > 0 ||
      r.serverErrors.length > 0 ||
      okCount !== totalCount;
    let status = "PASS";
    if (hasErr) status = "FAIL";
    else if (r.consoleErrors.length > 0) status = "PASS_WITH_CAUGHT_CONSOLE_ERROR";
    const errSummary =
      [
        r.pageErrors.length ? `pageErrors=${r.pageErrors.length}` : null,
        r.serverErrors.length ? `server5xx=${r.serverErrors.length}` : null,
        r.consoleErrors.length ? `console=${r.consoleErrors.length}` : null,
        !r.logoutOk ? "logoutReset" : null,
      ]
        .filter(Boolean)
        .join(", ") || "None";
    return `| \`${r.roleKey}\` | ${r.context} | \`${r.dedicatedShell}\` | ${r.loginOk ? "PASS" : "FAIL"} | ${r.reloadOk ? "PASS" : "FAIL"} | ${r.navBackOk ? "PASS" : "FAIL"} | ${r.logoutOk ? "PASS" : "FAIL"} | ${okCount}/${totalCount} HTTP 200 | ${errSummary} | **${status}** |`;
  })
  .join("\n");

const legacyRowsMd = legacyDeactivatedRoles
  .map(
    (l) =>
      `| \`${l.roleKey}\` | ${l.context} | Inactive in DB (\`is_active=false\`) | Rejected (\`401\`) | N/A | N/A | N/A | 0/0 | None | **PASS (Rejected as Designed)** |`
  )
  .join("\n");

const roleWiseMd = `# 03. ROLE-WISE REPORT — Complete RBAC & Portal Verification

**Generated**: ${nowIso}
**Source Evidence**: \`qa-reports/role-reports/by-role/*.json\`, \`task-754.log\`, \`task-772.log\`

## Summary
- **Total Roles Discovered in DB**: **32** (28 Active + 4 Deactivated Legacy Platform Roles)
- **Active Roles Verified Live in Chromium**: **28 / 28 (100%)**
- **Dedicated Portal Shells Observed**: \`PlatformAppShell\`, \`PartnerWorkspaceLayout\`, \`SchoolPortalLayout\`, \`TeacherPortalShell\`, \`StudentPortalShell\`, \`ParentPortalShell\`, \`LibrarianPortalShell\`
- **Automated Playwright Role Batch Outcome (\`phase3-roles.spec.ts\`)**: **22 passed, 8 failed** out of **30 tests** (\`task-754\`: 14 pass / 1 fail; \`task-772\`: 8 pass / 7 fail):
  - **20 Active Roles**: Clean PASS with zero HTTP 5xx, zero pageErrors, zero consoleErrors, full login/reload/back-nav/logout persistence.
  - **1 Active Role (\`SUPER_ADMIN\`)**: Playwright assertions PASS (6/6 routes HTTP 200), but browser console captured Next SSR error boundary for PostgreSQL \`42703 column "archived_at" does not exist\` on \`/admin/system\` (\`BUG-007\`).
  - **7 Active Roles Failed**: \`SCHOOL_ADMIN\` (500 + client crash on \`/portal/settings/users\`), \`ASSET_MANAGER\` (500 work-orders), \`INVENTORY_MANAGER\` (500 workspace + pg warning), \`INVENTORY_CLERK\` (500 workspace), \`PROCUREMENT_MANAGER\` (500 requisitions/returns/workspace), \`WEBSITE_MANAGER\` (React date hydration mismatch), \`TRANSPORT_MANAGER\` (transient \`ERR_CONNECTION_RESET\` at logout after dev worker restart).
  - **\`[ROLE-LEGACY-CHECK]\`**: **PASS** — all 4 deactivated platform roles cleanly rejected with \`401\`.
  - **\`[ROLE-CRUD-FORMS]\`**: **FAIL** — Department create/list & filters succeeded, but \`PATCH /api/v1/school/departments/[id]\` returned HTTP \`400\` (\`BUG-015\`).

---

## Complete Role Matrix (28 Active + 4 Deactivated Legacy Roles)

| Role Key | Context | Portal Shell | Login | Reload | Back/Fwd | Logout | Pages Visited | Error Telemetry | Verdict |
|---|---|---|---|---|---|---|---|---|---|
${roleRowsMd}
${legacyRowsMd}

## Interactive Form, Validation, Filter & Persistence Audit (\`[ROLE-CRUD-FORMS]\`)
- **Verified Clean**: Required-field empty submit blocking on \`/login\`, Student list search/filter/pagination controls, modal open/cancel flows, Student create (\`201\`) & Teacher/Admin read persistence across browser reload, Finance & Academic session dropdowns.
- **Failed Check**: \`PATCH /api/v1/school/departments/[id]\` returned HTTP \`400\` when updating only \`{ name }\` (\`phase3-roles.spec.ts:235\`, logged as \`BUG-015\`).
- **Screenshots Directory**: \`qa-reports/screenshots/roles/\` (all 28 active role home captures preserved).
`;
writeReport("03. ROLE-WISE-REPORT.md", roleWiseMd);
writeReport("role-reports/ROLE-WISE-REPORT.md", roleWiseMd);

// ---------------------------------------------------------------------------
// 6. Report 04: MODULE-WISE-REPORT.md
// ---------------------------------------------------------------------------
const modRowsMd = moduleRecords
  .map((m) => {
    const rOk = m.routesChecked.filter((r) => r.httpStatus === 200 && !r.hasRuntimeError).length;
    const rTot = m.routesChecked.length;
    const aOk = m.apiChecks.filter((a) => a.ok).length;
    const aTot = m.apiChecks.length;
    const notes = m.notes?.length ? m.notes.join("; ") : "All checked UI routes & APIs clean";
    return `| \`${m.moduleId}\` | ${m.name} | ${rOk}/${rTot} clean 200 | ${aOk}/${aTot} 2xx | **${m.status}** | ${notes} |`;
  })
  .join("\n");

const wfRowsMd = crossRoleWorkflows
  .map(
    (w) =>
      `| \`${w.id}\` | ${w.name} | ${w.execTask} | **${w.specStatus}** | **${w.functionalStatus}** | ${w.details} |`
  )
  .join("\n");

const modWiseMd = `# 04. MODULE-WISE REPORT — ERP Workflows & Feature Matrix

**Generated**: ${nowIso}
**Source Evidence**: \`qa-reports/module-reports/by-module/*.json\`, \`qa-reports/documents/phase8-document-audit.json\`, Phase 5 task logs

## Summary
- **Total ERP Modules Inspected**: **20** (15 requested core modules + 5 discovered SaaS modules: LMS, Automation, Analytics & BI, Operations Suite, Sales Partner CRM)
- **Full PASS Modules**: **15 / 20 (75.00%)**
- **PARTIAL_DEFECT Modules**: **4 / 20 (20.00%)** (\`08-library\`, \`09-transport\`, \`14-app-management\`, \`19-operations-suite\`)
- **FAIL Modules**: **1 / 20 (5.00%)** (\`13-website-builder\` — React hydration mismatch \`pageerror\`)
- **UI Routes Audited in Phase 4**: **${modRoutesTotal}** (${modRoutes200} returned HTTP 200; 1 returned HTTP 404 on \`/download-app\`; 3 returned HTTP 200 with hydration crash)
- **Module APIs Audited in Phase 4**: **${modApisTotal}** (${modApisOk} returned 2xx; 7 returned \`403 FORBIDDEN\` for \`SCHOOL_OWNER\`; 1 returned \`404\`)

---

## Module Execution Table

| Module ID | Module Name | UI Routes Clean | API Health | Status | Verified Findings & Notes |
|---|---|---|---|---|---|
${modRowsMd}

---

## Missing / Disabled / Environment-Classified Features
| Category | Affected Items | Evidence |
|---|---|---|
| **Disabled by Configuration (Seed Drift)** | Subscription feature keys \`lms\`, \`communication\`, \`analytics\` absent from \`feature_definitions\` | \`BUG-008\`; direct pages still return 200 |
| **Environment-Blocked / Mocked** | Live payment gateway webhooks (Razorpay/Stripe/Cashfree), live SMTP/SMS/WhatsApp external dispatches; \`gateway.service.ts\` prod-mode sandbox check | Mandatory Rules 8 & 17; \`BUG-010\` |
| **Unimplemented / Role-Restricted Fallback** | Unscoped root \`/download-app\` (\`404\`); \`SCHOOL_OWNER\` \`403\` on Library/Transport/Inventory/Assets/Front-Office APIs | \`BUG-022\`, \`BUG-014\` |
| **Implemented with Runtime Bugs** | Website Builder hydration error; Inventory/Procurement/Assets HTTP 500s; Settings Users 500/crash | \`BUG-001\`, \`BUG-004\`..\`006\`, \`BUG-011\` |

---

## Phase 5 Cross-Role Business Workflows (WF-1 through WF-6)

| Workflow ID | Scenario | Run Log | Automated Assertion | Functional Verdict | Verified Execution Trace |
|---|---|---|---|---|---|
${wfRowsMd}
`;
writeReport("04. MODULE-WISE-REPORT.md", modWiseMd);
writeReport("module-reports/MODULE-WISE-REPORT.md", modWiseMd);

// ---------------------------------------------------------------------------
// 7. Report 06: VISUAL-ISSUES.md
// ---------------------------------------------------------------------------
const p7SummaryRows = p7Stats
  .map(
    (s) =>
      `| ${s.browser} | ${s.total} | ${s.clean} | ${s.withIssues} | ${s.overflows} | ${s.clipped} | ${s.overlaps} | ${s.smallTouch} | ${s.brokenImg} |`
  )
  .join("\n");

const docRowsMd = (p8?.documents || [])
  .map(
    (d) =>
      `| ${d.template} | \`${d.endpointOrRoute}\` | ${d.httpStatus} | \`${d.contentType}\` | ${d.bytes} B | ${d.isValidPdf ? "Yes" : "No"} | ${d.mediaBox || "—"} | **${d.status}** |`
  )
  .join("\n");

const visualMd = `# 06. VISUAL ISSUES REPORT — Responsive & Document Print Audit

**Generated**: ${nowIso}
**Viewports Tested (11)**: \`320x568\`, \`360x800\`, \`375x812\`, \`390x844\`, \`414x896\`, \`768x1024\`, \`1024x768\`, \`1280x720\`, \`1366x768\`, \`1440x900\`, \`1920x1080\`
**Routes Tested (8)**: \`/\`, \`/features\`, \`/pricing\`, \`/login\`, \`/portal/dashboard\`, \`/portal/students\`, \`/portal/finance\`, \`/portal/examinations\`
**Browsers Tested (3)**: Chromium, Firefox, WebKit (**264 total viewport-route renders**)

---

## 1. Cross-Browser Responsive Geometry Matrix (Phase 7)

| Engine | Total Checks | Completely Clean | Flagged Checks | Horizontal Overflow | Text Clipped | Control Overlap | Small Touch (<24px) | Broken Images |
|---|---|---|---|---|---|---|---|---|
${p7SummaryRows}

### Manually Inspected Visual Defects (Verified Against PNG Captures)
1. **\`BUG-018\` — \`/portal/examinations\` at \`1024x768\` (P2)**:
   - **Evidence**: \`qa-reports/screenshots/responsive/chromium-1024x768-auth--portal-examinations.png\`
   - **Observed**: \`9px\` horizontal overflow in Chromium & WebKit (\`4px\` in Firefox); right edge of header CTA ("Quick Workspaces" / "Create Examination Wizard") clips inside main pane while "SCHEDULE PUBLISHED" badge wraps awkwardly vertically.
2. **\`BUG-019\` — \`/pricing\` at \`320x568\`, \`414x896\`, \`768x1024\` (P2)**:
   - **Evidence**: \`qa-reports/screenshots/responsive/chromium-320x568-pub--pricing.png\`
   - **Observed**: Segmented toggle button label wraps mid-word as \`"Comprehensiv / e"\` at \`320x568\` and triggers adjacent control bounding overlap detection (\`overlappingButtonsCount=1\`).
3. **\`BUG-023\` — \`/features\` (all 11 widths + mobile touch targets) & \`/\` (\`360x800\`, \`1024x768\`) (P3)**:
   - **Evidence**: \`qa-reports/screenshots/responsive/chromium-320x568-pub--features.png\`, \`chromium-768x1024-pub--features.png\`, \`chromium-360x800-pub-home.png\`
   - **Observed**: Mobile breadcrumb anchor hits \`smallTouchTargetsCount=1\` (\`<24px\` height) on \`320x568\`–\`414x896\`; \`clippedTextsCount=1\` check triggered across viewports; fixed floating helper/header controls overlap slightly at \`768x1024\` (\`/features\`) and \`360x800\` / \`1024x768\` (\`/\`).
4. **Loading Indicators & Empty States**: Core portal dashboard, students, and finance tables scaled cleanly without broken images (\`0\` broken \`<img>\` elements across all \`264\` renders).

---

## 2. Phase 8 Document & PDF Visual Verification

| Template | Endpoint / Route | HTTP | Content-Type | Size | Valid \`%PDF-\` | MediaBox | Status |
|---|---|---|---|---|---|---|---|
${docRowsMd}

- **Vitest Document Studio Suite**: \`vitest.documents.config.ts\` (**1/1** passed) + \`document-studio.test.ts\` (**3/3** passed validating all **10 Student ID card templates** SVG/PNG/CR80 PDF and **12 Certificate presets + ZIP**).
- **Live PDF Artifact Inspection**:
  - \`qa-reports/documents/library-barcodes.pdf\`: \`3,823\` bytes, valid PDF, A4 portrait \`[0 0 595.275591 841.889764]\`, 1 page.
  - \`qa-reports/documents/partner-id-card.pdf\`: \`11,673\` bytes, valid PDF, CR80-scaled landscape \`[0 0 360 240]\`, 1 page.
- **Document Studio Failures (\`BUG-013\`)**:
  - \`POST /api/v1/school/students/id-cards/export\` & \`POST /api/v1/school/students/certificates/export\` with minimal \`SAMPLE\` test payloads rejected with \`400\`.
  - \`GET /api/v1/school/self-service/student/id-card/pdf\` returned \`404\` (no pre-issued ID card record in seed); \`GET /api/v1/school/students/[id]/id-card\` returned \`405\` (\`POST\` only).
  - \`[DOC-UI]\` navigation to \`/portal/payroll/payslips\` hit \`45s\` cold-compile timeout under Next dev runtime (\`task-1042\`).
`;
writeReport("06. VISUAL-ISSUES.md", visualMd);

// ---------------------------------------------------------------------------
// 8. Report 07: PERFORMANCE-REPORT.md
// ---------------------------------------------------------------------------
const k6RowsMd = (k6Summary?.stages || [])
  .map(
    (s) =>
      `| Stage (${s.vus} VUs) | ${s.exitCode} | ${s.rps} | ${s.avgMs} ms | ${s.p95Ms} ms | ${s.maxMs} ms | ${s.failedPct}% | ${s.businessCheckPct}% | ${s.beforeStats.freeMemMb} -> ${s.afterStats.freeMemMb} MB free (${s.afterStats.usedMemPct}% used) |`
  )
  .join("\n");

const lhRowsMd = (lhSummary?.results || [])
  .map(
    (r) =>
      `| \`${r.route}\` (${r.surface}) | **${r.scores.performance}** | **${r.scores.accessibility}** | **${r.scores.bestPractices}** | **${r.scores.seo}** | ${r.metrics.fcpMs} ms | ${r.metrics.lcpMs} ms | ${r.metrics.tbtMs} ms | ${r.metrics.cls.toFixed(5)} |`
  )
  .join("\n");

const perfMd = `# 07. PERFORMANCE REPORT — Grafana k6 Load & Lighthouse Audits

**Generated**: ${nowIso}
**Runtime Condition**: Measured against isolated QA runtime on \`http://127.0.0.1:3001\` (**Next.js dev server runtime with 6 GB V8 heap fallback** because \`next build\` production compilation failed with V8 heap OOM >6 GB on this 16 GB host — see \`BUG-002\`). **Results must NOT be extrapolated linearly to tuned multi-worker production Kubernetes/VM deployments without a clean \`next build\` re-run.**

---

## 1. Grafana k6 Staged Load Results (Phase 11)

**Provisional Targets**: \`p95 < 500 ms\`, Failed Requests \`< 1%\`, Business Checks \`> 99%\`.
**HTML Visual Report**: [phase11-performance-report.html](file:///C:/Users/i-Windows/Documents/BOT/qa-reports/k6/phase11-performance-report.html)

| Load Stage | k6 Exit | RPS | Avg Latency | p95 Latency | Max Latency | Failed % | Business Check % | Host RAM Before -> After |
|---|---|---|---|---|---|---|---|---|
${k6RowsMd}

### Stop Condition & Bottleneck Analysis
- **Auto-Stop Triggered**: Stage 5 (\`100 VUs\`) aborted automatically: \`failedPct=96.52%\`, \`p95=3069.52 ms\`, \`connectex: connection actively refused\`. Host memory logs confirm the QA Node worker restarted mid-stage (freeing host RAM from \`658 MB\` to \`4,860 MB\` free) and auto-recovered healthy on subsequent \`/api/health\` probe (\`serverHealthy=true\`).
- **Stages 1–4 (\`5–50 VUs\`)**: Functional reliability held at **0.00% HTTP errors / 100.00% business checks**, confirming functional endpoint stability under moderate concurrency, while **latency failed the 500 ms provisional target** (\`5,747.67 ms\` to \`8,255.99 ms\` p95) heavily impacted by unoptimized Next dev SSR mode.
- **PostgreSQL Metric Note**: \`pgActiveConns\` recorded \`null\` inside JSON due to \`BUG-025\` (\`psql -U postgres\` role mismatch in monitor helper).

---

## 2. Google Lighthouse Audits (Phase 12)

**Suggested Targets**: Performance \`90+\`, Accessibility \`95+\`, Best Practices \`90+\`, Public SEO \`90+\`.

| Route | Performance | Accessibility | Best Practices | SEO | FCP | LCP | TBT | CLS |
|---|---|---|---|---|---|---|---|---|
${lhRowsMd}

- **Findings**:
  - Layout stability (**CLS <= 0.00032**) and Best Practices (**96–100**) are already launch-grade even in dev mode.
  - Public SEO (**92** on \`/\`, \`/features\`, \`/pricing\`) meets target; \`/login\` (**58**) & \`/portal/students\` (**63**) reflect expected non-indexable/auth metadata.
  - Unminified dev bundles yielded Performance **41–89** and TBT **258–1,978 ms** — production bundle measurement remains **BLOCKED by \`BUG-002\`**.
`;
writeReport("07. PERFORMANCE-REPORT.md", perfMd);
writeReport("k6/PERFORMANCE-REPORT.md", perfMd);

// ---------------------------------------------------------------------------
// 9. Report 08: SECURITY-REVIEW.md
// ---------------------------------------------------------------------------
const headerRowsMd = (secAudit?.headerAudit || [])
  .map(
    (h) =>
      `| \`${h.path}\` | ${h.status} | ${h["content-security-policy"] || "MISSING"} | ${h["x-frame-options"] || "MISSING"} | ${h["x-content-type-options"] || "MISSING"} | ${h["referrer-policy"] || "MISSING"} | ${h["permissions-policy"] || "MISSING"} | ${h["x-powered-by"] || "None"} |`
  )
  .join("\n");

const zapRowsMd = zapHostAlerts
  .map((a) => `| \`${a.pluginid}\` | ${a.name} | ${a.riskdesc} | ${a.count} | ${a.sampleUris[0] || "—"} |`)
  .join("\n");

const secMd = `# 08. DEFENSIVE SECURITY REVIEW REPORT

**Generated**: ${nowIso}
**Scope & Guardrails**: Safe-Mode **passive review only** within isolated local QA environment (\`127.0.0.1:3001\`). **No active exploitation, brute-force, or intrusive scanning performed. This audit does NOT constitute a security certification.**

---

## 1. Security Posture Highlights (Verified Controls)

| Control Area | Verified Evidence | Status |
|---|---|---|
| **Password Hashing** | Query on \`auth_credentials\`: **130 / 130** active rows use \`argon2id\` | **PASS** |
| **Session Cookies** | \`arclivo_session\` flags: \`HttpOnly; SameSite=lax; Path=/; Max-Age=43199 (12h)\` | **PASS** (ensure \`Secure\` on HTTPS termination) |
| **Unauthenticated API Blocking** | \`/api/v1/school/students\` -> \`401\`; \`/api/v1/platform/schools\` -> \`404\`; \`/api/v1/partner/profile\` -> \`401\` | **PASS** |
| **RBAC Privilege Boundaries** | Student session querying Finance dashboard -> \`403 FORBIDDEN\` | **PASS** |
| **Cross-Tenant API Isolation** | Sunrise session querying seeded Green Valley student ID -> \`404\` (\`crossTenantLeak: false\`) | **PASS** |
| **Security Test Suite (\`vitest.security\`)** | **7/7** files, **40/40** tests passed | **PASS** |

---

## 2. Passive HTTP Header Audit (\`phase10-security-audit.json\`)

| Route | HTTP | CSP | X-Frame-Options | X-Content-Type-Options | Referrer-Policy | Permissions-Policy | X-Powered-By |
|---|---|---|---|---|---|---|---|
${headerRowsMd}

*(Note: \`binaryFileResponse\` for generated PDFs did include \`X-Content-Type-Options: nosniff\`, confirming headers are applied ad-hoc per helper rather than globally.)*

---

## 3. OWASP ZAP Passive Scan Results (Host-Header Verified)

- **Target Scanned**: \`http://host.docker.internal:3001\` rewritten via Replacer rule \`Host: 127.0.0.1:3001\` (\`52\` URLs spidered).
- **Result Summary**: **57 PASS**, **11 WARN-NEW**, **0 FAIL-NEW** (\`task-1081\`).
- **Visual Reports**: [zap-passive-host-report.html](file:///C:/Users/i-Windows/Documents/BOT/qa-reports/security-review/zap-passive-host-report.html) | [zap-passive-report.html](file:///C:/Users/i-Windows/Documents/BOT/qa-reports/security-review/zap-passive-report.html)

| ZAP Plugin ID | Alert Name | Risk (Confidence) | Instances | Sample URI |
|---|---|---|---|---|
${zapRowsMd}

---

## 4. High-Priority Security Findings & Non-Invasive Recommendations
1. **\`BUG-009\` (P1) — Missing Security Headers & Version Leakage**: Set \`poweredByHeader: false\` in \`next.config.ts\` and configure global response headers (\`Content-Security-Policy\`, \`X-Frame-Options: DENY\`, \`X-Content-Type-Options: nosniff\`, \`Referrer-Policy: strict-origin-when-cross-origin\`, \`Permissions-Policy\`, \`Strict-Transport-Security\` at edge/TLS proxy).
2. **\`BUG-007\` (P1) — Error Stack/Column Leakage in Server Component Boundary**: Fix \`system-control.service.ts\` SQL \`42703 archived_at\` crash so internal DB/Prisma structures never surface to React dev/error boundaries or logs.
3. **\`BUG-010\` (P1) — Finance Sandbox Production Guard**: Decouple TEST-mode gateway simulation from bare \`NODE_ENV === "production"\` while explicitly blocking TEST simulation when live payment keys are enabled.
4. **Cross-Tenant Test Hardening**: Expand Vitest database RLS suite to fix Docker IP guard (\`BUG-016\`) so \`mobile\`, \`portal-dashboard\`, and \`website\` isolation specs run cleanly in CI.
`;
writeReport("08. SECURITY-REVIEW.md", secMd);
writeReport("security-review/SECURITY-REVIEW.md", secMd);

// ---------------------------------------------------------------------------
// 10. Report 09: DATABASE-REPORT.md
// ---------------------------------------------------------------------------
const vtRowsMd = vitestFilesMeta
  .map(
    (v) =>
      `| \`${v.configName}\` | ${v.totalFiles} | ${v.passedFiles} | ${v.failedFiles} | ${v.skippedFiles} | ${v.totalTests} | ${v.passedTests} | ${v.failedTests} | ${v.skippedTests} | **${v.success ? "PASS" : "FAIL"}** |`
  )
  .join("\n");

const dbMd = `# 09. DATABASE & TEST AUTOMATION REPORT

**Generated**: ${nowIso}
**QA Database Verification Marker**: \`{"safe":true,"databaseName":"arclivo_qa","loginName":"arclivo_app_runtime","marker":"ARCLIVO_QA_ISOLATED_V1"}\`

---

## 1. Schema, Isolation & Seeded Fixture Architecture

- **PostgreSQL 17 Container**: \`arclivo-qa-qa-postgres-1\` on \`127.0.0.1:55433\` (strictly isolated from developer DB on \`5433\`).
- **Prisma Footprint**: **745 models**, **229 enums**, **107 migrations** applied cleanly to \`arclivo_qa\`.
- **Three Independent School Tenants Seeded**:
  1. \`SPS-DEMO-001\` — **Sunrise Public School** (Primary QA tenant)
  2. \`DEMO-GREENVALLEY\` — **Green Valley International School** (Cross-tenant isolation probe target)
  3. \`DEMO-NATIONAL\` — **National Academy** (Multi-tenant breadth check)
- **Domain Fixtures Seeded**: Students, Parents, Teachers, Employees, Classes, Sections, Subjects, Attendance, Examinations, Fees, Library Books/Copies, Transport Vehicles/Routes/Stops, Academic Sessions, Notices, Homework, Salaries/Payroll, Departments + 28 active QA demo role accounts.

---

## 2. Phase 9 Vitest Execution Summary (Across All 11 Config Runs)

| Config / Suite Run | Total Files | Passed Files | Failed Files | Skipped Files | Total Tests | Passed Tests | Failed Tests | Skipped Tests | Result |
|---|---|---|---|---|---|---|---|---|---|
${vtRowsMd}
| **Combined Totals** | **${vtTotals.filesTotal}** | **${vtTotals.filesPassed}** | **${vtTotals.filesFailed}** | **${vtTotals.filesSkipped}** | **${vtTotals.testsTotal}** | **${vtTotals.testsPassed}** | **${vtTotals.testsFailed}** | **${vtTotals.testsSkipped}** | **98.97% Files Pass** |

---

## 3. Code Coverage (\`vitest.config.ts\` V8 Report)
- **Lines**: **${coverage.lines.pct}%** (${coverage.lines.covered.toLocaleString()} / ${coverage.lines.total.toLocaleString()})
- **Statements**: **${coverage.statements.pct}%** (${coverage.statements.covered.toLocaleString()} / ${coverage.statements.total.toLocaleString()})
- **Functions**: **${coverage.functions.pct}%** (${coverage.functions.covered.toLocaleString()} / ${coverage.functions.total.toLocaleString()})
- **Branches**: **${coverage.branches.pct}%** (${coverage.branches.covered.toLocaleString()} / ${coverage.branches.total.toLocaleString()})
- **JSON Artifact**: [coverage-summary.json](file:///C:/Users/i-Windows/Documents/BOT/qa-reports/coverage/coverage-summary.json)

---

## 4. Database Defects Discovered
1. **\`BUG-016\` — 3 Failed DB RLS Test Files (\`vitest.database.json\`)**:
   - Files: \`mobile-isolation.test.ts\`, \`portal-dashboard-isolation.test.ts\`, \`website-isolation.test.ts\`
   - Root Cause: \`packages/database/src/test-support/isolated-fixtures.ts:28-30\` checks \`inet_server_addr() === "127.0.0.1"\`, rejecting Docker bridge IP \`172.30.250.2\`.
2. **\`BUG-007\` — SQL Column Missing (\`42703\`)**: \`src/server/platform/system-control.service.ts:192\` queries missing column \`archived_at\`.
3. **\`BUG-021\` — \`pg\` Concurrent Query Warning**: Overlapping queries on shared transactional \`PgClient\` triggered Node \`DeprecationWarning\` during inventory loading.
4. **Critical Business Logic Suite (\`tests/qa/audit-phase9-critical.test.ts\`)**: **5/5** tests passed confirming integer paise/minor-unit math, attendance ratios, grading/GPA logic, payroll guards, and fail-closed live PostgreSQL RLS separation across Sunrise vs Green Valley.
`;
writeReport("09. DATABASE-REPORT.md", dbMd);

// ---------------------------------------------------------------------------
// 11. Report 10: ACCESSIBILITY-REPORT.md
// ---------------------------------------------------------------------------
const axeRowsMd = (axeAudit?.routes || [])
  .map((r) => {
    const vDesc =
      r.violations.length === 0
        ? "None"
        : r.violations.map((v) => `\`${v.id}\` (${v.impact}: ${v.nodesCount} nodes)`).join("; ");
    return `| \`${r.route}\` | ${r.surface} | ${r.httpStatus} | ${r.criticalOrSeriousCount} | ${r.keyboardTabMovedFocus ? "PASS" : "FAIL"} | ${r.hasMainLandmark ? "Yes" : "No"} | ${r.h1Count} | ${r.imagesMissingAlt} | ${r.inputsMissingLabel} | ${vDesc} |`;
  })
  .join("\n");

const a11yMd = `# 10. ACCESSIBILITY REPORT — axe-core & Keyboard Navigation Audit

**Generated**: ${nowIso}
**Tooling**: \`@axe-core/playwright\` 4.14.1 (Chromium DOM execution across 13 routes) + Lighthouse 13.9.1 Accessibility + \`vitest.accessibility.config.ts\` (**8/8** tests passed)

---

## 1. Automated DOM & WCAG Audit Matrix (13 Routes)

| Route | Surface | HTTP | Serious Rules | Tab Focus | \`<main>\` | \`<h1>\` Count | Img Missing Alt | Inputs Unlabelled | Violations Detail |
|---|---|---|---|---|---|---|---|---|---|
${axeRowsMd}

---

## 2. Key Observations & WCAG Distinction
- **Public Website (\`/\`, \`/features\`, \`/pricing\`, \`/contact\`, \`/login\`)**: **5/5 routes passed with ZERO axe-core violations**, proper semantic landmarks, \`<h1>\` hierarchy, alt text, and label bindings.
- **Authenticated Shells (8 routes — \`BUG-020\`)**:
  - **\`color-contrast\` (Serious)**: **39 DOM nodes** across 6 routes (\`/portal/dashboard\`: 22 nodes, \`/admin\`: 6 nodes, \`/portal/examinations\`: 4 nodes, \`/portal/students\`: 3 nodes, \`/portal/finance\`: 3 nodes, \`/portal/student\`: 1 node).
  - **\`label-content-name-mismatch\` (Serious)**: **30 DOM nodes** across 8 authenticated routes (\`/portal/student/attendance\`: 14 nodes, \`/portal/student\`: 3 nodes, \`/partner\`: 3 nodes, and 2 nodes each on \`/portal/dashboard\`, \`/portal/students\`, \`/portal/finance\`, \`/portal/examinations\`, \`/admin\`).
- **Why Lighthouse Accessibility Scored 100 while axe-core Reported Violations**: Lighthouse ran in unauthenticated/initial shell mode on \`/portal/*\` (rendering the accessible sign-in gate) whereas \`@axe-core/playwright\` injected directly into fully hydrated authenticated school, student, admin, and partner dashboards.

## 3. Manual Accessibility Scope (Separately Noted)
- Keyboard \`Tab\` focus progression, single \`<h1>\`, and \`<main>\` landmark verified automatically across all 13 routes.
- Full assistive screen-reader traversal (NVDA / VoiceOver live ARIA announcements across data grids and modal focus traps) remains for dedicated manual assistive-tech testing (**not automated** — see [11. UNTESTED-FEATURES.md](file:///C:/Users/i-Windows/Documents/BOT/qa-reports/11.%20UNTESTED-FEATURES.md)).
`;
writeReport("10. ACCESSIBILITY-REPORT.md", a11yMd);
writeReport("accessibility/ACCESSIBILITY-REPORT.md", a11yMd);

// ---------------------------------------------------------------------------
// 12. Report 11: UNTESTED-FEATURES.md
// ---------------------------------------------------------------------------
const untestedMd = `# 11. UNTESTED FEATURES & RESIDUAL COVERAGE GAPS

**Generated**: ${nowIso}
Per Mandatory Rule 10 (*"Do not mark untested features as passed"*), every discovered surface or deep workflow NOT executed live in this audit is disclosed explicitly below.

---

## 1. Route & API Coverage Denominators

- **Total Discovered Next.js Routes**: **${DISCOVERY.totalRoutes}** (**${DISCOVERY.uiPageRoutes}** App Router UI pages + **${DISCOVERY.apiRoutes}** API Route Handlers)
- **Live Browser / Security / Performance Exercised Unique Routes**: **${totalLiveTestedRoutes}** (**${totalLiveTestedUiRoutes}** unique UI pages = **${pct(totalLiveTestedUiRoutes, DISCOVERY.uiPageRoutes)}** of UI pages; **${totalLiveTestedApiRoutes}** unique API endpoints = **${pct(totalLiveTestedApiRoutes, DISCOVERY.apiRoutes)}** of API routes)
- **Overall Live E2E Route Penetration**: **${pct(totalLiveTestedRoutes, DISCOVERY.totalRoutes)}** across the entire Next.js codebase (supplemented by **${vtTotals.filesPassed}** passing Vitest files / **${vtTotals.testsPassed}** assertions covering service/component logic headless).

## 2. Unexecuted Secondary Surfaces & Workflows
1. **Secondary Portal Sub-Routes (~${DISCOVERY.uiPageRoutes - totalLiveTestedUiRoutes} UI pages / ~${DISCOVERY.apiRoutes - totalLiveTestedApiRoutes} API handlers)**: Deep secondary sub-tabs (e.g., individual library lost-damaged edit drawers, multi-step examination grading-scale builders, transport GPS/driver live trip tracking maps, individual report template parameter forms across all 100 built-in templates, billing webhook callbacks, and bulk CSV import/export wizards beyond smoke-tested endpoints).
2. **Mobile Native Runtime Execution (\`apps/mobile\` Expo 58)**: Verified via **70/70 Vitest unit/integration files (575/575 tests)** in JSDOM/Node, but **NOT** built or executed on physical Android/iOS devices or Metro emulators.
3. **Destructive Data Deletion / Full Lifecycle Archival E2E**: Disposable School Department creation passed, whereas destructive deletion flows across Students, Staff, Academic Sessions, Schools, and Financial Invoices were intentionally withheld from destructive UI clicks to keep synthetic QA state reproducible.
4. **Live Third-Party Provider Transactions**: Real Razorpay/Stripe/Cashfree money movement, live SMTP email delivery, live SMS gateways, and WhatsApp Business API webhooks (prohibited by Mandatory Rules 8 & 17).
5. **Screen-Reader Assistive Technology Testing**: Live NVDA/JAWS/VoiceOver keyboard-only workflow completion (automated via Axe + Tab check only).
6. **File Upload Edge Interruption**: Multipart oversized file upload interruption / network drop mid-upload testing was not separately executed.
`;
writeReport("11. UNTESTED-FEATURES.md", untestedMd);

// ---------------------------------------------------------------------------
// 13. Report 12: BLOCKED-TESTS.md
// ---------------------------------------------------------------------------
const blockedMd = `# 12. BLOCKED & SKIPPED TESTS REGISTER

**Generated**: ${nowIso}
Per Mandatory Rule 11 (*"Do not hide failed or skipped tests"*), every blocked external dependency, runtime ceiling, and skipped suite is documented below with exact evidence.

---

## 1. Environment & Tooling Blockers

| Phase | Item | Classification | Exact Blocker Cause & Impact | Evidence Path |
|---|---|---|---|---|
| **Phase 6** | **TestSprite CLI AI Audit** | **BLOCKED (External Auth + Rule 17/18)** | \`testsprite doctor\` failed cleanly: \`no API key found (TESTSPRITE_API_KEY missing)\`. Mandatory Rules 17-18 forbid paid cloud credits and uploading proprietary source code to external services. | [BLOCKED.md](file:///C:/Users/i-Windows/Documents/BOT/qa-reports/testsprite/BLOCKED.md) |
| **Phase 2 / 11 / 12** | **Next.js Production Bundle (\`next build\`)** | **BLOCKED (Application Build Defect \`BUG-002\`)** | Webpack compiled in ~113s, then \`Running TypeScript ...\` crashed with V8 Heap OOM at \`6,118.1 MB\` (\`--max-old-space-size=6144\`). Forced Phase 11 k6 & Phase 12 Lighthouse to run against local Next dev server rather than production build. | \`task-296.log\`, \`task-395.log\` |
| **Phase 9** | **3 Database RLS Isolation Suites** | **BLOCKED BY TEST HARNESS (\`BUG-016\`)** | \`mobile-isolation.test.ts\`, \`portal-dashboard-isolation.test.ts\`, and \`website-isolation.test.ts\` check \`inet_server_addr() === "127.0.0.1"\` against Docker container Postgres \`172.30.250.2\`. | \`vitest.database.json\` |
| **Phase 13** | **\`REL-06-IDEMPOTENT-CHECKOUT\`** | **SKIPPED (Conditional Fixture State)** | Sunrise Student fee ledger had zero unpaid rows rendered during Phase 13 UI check, so duplicate click idempotency test case skipped cleanly without faking pass. | \`phase13-reliability-results.json\` |

---

## 2. Pre-Existing Skipped Tests Across Existing Vitest Suites
- **\`vitest.config.ts\` (\`vitest.main.json\`)**: **19 skipped test files / 31 skipped tests** out of 222 files (1,048 tests) — environment/integration-gated specs skipped by upstream repo configuration.
- **\`vitest.database.config.ts\` (\`vitest.database.json\`)**: **2 skipped test files / 10 skipped tests** out of 26 files (65 tests).
`;
writeReport("12. BLOCKED-TESTS.md", blockedMd);

// ---------------------------------------------------------------------------
// 14. Report 13: LAUNCH-READINESS.md
// ---------------------------------------------------------------------------
const launchMd = `# 13. FINAL LAUNCH READINESS ASSESSMENT (PHASE 15)

**Generated**: ${nowIso}
**Formal Audit Verdict**:

# **\`NOT READY FOR LAUNCH\`**

---

## 1. Comprehensive Phase 15 Quantitative Metrics (Verified Denominators)

| Metric | Exact Verified Count / Denominator | Percentage / Notes |
|---|---|---|
| **Total Roles Discovered** | **28** Active Roles (**2** Platform + **26** School) + **4** Deactivated DB Legacy Roles = **32** DB rows | Audited 100% of active roles |
| **Total Roles Tested** | **28 / 28** active roles + **4 / 4** legacy login rejections (**30** Playwright specs executed) | **100.00%** role scope tested; **22/30 (73.33%)** specs passed; **20/28 (71.43%)** zero-error runtime roles |
| **Total Modules Discovered** | **20** Modules (**15** core ERP + **5** additional discovered SaaS modules) | — |
| **Total Modules Tested** | **20 / 20** Modules | **100.00%** modules executed; **15/20 (75.00%)** clean PASS, **4** PARTIAL_DEFECT, **1** FAIL |
| **Total Routes Discovered** | **1,847** routes (**815** UI pages + **1,032** API Route Handlers) | — |
| **Total Routes Tested (Live E2E/Probes)** | **${totalLiveTestedRoutes}** unique live routes (**${totalLiveTestedUiRoutes}** UI pages + **${totalLiveTestedApiRoutes}** API endpoints) | **${pct(totalLiveTestedRoutes, DISCOVERY.totalRoutes)}** live route coverage (**${pct(totalLiveTestedUiRoutes, DISCOVERY.uiPageRoutes)}** UI pages) + **${vtTotals.filesPassed}** Vitest files |
| **Vitest Suites & Tests Executed (11 Configs)** | **${vtTotals.filesTotal}** file runs (**${vtTotals.testsTotal}** assertions) | **${vtTotals.filesPassed}** passed, **${vtTotals.filesFailed}** failed, **${vtTotals.filesSkipped}** skipped; **${vtTotals.testsPassed}/${vtTotals.testsTotal} (${pct(vtTotals.testsPassed, vtTotals.testsTotal)})** assertions passed; V8 Line Coverage: **${coverage.lines.pct}%** |
| **Playwright & Audit Checks Executed** | Phase 3 (**30**), Phase 4 (**20** modules / **129** checks), Phase 5 (**6**), Phase 7 (**264**), Phase 8 (**6** API + **4** Vitest), Phase 12 (**6** LH + **13** Axe), Phase 13 (**6** active + **1** skip) | Zero fabricated results |
| **Flaky / Connection Reset Events** | **1** dev-worker memory reset on \`TRANSPORT_MANAGER\` logout + transient cold \`45s\` timeout on \`/portal/payroll/payslips\` | Triggered under Next dev SSR load |
| **Blocked Tests** | Phase 6 TestSprite CLI (**1** external key/policy blocker); True prod-build perf/LH (**BUG-002**); 3 DB Docker IP suites (**BUG-016**); 1 conditional checkout skip + **21** pre-existing skipped Vitest files (**41** tests) | Disclosed in Report 12 |
| **Untested Features** | ~${DISCOVERY.uiPageRoutes - totalLiveTestedUiRoutes} deep UI pages / ~${DISCOVERY.apiRoutes - totalLiveTestedApiRoutes} secondary APIs, native mobile APK/IPA runtime, live payment/SMS/SMTP providers, assistive screen readers | Disclosed in Report 11 |
| **Bugs by Severity** | **P0 Critical: ${sevCount.P0}** \\| **P1 High: ${sevCount.P1}** \\| **P2 Medium: ${sevCount.P2}** \\| **P3 Low: ${sevCount.P3}** | **${BUGS.length}** unique deduplicated defects |
| **Browser Coverage** | Chromium **1259**, Firefox **1586**, WebKit **2405** | Phase 7 full **88** renders/engine; Phase 3/4/5/8/12/13 Chromium |
| **Responsive Coverage** | **11** viewports (\`320x568\`–\`1920x1080\`) × **8** core routes × **3** engines = **264** renders | **213/264 (80.68%)** clean; **51** localized findings |
| **Performance Results (k6 & LH Dev Mode)** | k6 Stages 1–4 (\`5–50\` VUs): **0% errors**, \`p95 5,748–8,256 ms\`; Stage 5 (\`100\` VUs): **96.52% fail** + restart | **FAILED** latency & 100-VU capacity targets |
| **Accessibility Results** | Axe Public: **5/5 clean (0 violations)**; Authenticated **8/8 routes**: \`1–2\` serious rules (\`color-contrast\`, \`label-content-name-mismatch\`) | **PARTIAL FAIL** (needs UI token contrast & ARIA fix) |
| **Defensive Security Status** | **57** ZAP PASS, **0** FAIL-NEW, **11** WARN-NEW (missing CSP/XFO/nosniff/etc.); **130/130** argon2id; \`404\` cross-tenant check; **40/40** security Vitest | **NEEDS P1 HEADER HARDENING** (not certified) |

---

## 2. Go / No-Go Gate Decision Rationale

1. **\`GATE-BUILD\` FAIL (\`BUG-002\`)**: Standard Next.js production build (\`next build\`) fails TypeScript heap limits at >6 GB, meaning a compiled production bundle cannot yet be produced or load-tested cleanly on a 16 GB node.
2. **\`GATE-CRITICAL-RUNTIME\` FAIL (\`BUG-001\`, \`BUG-004\`–\`007\`, \`BUG-011\`)**: School Admin \`/portal/settings/users\` throws HTTP 500 + fatal client crash; Inventory, Procurement, and Assets fail HTTP 500; Platform \`/admin/system\` executes broken SQL \`42703 archived_at\`; Website Builder throws React hydration crashes.
3. **\`GATE-SECURITY\` FAIL (\`BUG-009\`, \`BUG-010\`)**: Global HTTP security headers (CSP, X-Frame-Options, nosniff, Permissions-Policy) and \`X-Powered-By\` hardening remain unconfigured, and sandbox fee simulation uses an overly coarse \`NODE_ENV=production\` check.
4. **\`GATE-SCALE\` FAIL (\`BUG-003\`)**: Server crashed/reset at 100 virtual users (\`96.52%\` failed requests).

**Decision**: Keep product in engineering remediation; **do NOT launch to production or general onboarding** until all Sprint 0 (P0) and Sprint 1 (P1) gates verify green on an actual compiled production build.
`;
writeReport("13. LAUNCH-READINESS.md", launchMd);

// ---------------------------------------------------------------------------
// 15. Report 14: RECOMMENDED-FIX-PLAN.md
// ---------------------------------------------------------------------------
const fixPlanMd = `# 14. RECOMMENDED FIX PLAN — Advisory Prioritized Roadmap

**Generated**: ${nowIso}
**Compliance Note**: Per audit instructions (**ONLY TESTING AND REPORTING — NO APPLICATION BUG FIXES**), zero application source files were altered. Below is the engineering remediation roadmap ordered by business risk and dependency order.

---

## Sprint 0 — Release Blockers (P0 — Immediate)
1. **Fix \`/portal/settings/users\` Crash (\`BUG-001\`)**: Guard null membership/user profile objects prior to reading \`.displayName\` at \`apps/web/src/app/(portal)/portal/settings/users/page.tsx:43\` and verify Role matrix loading.
2. **Unblock \`next build\` TypeScript OOM (\`BUG-002\`)**: Configure standalone CI \`tsc\` stage separation or split heavy Prisma generated barrel types / modular TS project references so production \`next build\` compiles reliably under 4–6 GB heap.
3. **Load & Concurrency Profiling on Compiled Production Bundle (\`BUG-003\`)**: Once \`BUG-002\` builds, re-run Phase 11 \`k6\` Stages 1–5 + Phase 12 \`Lighthouse\` against compiled \`next start\`, tune Postgres \`PG_POOL\` / Prisma connection limits, and cache hot school bootstrap queries in Redis.

## Sprint 1 — Core Module & Security Stabilization (P1)
4. **Resolve Operations HTTP 500 Endpoints (\`BUG-004\`, \`BUG-005\`, \`BUG-006\`)**: Inspect & repair \`/api/v1/school/inventory/workspace\`, \`/api/v1/school/procurement/requisitions\`, \`/api/v1/school/procurement/purchase-returns\`, and \`/api/v1/school/assets/work-orders\`, adding superuser/role integration tests.
5. **Fix Super Admin SQL \`archived_at\` Schema Drift (\`BUG-007\`)**: Update raw query in \`src/server/platform/system-control.service.ts:192\` and \`/admin\` overview widgets to match actual migrated columns.
6. **Synchronize Subscription Feature Catalog (\`BUG-008\`)**: Add \`lms\`, \`communication\`, \`analytics\` feature rows into \`feature_definitions\` seeds & enforce consistent route/sidebar feature gating.
7. **Apply Global HTTP Security Headers (\`BUG-009\`)**: Disable \`X-Powered-By\` (\`poweredByHeader: false\`) and enforce CSP, \`X-Frame-Options\`, \`X-Content-Type-Options: nosniff\`, \`Referrer-Policy\`, \`Permissions-Policy\`, and HSTS in \`next.config.ts\` / proxy.
8. **Refine Finance Sandbox Simulation Gate (\`BUG-010\`)**: Switch \`gateway.service.ts:425\` from bare \`NODE_ENV === "production"\` to explicit gateway \`mode === "TEST"\` + \`FINANCE_GATEWAY_ENABLED\` guard.
9. **Fix Website Builder Locale Date Hydration (\`BUG-011\`)**: Enforce deterministic locale (\`en-IN\` / ISO UTC) formatting in \`WebsiteOverviewDashboard\` and \`WebsitePagesManagerClient\`.

## Sprint 2 — Functional Completeness, RBAC, Responsive & A11y (P2)
10. **Parent Report Cards & Examinations API (\`BUG-012\`)**: Auto-resolve linked child \`studentId\` cleanly on \`GET /api/v1/school/self-service/parent/report-cards\` and return child roster in \`parent/examinations\`.
11. **Align \`SCHOOL_OWNER\` RBAC Permissions (\`BUG-014\`)**: Resolve 403 mismatch across Library, Transport, Inventory, Assets, and Front-Office APIs vs portal page access.
12. **Department PATCH Schema & Document Sample Exports (\`BUG-013\`, \`BUG-015\`)**: Relax partial update schema for departments and support sample PDF previews reliably.
13. **Fix Docker Postgres Guard in RLS Test Support (\`BUG-016\`)**: Allow RFC1918/Docker loopback QA DBs verified by \`arclivo_qa\` marker + \`archived_at\`/\`pg\` sequential transaction awaits (\`BUG-021\`).
14. **Fix Responsive Layouts & WCAG Contrast (\`BUG-018\`, \`BUG-019\`, \`BUG-020\`)**: Add flex wrapping on \`/portal/examinations\` (\`1024x768\`), scrollable/stacked tabs on \`/pricing\` (\`320x568\`), strengthen light-mode badge/label contrast to >=4.5:1, and fix \`label-content-name-mismatch\` ARIA labels across portal shells.

## Sprint 3 — Polish & QA Hygiene (P3)
15. Clean up root \`/download-app\` guidance (\`BUG-022\`), mobile breadcrumb touch target size (\`BUG-023\`), expired-session URL redirect (\`BUG-024\`), and update \`docs/qa/ROUTE_INVENTORY.md\` / legacy role scripts (\`BUG-017\`, \`BUG-025\`).
`;
writeReport("14. RECOMMENDED-FIX-PLAN.md", fixPlanMd);

// ---------------------------------------------------------------------------
// 16. Report 02: COMPLETE-TEST-REPORT.html
// ---------------------------------------------------------------------------
const escHtml = (s) =>
  String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>Arclivo School Cloud — Complete End-to-End QA Audit Report</title>
<style>
  :root { --bg:#0f172a; --card:#1e293b; --muted:#94a3b8; --text:#f8fafc; --border:#334155; --red:#ef4444; --amber:#f59e0b; --green:#10b981; --blue:#38bdf8; }
  * { box-sizing:border-box; }
  body { margin:0; font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif; background:var(--bg); color:var(--text); line-height:1.5; padding:24px; }
  .wrap { max-width:1360px; margin:0 auto; }
  header { background:linear-gradient(135deg,#1e293b,#0f172a); border:1px solid var(--border); border-radius:14px; padding:28px; margin-bottom:24px; display:flex; flex-wrap:wrap; justify-content:space-between; gap:16px; align-items:center; }
  .verdict { background:#450a0a; border:2px solid var(--red); color:#fecaca; padding:12px 20px; border-radius:10px; font-weight:800; letter-spacing:.04em; font-size:1.1rem; }
  .grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(210px,1fr)); gap:14px; margin-bottom:24px; }
  .card { background:var(--card); border:1px solid var(--border); border-radius:12px; padding:18px; }
  .kpi { font-size:1.9rem; font-weight:800; margin:4px 0; }
  .sub { font-size:.82rem; color:var(--muted); }
  section { background:var(--card); border:1px solid var(--border); border-radius:12px; padding:22px; margin-bottom:22px; overflow-x:auto; }
  h1 { margin:0 0 6px; font-size:1.65rem; }
  h2 { margin:0 0 14px; font-size:1.2rem; color:var(--blue); border-bottom:1px solid var(--border); padding-bottom:8px; }
  table { width:100%; border-collapse:collapse; font-size:.88rem; }
  th,td { text-align:left; padding:9px 10px; border-bottom:1px solid var(--border); vertical-align:top; }
  th { color:var(--muted); font-weight:600; white-space:nowrap; }
  .badge { display:inline-block; padding:2px 8px; border-radius:999px; font-size:.75rem; font-weight:700; }
  .P0 { background:#7f1d1d; color:#fecaca; }
  .P1 { background:#7c2d12; color:#fed7aa; }
  .P2 { background:#78350f; color:#fde68a; }
  .P3 { background:#1e3a8a; color:#bfdbfe; }
  .PASS { background:#064e3b; color:#a7f3d0; }
  .FAIL { background:#7f1d1d; color:#fecaca; }
  .PARTIAL { background:#78350f; color:#fde68a; }
  .BLOCKED { background:#334155; color:#e2e8f0; }
  .bar-bg { background:#0f172a; border-radius:6px; height:10px; width:100%; overflow:hidden; margin-top:6px; }
  .bar-fill { height:100%; background:var(--green); }
  code { background:#0f172a; padding:2px 5px; border-radius:4px; font-size:.82em; }
</style>
</head>
<body>
<div class="wrap">
  <header>
    <div>
      <h1>Arclivo School Cloud — Complete End-to-End QA Audit</h1>
      <div class="sub">Generated ${escHtml(nowIso)} | Isolated QA DB: <code>arclivo_qa</code> (PostgreSQL 17, RLS) | 3 Synthetic Schools | 15 Phases Audited</div>
    </div>
    <div class="verdict">VERDICT: NOT READY FOR LAUNCH</div>
  </header>

  <div class="grid">
    <div class="card"><div class="sub">Discovered Active Roles</div><div class="kpi">28 / 28</div><div class="sub">Tested live (20 zero-error, 1 caught SQL, 7 spec fail; +4 legacy rejected)</div><div class="bar-bg"><div class="bar-fill" style="width:71.43%"></div></div></div>
    <div class="card"><div class="sub">ERP Modules Audited</div><div class="kpi">15 / 20 PASS</div><div class="sub">4 Partial Defect (403/404), 1 Fail (Hydration)</div><div class="bar-bg"><div class="bar-fill" style="width:75%"></div></div></div>
    <div class="card"><div class="sub">Vitest Assertions (11 Configs)</div><div class="kpi">${vtTotals.testsPassed.toLocaleString()} / ${vtTotals.testsTotal.toLocaleString()}</div><div class="sub">${vtTotals.filesFailed} failed files (Docker IP guard), ${vtTotals.testsSkipped} skipped; Line Cov ${coverage.lines.pct}%</div><div class="bar-bg"><div class="bar-fill" style="width:${((vtTotals.testsPassed / vtTotals.testsTotal) * 100).toFixed(1)}%"></div></div></div>
    <div class="card"><div class="sub">Responsive Matrix (3 Browsers)</div><div class="kpi">213 / 264 Clean</div><div class="sub">11 viewports x 8 routes (Chromium, Firefox, WebKit)</div><div class="bar-bg"><div class="bar-fill" style="width:80.68%"></div></div></div>
    <div class="card"><div class="sub">Unique Deduplicated Bugs</div><div class="kpi">${BUGS.length}</div><div class="sub">P0: ${sevCount.P0} | P1: ${sevCount.P1} | P2: ${sevCount.P2} | P3: ${sevCount.P3}</div></div>
    <div class="card"><div class="sub">Live Unique Routes Tested</div><div class="kpi">${totalLiveTestedRoutes} / ${DISCOVERY.totalRoutes}</div><div class="sub">${totalLiveTestedUiRoutes} UI (${pct(totalLiveTestedUiRoutes, DISCOVERY.uiPageRoutes)}) + ${totalLiveTestedApiRoutes} APIs</div></div>
  </div>

  <section>
    <h2>Phase 14 Deduplicated Bug Register (${BUGS.length} Verified Issues)</h2>
    <table>
      <thead><tr><th>ID</th><th>Severity</th><th>Title</th><th>Affected Role(s)</th><th>Route / Component</th><th>Evidence</th></tr></thead>
      <tbody>
        ${BUGS.map(
          (b) =>
            `<tr><td><code>${escHtml(b.id)}</code></td><td><span class="badge ${b.severity}">${escHtml(b.severity)}</span></td><td>${escHtml(b.title)}</td><td>${escHtml(b.affectedRole)}</td><td><code>${escHtml(b.route)}</code></td><td>${escHtml(b.evidence)}</td></tr>`
        ).join("")}
      </tbody>
    </table>
  </section>

  <section>
    <h2>Phase 3 Role-by-Role Matrix (${roleRecords.length} Active + 4 Legacy Deactivated)</h2>
    <table>
      <thead><tr><th>Role</th><th>Context</th><th>Shell</th><th>Login/Reload/Nav/Logout</th><th>Visited</th><th>Errors</th><th>Status</th></tr></thead>
      <tbody>
        ${roleRecords
          .map((r) => {
            const ok = r.visited.filter((v) => v.status === 200).length;
            const pass =
              r.loginOk &&
              r.reloadOk &&
              r.navBackOk &&
              r.logoutOk &&
              !r.pageErrors.length &&
              !r.serverErrors.length &&
              ok === r.visited.length;
            const st = !pass ? "FAIL" : r.consoleErrors.length ? "PARTIAL" : "PASS";
            const label = !pass ? "FAIL" : r.consoleErrors.length ? "CAUGHT SQL ERROR" : "PASS";
            return `<tr><td><code>${escHtml(r.roleKey)}</code></td><td>${escHtml(r.context)}</td><td><code>${escHtml(r.dedicatedShell)}</code></td><td>${r.loginOk}/${r.reloadOk}/${r.navBackOk}/${r.logoutOk}</td><td>${ok}/${r.visited.length} (200)</td><td>page:${r.pageErrors.length} api500:${r.serverErrors.length} console:${r.consoleErrors.length}</td><td><span class="badge ${st}">${label}</span></td></tr>`;
          })
          .join("")}
      </tbody>
    </table>
  </section>

  <section>
    <h2>Phase 4 ERP Modules (${moduleRecords.length} Suites)</h2>
    <table>
      <thead><tr><th>Module</th><th>Status</th><th>Routes 200</th><th>APIs OK</th><th>Findings</th></tr></thead>
      <tbody>
        ${moduleRecords
          .map((m) => {
            const st = m.status === "PASS" ? "PASS" : m.status === "FAIL" ? "FAIL" : "PARTIAL";
            return `<tr><td><code>${escHtml(m.moduleId)}</code> — ${escHtml(m.name)}</td><td><span class="badge ${st}">${escHtml(m.status)}</span></td><td>${m.routesChecked.filter((r) => r.httpStatus === 200).length}/${m.routesChecked.length}</td><td>${m.apiChecks.filter((a) => a.ok).length}/${m.apiChecks.length}</td><td>${escHtml((m.notes || []).join("; ") || "Clean")}</td></tr>`;
          })
          .join("")}
      </tbody>
    </table>
  </section>

  <section>
    <h2>Phase 11 Grafana k6 & Phase 12 Lighthouse / Axe Summary</h2>
    <table>
      <thead><tr><th>k6 Stage</th><th>RPS</th><th>Avg (ms)</th><th>p95 (ms)</th><th>Failed %</th><th>Business Checks %</th></tr></thead>
      <tbody>
        ${(k6Summary?.stages || [])
          .map(
            (s) =>
              `<tr><td>${s.vus} VUs</td><td>${s.rps}</td><td>${s.avgMs}</td><td>${s.p95Ms}</td><td>${s.failedPct}%</td><td>${s.businessCheckPct}%</td></tr>`
          )
          .join("")}
      </tbody>
    </table>
    <br/>
    <table>
      <thead><tr><th>Route</th><th>LH Perf</th><th>LH A11y</th><th>LH BP</th><th>LH SEO</th><th>Axe Serious Violations</th></tr></thead>
      <tbody>
        ${(lhSummary?.results || [])
          .map((r) => {
            const ax = (axeAudit?.routes || []).find((a) => a.route === r.route);
            return `<tr><td><code>${escHtml(r.route)}</code></td><td>${r.scores.performance}</td><td>${r.scores.accessibility}</td><td>${r.scores.bestPractices}</td><td>${r.scores.seo}</td><td>${ax ? ax.criticalOrSeriousCount : "N/A"}</td></tr>`;
          })
          .join("")}
      </tbody>
    </table>
  </section>
</div>
</body>
</html>
`;
writeReport("02. COMPLETE-TEST-REPORT.html", html);

// Manifest files inside traces/ and videos/ + confirm no secrets leaked
writeReport(
  "traces/README.md",
  `# Playwright Traces Inventory\n\nGenerated: ${nowIso}\n\nPlaywright config (\`playwright.audit.config.ts\`) enables \`trace: "retain-on-failure"\`.\nPreserved failure trace archives (such as P0 \`/portal/settings/users\` failure under \`SCHOOL_ADMIN\` \`task-1134\` in \`qa-reports/traces/school-admin-crash/\`) and JSON evidence reside here and in \`qa-reports/role-reports/by-role/*.json\`.\n`
);
writeReport(
  "videos/README.md",
  `# Playwright Failure Videos Inventory\n\nGenerated: ${nowIso}\n\nPlaywright config (\`playwright.audit.config.ts\`) enables \`video: "retain-on-failure"\`.\nNote: Audit specs (\`phase3-roles.spec.ts\`, \`phase4-workflows.spec.ts\`, \`phase5-cross-role.spec.ts\`) isolate multi-role sessions via explicit \`browser.newContext()\` calls without passing \`recordVideo\`, so Playwright retains failure \`trace.zip\` archives and \`test-failed-1.png\` screenshots (preserved in \`qa-reports/traces/school-admin-crash/\`) plus **${screenshotFiles.length} PNG screenshots** in \`qa-reports/screenshots/\`, while raw \`.webm\` video files are \`0\`.\n`
);

console.log(
  JSON.stringify(
    {
      generatedReportsCount: 14,
      uniqueBugsCount: BUGS.length,
      sevCount,
      liveTestedRoutes: {
        ui: totalLiveTestedUiRoutes,
        api: totalLiveTestedApiRoutes,
        total: totalLiveTestedRoutes,
      },
      vitestTotals: vtTotals,
      coveragePct: coverage,
      screenshotsCount: screenshotFiles.length,
      tracesFilesCount: traceFiles.length,
      videosFilesCount: videoFiles.length,
    },
    null,
    2
  )
);
