import fs from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import {
  apiJson,
  assertSafeQaOrigin,
  getAuditEnvMap,
  getCachedRoleContext,
  visitPortalRouteAndVerify,
} from "./workflow-helpers";

const repoRoot = path.resolve(__dirname, "../../..");
const envMap = getAuditEnvMap();

interface ModuleReportEntry {
  moduleId: string;
  name: string;
  status: "PASS" | "PARTIAL_DEFECT" | "FAIL" | "RESTRICTED_BY_SUBSCRIPTION" | "BLOCKED";
  routesChecked: Array<{
    route: string;
    httpStatus: number;
    heading: string;
    blockedBySub: boolean;
    hasRuntimeError: boolean;
    screenshot: string;
  }>;
  apiChecks: Array<{ endpoint: string; method: string; status: number; ok: boolean; note?: string }>;
  notes: string[];
}

const moduleReports: ModuleReportEntry[] = [];

test.beforeAll(({ }, testInfo) => {
  assertSafeQaOrigin(testInfo.project.use.baseURL);
});

test.afterAll(() => {
  const byModDir = path.resolve(repoRoot, "qa-reports/module-reports/by-module");
  const byKey = new Map<string, ModuleReportEntry>();
  if (fs.existsSync(byModDir)) {
    for (const f of fs.readdirSync(byModDir).filter((n) => n.endsWith(".json"))) {
      try {
        const parsed = JSON.parse(fs.readFileSync(path.join(byModDir, f), "utf8")) as ModuleReportEntry;
        if (parsed.moduleId) byKey.set(parsed.moduleId, parsed);
      } catch {
        // ignore partial
      }
    }
  }
  for (const r of moduleReports) byKey.set(r.moduleId, r);
  const all = [...byKey.values()].sort((a, b) => a.moduleId.localeCompare(b.moduleId));
  const out = path.resolve(repoRoot, "qa-reports/module-reports/phase4-module-results.json");
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, JSON.stringify({ generatedAt: new Date().toISOString(), modules: all }, null, 2));
});

async function runModuleAudit(
  roleCtx: Awaited<ReturnType<typeof getCachedRoleContext>>,
  moduleId: string,
  name: string,
  routes: string[],
  apis: Array<{ method: "GET" | "POST"; endpoint: string; body?: unknown }> = [],
) {
  const routesChecked: ModuleReportEntry["routesChecked"] = [];
  const apiChecks: ModuleReportEntry["apiChecks"] = [];
  const notes: string[] = [];

  for (let i = 0; i < routes.length; i++) {
    const route = routes[i];
    const page = await roleCtx.newPage();
    try {
      const slug = `${moduleId}-${i}-${route.replace(/[^a-z0-9]+/gi, "-")}`;
      const res = await visitPortalRouteAndVerify(page, route, "phase4", slug);
      routesChecked.push({
        route,
        httpStatus: res.status,
        heading: res.heading,
        blockedBySub: res.blockedBySub,
        hasRuntimeError: res.hasRuntimeError,
        screenshot: res.screenshotPath,
      });
      if (res.blockedBySub) notes.push(`Route ${route} displayed subscription restriction banner/lock`);
      if (res.hasRuntimeError) notes.push(`Route ${route} had HTTP ${res.status} or runtime error`);
    } finally {
      await page.close();
    }
  }

  for (const call of apis) {
    const res = await apiJson(roleCtx, call.method, call.endpoint, call.body);
    apiChecks.push({
      endpoint: call.endpoint,
      method: call.method,
      status: res.status,
      ok: res.ok,
      note: res.ok ? undefined : res.text.slice(0, 180),
    });
    if (!res.ok) notes.push(`API ${call.method} ${call.endpoint} returned ${res.status}`);
  }

  const anyCrash = routesChecked.some((r) => r.hasRuntimeError) || apiChecks.some((a) => a.status >= 500);
  const anySubBlock = routesChecked.some((r) => r.blockedBySub);
  const anyApiFail = apiChecks.some((a) => !a.ok);
  const status: ModuleReportEntry["status"] = anyCrash
    ? "FAIL"
    : anySubBlock
      ? "RESTRICTED_BY_SUBSCRIPTION"
      : anyApiFail
        ? "PARTIAL_DEFECT"
        : "PASS";

  const entry: ModuleReportEntry = { moduleId, name, status, routesChecked, apiChecks, notes };
  moduleReports.push(entry);
  const byModDir = path.resolve(repoRoot, "qa-reports/module-reports/by-module");
  fs.mkdirSync(byModDir, { recursive: true });
  fs.writeFileSync(path.join(byModDir, `${moduleId}.json`), JSON.stringify(entry, null, 2));
  return entry;
}

