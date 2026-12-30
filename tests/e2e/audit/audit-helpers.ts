import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { expect, type BrowserContext, type Page } from "@playwright/test";

const repoRoot = path.resolve(__dirname, "../../..");
const authRequire = createRequire(path.resolve(repoRoot, "packages/auth/package.json"));
const { TOTP } = authRequire("otpauth");

export const QA_ORIGIN = "http://127.0.0.1:3001";

export function assertSafeQaOrigin(baseUrl: string | undefined) {
  const origin = new URL(baseUrl || QA_ORIGIN).origin;
  if (origin !== "http://127.0.0.1:3001" && origin !== "http://localhost:3001") {
    throw new Error(`Refusing Playwright audit against non-QA origin: ${origin}`);
  }
  return origin;
}

export function loadEnvMap(fileNames: string[]): Record<string, string> {
  const map: Record<string, string> = {};
  for (const name of fileNames) {
    const full = path.resolve(repoRoot, name);
    if (!fs.existsSync(full)) continue;
    for (const line of fs.readFileSync(full, "utf8").split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const idx = line.indexOf("=");
      if (idx <= 0) continue;
      let val = line.slice(idx + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      map[line.slice(0, idx).trim()] = val;
    }
  }
  return map;
}

export interface RoleTestTarget {
  roleKey: string;
  displayName: string;
  context: "PLATFORM" | "SCHOOL";
  envPrefix: string;
  loginPath: string;
  expectedHomePattern: RegExp;
  sampleRoutes: string[];
  dedicatedShell: string;
}

export const ACTIVE_ROLE_TARGETS: readonly RoleTestTarget[] = [
  // Platform roles (2 active in role-registry.ts)
  {
    roleKey: "SUPER_ADMIN",
    displayName: "Admin (Super Admin)",
    context: "PLATFORM",
    envPrefix: "PLATFORM_SUPER_ADMIN",
    loginPath: "/admin-login",
    expectedHomePattern: /\/admin(?:\/|$)/,
    sampleRoutes: ["/admin", "/admin/schools", "/admin/billing", "/admin/websites", "/admin/mobile-apps", "/admin/system"],
    dedicatedShell: "PlatformAppShell",
  },
  {
    roleKey: "SALES_EXECUTIVE",
    displayName: "Sales Partner",
    context: "PLATFORM",
    envPrefix: "PLATFORM_SALES_EXEC_A",
    loginPath: "/partner/login",
    expectedHomePattern: /\/partner(?:\/|$)/,
    sampleRoutes: ["/partner/dashboard", "/partner/leads", "/partner/prospects", "/partner/demos", "/partner/onboarding", "/partner/wallet"],
    dedicatedShell: "PartnerWorkspaceLayout",
  },
  // School roles (26 active in role-registry.ts)
  {
    roleKey: "SCHOOL_OWNER",
    displayName: "School Owner",
    context: "SCHOOL",
    envPrefix: "SUNRISE_SCHOOL_OWNER",
    loginPath: "/login",
    expectedHomePattern: /\/portal(?:\/dashboard)?$/,
    sampleRoutes: ["/portal/dashboard", "/portal/students", "/portal/hr", "/portal/finance", "/portal/settings/school"],
    dedicatedShell: "SchoolPortalLayout",
  },
  {
    roleKey: "SCHOOL_ADMIN",
    displayName: "School Admin",
    context: "SCHOOL",
    envPrefix: "SUNRISE_SCHOOL_ADMIN",
    loginPath: "/login",
    expectedHomePattern: /\/portal(?:\/dashboard)?$/,
    sampleRoutes: ["/portal/dashboard", "/portal/students", "/portal/admissions", "/portal/settings/users", "/portal/settings/roles"],
    dedicatedShell: "SchoolPortalLayout",
  },
  {
    roleKey: "BRANCH_ADMIN",
    displayName: "Branch Admin",
    context: "SCHOOL",
    envPrefix: "SUNRISE_BRANCH_ADMIN",
    loginPath: "/login",
    expectedHomePattern: /\/portal(?:\/dashboard)?$/,
    sampleRoutes: ["/portal/dashboard", "/portal/students", "/portal/admissions", "/portal/attendance"],
    dedicatedShell: "SchoolPortalLayout",
  },
  {
    roleKey: "PRINCIPAL",
    displayName: "Principal",
    context: "SCHOOL",
    envPrefix: "SUNRISE_PRINCIPAL",
    loginPath: "/login",
    expectedHomePattern: /\/portal(?:\/dashboard)?$/,
    sampleRoutes: ["/portal/dashboard", "/portal/academics", "/portal/examinations", "/portal/attendance", "/portal/lms"],
    dedicatedShell: "SchoolPortalLayout",
  },
  {
    roleKey: "VICE_PRINCIPAL",
    displayName: "Vice Principal",
    context: "SCHOOL",
    envPrefix: "SUNRISE_VICE_PRINCIPAL",
    loginPath: "/login",
    expectedHomePattern: /\/portal(?:\/dashboard)?$/,
    sampleRoutes: ["/portal/dashboard", "/portal/academics", "/portal/timetable", "/portal/attendance"],
    dedicatedShell: "SchoolPortalLayout",
  },
  {
    roleKey: "ACADEMIC_COORDINATOR",
    displayName: "Academic Coordinator",
    context: "SCHOOL",
    envPrefix: "SUNRISE_ACADEMIC_COORDINATOR",
    loginPath: "/login",
    expectedHomePattern: /\/portal(?:\/dashboard)?$/,
    sampleRoutes: ["/portal/dashboard", "/portal/classes", "/portal/sections", "/portal/subjects", "/portal/timetable", "/portal/lms"],
    dedicatedShell: "SchoolPortalLayout",
  },
  {
    roleKey: "EXAMINATION_CONTROLLER",
    displayName: "Examination Controller",
    context: "SCHOOL",
    envPrefix: "SUNRISE_EXAMINATION_CONTROLLER",
    loginPath: "/login",
    expectedHomePattern: /\/portal(?:\/dashboard)?$/,
    sampleRoutes: ["/portal/dashboard", "/portal/examinations", "/portal/examinations/marks-entry", "/portal/examinations/results", "/portal/examinations/report-cards"],
    dedicatedShell: "SchoolPortalLayout",
  },
  {
    roleKey: "TEACHER",
    displayName: "Teacher",
    context: "SCHOOL",
    envPrefix: "SUNRISE_TEACHER",
    loginPath: "/login",
    expectedHomePattern: /\/portal\/teacher/,
    sampleRoutes: ["/portal/teacher", "/portal/teacher/classes", "/portal/teacher/attendance", "/portal/teacher/homework", "/portal/teacher/marks", "/portal/teacher/schedule"],
    dedicatedShell: "TeacherPortalShell",
  },
  {
    roleKey: "CLASS_TEACHER",
    displayName: "Class Teacher",
    context: "SCHOOL",
    envPrefix: "SUNRISE_CLASS_TEACHER",
    loginPath: "/login",
    expectedHomePattern: /\/portal\/teacher/,
    sampleRoutes: ["/portal/teacher", "/portal/teacher/class-teacher", "/portal/teacher/attendance", "/portal/teacher/students"],
    dedicatedShell: "TeacherPortalShell",
  },
  {
    roleKey: "ACCOUNTANT",
    displayName: "Accountant",
    context: "SCHOOL",
    envPrefix: "SUNRISE_ACCOUNTANT",
    loginPath: "/login",
    expectedHomePattern: /\/portal(?:\/dashboard)?$/,
    sampleRoutes: ["/portal/dashboard", "/portal/finance", "/portal/finance/fees/structures", "/portal/finance/fees/collect", "/portal/finance/reports"],
    dedicatedShell: "SchoolPortalLayout",
  },
  {
    roleKey: "HR_MANAGER",
    displayName: "HR Manager",
    context: "SCHOOL",
    envPrefix: "SUNRISE_HR",
    loginPath: "/login",
    expectedHomePattern: /\/portal(?:\/dashboard)?$/,
    sampleRoutes: ["/portal/dashboard", "/portal/hr", "/portal/employees", "/portal/hr/departments", "/portal/leave", "/portal/payroll"],
    dedicatedShell: "SchoolPortalLayout",
  },
  {
    roleKey: "RECEPTIONIST",
    displayName: "Receptionist",
    context: "SCHOOL",
    envPrefix: "SUNRISE_RECEPTIONIST",
    loginPath: "/login",
    expectedHomePattern: /\/portal(?:\/dashboard)?$/,
    sampleRoutes: ["/portal/dashboard", "/portal/front-office", "/portal/admissions"],
    dedicatedShell: "SchoolPortalLayout",
  },
  {
    roleKey: "ADMISSION_MANAGER",
    displayName: "Admission Manager",
    context: "SCHOOL",
    envPrefix: "SUNRISE_ADMISSION_MANAGER",
    loginPath: "/login",
    expectedHomePattern: /\/portal(?:\/dashboard)?$/,
    sampleRoutes: ["/portal/dashboard", "/portal/admissions", "/portal/students", "/portal/guardians"],
    dedicatedShell: "SchoolPortalLayout",
  },
  {
    roleKey: "LIBRARIAN",
    displayName: "Librarian",
    context: "SCHOOL",
    envPrefix: "SUNRISE_LIBRARIAN",
    loginPath: "/login",
    expectedHomePattern: /\/portal\/library/,
    sampleRoutes: ["/portal/library", "/portal/library/catalog", "/portal/library/copies", "/portal/library/issue", "/portal/library/members"],
    dedicatedShell: "LibrarianPortalShell",
  },
  {
    roleKey: "TRANSPORT_MANAGER",
    displayName: "Transport Manager",
    context: "SCHOOL",
    envPrefix: "SUNRISE_TRANSPORT_MANAGER",
    loginPath: "/login",
    expectedHomePattern: /\/portal(?:\/dashboard)?$/,
    sampleRoutes: ["/portal/dashboard", "/portal/transport"],
    dedicatedShell: "SchoolPortalLayout",
  },
  {
    roleKey: "TRANSPORT_DRIVER",
    displayName: "Transport Driver",
    context: "SCHOOL",
    envPrefix: "SUNRISE_TRANSPORT_DRIVER",
    loginPath: "/login",
    expectedHomePattern: /\/portal(?:\/dashboard)?$/,
    sampleRoutes: ["/portal/dashboard", "/portal/transport", "/portal/employee"],
    dedicatedShell: "SchoolPortalLayout",
  },
  {
    roleKey: "BUS_ATTENDANT",
    displayName: "Bus Attendant",
    context: "SCHOOL",
    envPrefix: "SUNRISE_BUS_ATTENDANT",
    loginPath: "/login",
    expectedHomePattern: /\/portal(?:\/dashboard)?$/,
    sampleRoutes: ["/portal/dashboard", "/portal/transport", "/portal/employee"],
    dedicatedShell: "SchoolPortalLayout",
  },
  {
    roleKey: "HOSTEL_WARDEN",
    displayName: "Hostel Warden",
    context: "SCHOOL",
    envPrefix: "SUNRISE_HOSTEL_WARDEN",
    loginPath: "/login",
    expectedHomePattern: /\/portal(?:\/dashboard)?$/,
    sampleRoutes: ["/portal/dashboard", "/portal/hostel"],
    dedicatedShell: "SchoolPortalLayout",
  },
  {
    roleKey: "INVENTORY_MANAGER",
    displayName: "Inventory Manager",
    context: "SCHOOL",
    envPrefix: "SUNRISE_INVENTORY_MANAGER",
    loginPath: "/login",
    expectedHomePattern: /\/portal(?:\/dashboard)?$/,
    sampleRoutes: ["/portal/dashboard", "/portal/inventory"],
    dedicatedShell: "SchoolPortalLayout",
  },
  {
    roleKey: "INVENTORY_CLERK",
    displayName: "Inventory Clerk",
    context: "SCHOOL",
    envPrefix: "SUNRISE_INVENTORY_CLERK",
    loginPath: "/login",
    expectedHomePattern: /\/portal(?:\/dashboard)?$/,
    sampleRoutes: ["/portal/dashboard", "/portal/inventory"],
    dedicatedShell: "SchoolPortalLayout",
  },
  {
    roleKey: "PROCUREMENT_MANAGER",
    displayName: "Procurement Manager",
    context: "SCHOOL",
    envPrefix: "SUNRISE_PROCUREMENT_MANAGER",
    loginPath: "/login",
    expectedHomePattern: /\/portal(?:\/dashboard)?$/,
    sampleRoutes: ["/portal/dashboard", "/portal/procurement", "/portal/inventory"],
    dedicatedShell: "SchoolPortalLayout",
  },
  {
    roleKey: "ASSET_MANAGER",
    displayName: "Asset Manager",
    context: "SCHOOL",
    envPrefix: "SUNRISE_ASSET_MANAGER",
    loginPath: "/login",
    expectedHomePattern: /\/portal(?:\/dashboard)?$/,
    sampleRoutes: ["/portal/dashboard", "/portal/assets"],
    dedicatedShell: "SchoolPortalLayout",
  },
  {
    roleKey: "FRONT_OFFICE_STAFF",
    displayName: "Front Office Staff",
    context: "SCHOOL",
    envPrefix: "SUNRISE_EMPLOYEE",
    loginPath: "/login",
    expectedHomePattern: /\/portal(?:\/dashboard)?$/,
    sampleRoutes: ["/portal/dashboard", "/portal/front-office", "/portal/employee"],
    dedicatedShell: "SchoolPortalLayout",
  },
  {
    roleKey: "WEBSITE_MANAGER",
    displayName: "Website Manager",
    context: "SCHOOL",
    envPrefix: "SUNRISE_WEBSITE_MANAGER",
    loginPath: "/login",
    expectedHomePattern: /\/portal(?:\/dashboard)?$/,
    sampleRoutes: ["/portal/dashboard", "/portal/website", "/portal/website/pages", "/portal/website/cms", "/portal/website/seo"],
    dedicatedShell: "SchoolPortalLayout",
  },
  {
    roleKey: "STUDENT",
    displayName: "Student",
    context: "SCHOOL",
    envPrefix: "SUNRISE_STUDENT",
    loginPath: "/login",
    expectedHomePattern: /\/portal\/student/,
    sampleRoutes: ["/portal/student", "/portal/student/attendance", "/portal/student/homework", "/portal/student/timetable", "/portal/student/results", "/portal/student/documents", "/portal/student/profile"],
    dedicatedShell: "StudentPortalShell",
  },
  {
    roleKey: "PARENT",
    displayName: "Parent",
    context: "SCHOOL",
    envPrefix: "SUNRISE_PARENT",
    loginPath: "/login",
    expectedHomePattern: /\/portal\/parent/,
    sampleRoutes: ["/portal/parent", "/portal/parent/attendance", "/portal/parent/academics", "/portal/parent/fees", "/portal/parent/leave", "/portal/parent/meetings", "/portal/parent/documents"],
    dedicatedShell: "ParentPortalShell",
  },
];

export function resolveCredsForPrefix(envMap: Record<string, string>, target: RoleTestTarget) {
  const prefix = target.roleKey === "SCHOOL_ADMIN" ? "SUNRISE_SCHOOL_ADMIN" : target.envPrefix;
  if (target.context === "PLATFORM") {
    return {
      email: envMap[`${prefix}_EMAIL`],
      password: envMap[`${prefix}_PASSWORD`],
      totpSecret: envMap[`${prefix}_TOTP_SECRET`],
      schoolCode: undefined,
    };
  }
  return {
    email: envMap[`${prefix}_EMAIL`],
    password: envMap[`${prefix}_PASSWORD`],
    totpSecret: undefined,
    schoolCode: envMap[`${prefix}_CODE`] || "SPS-DEMO-001",
  };
}

export function generateTotp(secret: string): string {
  return new TOTP({ secret }).generate();
}

export async function loginRoleViaUI(
  page: Page,
  target: RoleTestTarget,
  envMap: Record<string, string>,
) {
  const creds = resolveCredsForPrefix(envMap, target);
  if (!creds.email || !creds.password) {
    throw new Error(`Missing QA credentials for role ${target.roleKey}`);
  }
  await page.goto(target.loginPath, { waitUntil: "networkidle" });
  await page.waitForTimeout(400);
  if (target.context === "PLATFORM") {
    const emailInput = target.roleKey === "SUPER_ADMIN"
      ? page.getByLabel(/Work email|Platform email/i)
      : page.getByLabel(/Email|Work email|Platform email/i);
    await emailInput.fill(creds.email);
    await page.getByLabel("Password", { exact: true }).fill(creds.password);
    const loginPromise = page.waitForResponse(
      (res) => new URL(res.url()).pathname === "/api/auth/login" && res.request().method() === "POST",
      { timeout: 30_000 },
    );
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    const res = await loginPromise;
    if ((res.status() === 401 || res.ok()) && creds.totpSecret) {
      const json = (await res.json().catch(() => ({}))) as {
        requiresTwoFactor?: boolean;
        data?: { requiresTwoFactor?: boolean };
      };
      if (json.requiresTwoFactor ?? json.data?.requiresTwoFactor) {
        const twoFaPromise = page.waitForResponse(
          (r) => new URL(r.url()).pathname === "/api/auth/two-factor" && r.request().method() === "POST",
          { timeout: 30_000 },
        );
        await page.getByLabel(/Verification code|Authenticator code|2FA|One-time/i).fill(generateTotp(creds.totpSecret));
        await page.getByRole("button", { name: /Verify/i }).click();
        const tfaRes = await twoFaPromise;
        if (!tfaRes.ok()) {
          throw new Error(`${target.roleKey} 2FA verification failed with HTTP ${tfaRes.status()}`);
        }
      }
    } else if (!res.ok()) {
      throw new Error(`${target.roleKey} UI login failed with HTTP ${res.status()}`);
    }
  } else {
    await page.getByLabel("School code").fill(creds.schoolCode || "SPS-DEMO-001");
    await page.getByLabel("Username or email").fill(creds.email);
    await page.getByLabel("Password", { exact: true }).fill(creds.password);
    const loginPromise = page.waitForResponse(
      (res) => new URL(res.url()).pathname === "/api/auth/login" && res.request().method() === "POST",
      { timeout: 30_000 },
    );
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    const res = await loginPromise;
    if (!res.ok()) {
      throw new Error(`${target.roleKey} UI login failed with HTTP ${res.status()}`);
    }
  }
  await page.waitForURL(target.expectedHomePattern, { timeout: 30_000 });
}

export async function loginSchoolAccountViaApi(
  context: BrowserContext,
  input: { schoolCode: string; identifier: string; password: string },
) {
  const res = await context.request.post("/api/auth/login", {
    data: {
      context: "school",
      schoolCode: input.schoolCode,
      identifier: input.identifier,
      password: input.password,
      deviceType: "WEB",
    },
  });
  expect(res.status(), `API login failed for ${input.identifier} (${input.schoolCode})`).toBe(200);
  return res.json();
}

export async function saveAuditScreenshot(page: Page, relPath: string) {
  const out = path.resolve(repoRoot, "qa-reports/screenshots", relPath);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  await page.screenshot({ path: out, fullPage: true });
  return `qa-reports/screenshots/${relPath}`;
}

export function attachDiagnostics(page: Page) {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const serverErrors: Array<{ url: string; status: number }> = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => pageErrors.push(err.message));
  page.on("response", (res) => {
    if (res.status() >= 500) {
      serverErrors.push({ url: new URL(res.url()).pathname, status: res.status() });
    }
  });
  return { consoleErrors, pageErrors, serverErrors };
}