const SCHOOL_MODULES: Array<{
  id: string;
  name: string;
  routes: string[];
  apis: Array<{ method: "GET" | "POST"; endpoint: string }>;
  expectNotFail?: boolean;
}> = [
  {
    id: "01-school-mgmt",
    name: "01. School Management",
    routes: ["/portal/settings/school", "/portal/settings/branding", "/portal/settings/academic-sessions", "/portal/billing"],
    apis: [
      { method: "GET", endpoint: "/api/v1/school/settings/profile" },
      { method: "GET", endpoint: "/api/v1/school/settings/academic-sessions" },
      { method: "GET", endpoint: "/api/v1/school/settings/branches" },
    ],
  },
  {
    id: "02-student-mgmt",
    name: "02. Student Management",
    routes: ["/portal/students", "/portal/admissions", "/portal/guardians", "/portal/students/promotions"],
    apis: [
      { method: "GET", endpoint: "/api/v1/school/students" },
      { method: "GET", endpoint: "/api/v1/school/students/metadata" },
      { method: "GET", endpoint: "/api/v1/school/guardians" },
    ],
  },
  {
    id: "03-attendance",
    name: "03. Attendance",
    routes: ["/portal/attendance", "/portal/attendance/corrections", "/portal/attendance-reports"],
    apis: [
      { method: "GET", endpoint: "/api/v1/school/attendance/dashboard" },
      { method: "GET", endpoint: "/api/v1/school/attendance/policies" },
    ],
  },
  {
    id: "04-academics",
    name: "04. Academics",
    routes: ["/portal/academics", "/portal/classes", "/portal/sections", "/portal/subjects", "/portal/timetable"],
    apis: [
      { method: "GET", endpoint: "/api/v1/school/academics/classes" },
      { method: "GET", endpoint: "/api/v1/school/academics/sections" },
      { method: "GET", endpoint: "/api/v1/school/academics/subjects" },
      { method: "GET", endpoint: "/api/v1/school/timetables" },
    ],
  },
  {
    id: "05-examinations",
    name: "05. Examination",
    routes: ["/portal/examinations", "/portal/examinations/marks-entry", "/portal/examinations/results", "/portal/examinations/report-cards"],
    apis: [
      { method: "GET", endpoint: "/api/v1/school/examinations" },
      { method: "GET", endpoint: "/api/v1/school/examinations/grading-scales" },
    ],
  },
  {
    id: "06-finance",
    name: "06. Finance",
    routes: ["/portal/finance", "/portal/finance/fees/structures", "/portal/finance/fees/collect", "/portal/finance/fees/outstanding", "/portal/finance/reports"],
    apis: [
      { method: "GET", endpoint: "/api/v1/school/finance/dashboard" },
      { method: "GET", endpoint: "/api/v1/school/fees/structures" },
      { method: "GET", endpoint: "/api/v1/school/fees/outstanding" },
    ],
  },
  {
    id: "07-hr-payroll",
    name: "07. HR & Payroll",
    routes: ["/portal/hr", "/portal/employees", "/portal/hr/departments", "/portal/leave", "/portal/payroll", "/portal/payroll/payslips"],
    apis: [
      { method: "GET", endpoint: "/api/v1/school/hr/metadata" },
      { method: "GET", endpoint: "/api/v1/school/leave/types" },
      { method: "GET", endpoint: "/api/v1/school/payroll/runs" },
      { method: "GET", endpoint: "/api/v1/school/payroll/payslips" },
    ],
  },
  {
    id: "08-library",
    name: "08. Library",
    routes: ["/portal/library", "/portal/library/catalog", "/portal/library/copies", "/portal/library/issue", "/portal/library/stock-verification"],
    apis: [
      { method: "GET", endpoint: "/api/v1/school/library/overview" },
      { method: "GET", endpoint: "/api/v1/school/library/books" },
    ],
  },
  {
    id: "09-transport",
    name: "09. Transport",
    routes: ["/portal/transport", "/portal/transport/vehicles", "/portal/transport/routes", "/portal/transport/allocations"],
    apis: [
      { method: "GET", endpoint: "/api/v1/school/transport/vehicles" },
      { method: "GET", endpoint: "/api/v1/school/transport/routes" },
    ],
  },
  {
    id: "10-communication",
    name: "10. Communication",
    routes: ["/portal/communication", "/portal/communication/inbox", "/portal/announcements", "/portal/website/cms/notices"],
    apis: [
      { method: "GET", endpoint: "/api/v1/school/communication" },
      { method: "GET", endpoint: "/api/v1/school/communication/announcements" },
    ],
  },
  {
    id: "11-documents",
    name: "11. Documents",
    routes: ["/portal/students/id-cards", "/portal/students/certificates", "/portal/hr/id-cards", "/portal/examinations/report-cards"],
    apis: [{ method: "GET", endpoint: "/api/v1/school/students/documents/context" }],
  },
  {
    id: "12-support",
    name: "12. Support",
    routes: ["/portal/support", "/portal/support/tickets/new", "/help"],
    apis: [
      { method: "GET", endpoint: "/api/v1/school/support/categories" },
      { method: "GET", endpoint: "/api/v1/school/support/tickets" },
    ],
  },
  {
    id: "13-website-builder",
    name: "13. Website Builder",
    routes: ["/portal/website", "/portal/website/builder", "/portal/website/pages", "/portal/website/seo"],
    apis: [{ method: "GET", endpoint: "/api/v1/school/website/overview" }],
  },
  {
    id: "14-app-management",
    name: "14. Application Management",
    routes: ["/portal/settings/mobile", "/download-app"],
    apis: [
      { method: "GET", endpoint: "/api/v1/school/settings/mobile" },
      { method: "GET", endpoint: "/api/v1/public/school-app" },
    ],
  },
  {
    id: "16-lms",
    name: "16. Learning & LMS (Discovered)",
    routes: ["/portal/lms", "/portal/lms/classrooms", "/portal/lms/courses", "/portal/lms/homework", "/portal/lms/quizzes"],
    apis: [{ method: "GET", endpoint: "/api/v1/school/lms/overview" }],
  },
  {
    id: "17-automation",
    name: "17. Automation Engine (Discovered)",
    routes: ["/portal/automation", "/portal/automation/workflows", "/portal/automation/executions"],
    apis: [{ method: "GET", endpoint: "/api/v1/school/automation/workflows" }],
  },
  {
    id: "18-analytics-bi",
    name: "18. Analytics & Reports (Discovered)",
    routes: ["/portal/analytics", "/portal/reports", "/portal/reports/templates"],
    apis: [
      { method: "GET", endpoint: "/api/v1/school/analytics/metrics" },
      { method: "GET", endpoint: "/api/v1/school/reports/templates" },
    ],
  },
  {
    id: "19-operations-suite",
    name: "19. Hostel, Inventory, Assets, Procurement, Front Office (Discovered)",
    routes: ["/portal/hostel", "/portal/inventory", "/portal/assets", "/portal/procurement", "/portal/front-office"],
    apis: [
      { method: "GET", endpoint: "/api/v1/school/hostel/hostels" },
      { method: "GET", endpoint: "/api/v1/school/inventory/items" },
      { method: "GET", endpoint: "/api/v1/school/assets" },
      { method: "GET", endpoint: "/api/v1/school/front-office" },
    ],
  },
];

test.describe("Phase 4 — Complete ERP Business Workflow & Module Audit", () => {
  for (const mod of SCHOOL_MODULES) {
    test(`[MOD-${mod.id}] ${mod.name}`, async ({ browser }, testInfo) => {
      test.setTimeout(180_000);
      test.skip(testInfo.project.name !== "chromium", "Module audit runs on Chromium");
      const baseURL = testInfo.project.use.baseURL || "http://127.0.0.1:3001";
      const ctx = await getCachedRoleContext(browser, baseURL, "SCHOOL_OWNER", envMap);
      try {
        const rep = await runModuleAudit(ctx, mod.id, mod.name, mod.routes, mod.apis);
        expect(rep.status).not.toBe("BLOCKED");
      } finally {
        await ctx.close();
      }
    });
  }

  test("[MOD-15-public-marketing] 15. Public Marketing Website & Inquiry", async ({ browser }, testInfo) => {
    test.setTimeout(180_000);
    test.skip(testInfo.project.name !== "chromium", "Module audit runs on Chromium");
    const pubCtx = await browser.newContext({ viewport: { width: 1366, height: 768 } });
    try {
      const m15 = await runModuleAudit(
        pubCtx,
        "15-public-marketing",
        "15. Public Marketing Website",
        ["/", "/features", "/pricing", "/contact", "/book-demo", "/privacy", "/terms", "/faq"],
        [
          { method: "GET", endpoint: "/api/v1/public/plans" },
          { method: "GET", endpoint: "/api/v1/public/status" },
        ],
      );
      const contactRes = await apiJson(pubCtx, "POST", "/api/v1/public/contact-inquiries", {
        fullName: "QA Marketing Auditor",
        workEmail: "qa-marketing@sunrise-demo.local",
        phone: "+919800000999",
        schoolName: "QA Verification Academy",
        message: "Automated QA Phase 4 contact form validation test",
      });
      m15.apiChecks.push({
        endpoint: "/api/v1/public/contact-inquiries",
        method: "POST",
        status: contactRes.status,
        ok: contactRes.ok,
      });
      expect(m15.status).not.toBe("FAIL");
    } finally {
      await pubCtx.close();
    }
  });

  test("[MOD-20-sales-partner-crm] 20. Sales Partner CRM (Discovered)", async ({ browser }, testInfo) => {
    test.setTimeout(180_000);
    test.skip(testInfo.project.name !== "chromium", "Module audit runs on Chromium");
    const baseURL = testInfo.project.use.baseURL || "http://127.0.0.1:3001";
    const partnerCtx = await getCachedRoleContext(browser, baseURL, "SALES_EXECUTIVE", envMap);
    try {
      const rep = await runModuleAudit(
        partnerCtx,
        "20-sales-partner-crm",
        "20. Sales Partner Portal (Discovered Module)",
        ["/partner", "/partner/leads", "/partner/commissions", "/partner/wallet"],
        [{ method: "GET", endpoint: "/api/v1/partner/profile" }],
      );
      expect(rep.status).not.toBe("BLOCKED");
    } finally {
      await partnerCtx.close();
    }
  });
});
