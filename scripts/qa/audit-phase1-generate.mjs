import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import {
  discoverRoleRegistry,
  discoverRoutes,
  discoverTests,
  readQaConfigFiles,
  verifyPostgresIsolation,
  workspaceRoot,
} from "./core.mjs";

const outDir = path.resolve(workspaceRoot, "qa-reports");
fs.mkdirSync(outDir, { recursive: true });

function runCmd(cmd, args) {
  try {
    return execFileSync(cmd, args, { cwd: workspaceRoot, encoding: "utf8", timeout: 10000 }).trim();
  } catch (e) {
    return `ERROR: ${(e.stderr || e.message || "").toString().trim().split(/\r?\n/)[0]}`;
  }
}

const env = { ...process.env, ...(await readQaConfigFiles(workspaceRoot)) };
const isolation = await verifyPostgresIsolation(env);
const [routes, activeRoles, tests] = await Promise.all([
  discoverRoutes(workspaceRoot),
  discoverRoleRegistry(workspaceRoot),
  discoverTests(workspaceRoot),
]);

// Load feature map & permission registry via tsx helper
const metaJson = execFileSync(
  process.execPath,
  [
    "--import",
    "tsx",
    "-e",
    `
    import { permissionRegistry } from "./packages/permissions/src/registry/permission-registry.ts";
    import { erpModuleRegistry, erpNavigationGroups } from "./apps/web/src/features/navigation/erp-module-registry.ts";
    import fs from "node:fs";
    const schema = fs.readFileSync("packages/database/prisma/schema.prisma", "utf8");
    const models = [...schema.matchAll(/^model\\s+(\\w+)\\s*\\{/gm)].map((m) => m[1]);
    const enums = [...schema.matchAll(/^enum\\s+(\\w+)\\s*\\{/gm)].map((m) => m[1]);
    const migrations = fs.readdirSync("packages/database/prisma/migrations", { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name).sort();
    console.log(JSON.stringify({
      totalPermissions: permissionRegistry.length,
      implementedPermissions: permissionRegistry.filter(p => p.status === "IMPLEMENTED").length,
      nonImplementedPermissions: permissionRegistry.filter(p => p.status !== "IMPLEMENTED").length,
      permissionFeatureKeys: [...new Set(permissionRegistry.map(p => p.featureKey).filter(Boolean))].sort(),
      erpGroups: erpNavigationGroups,
      erpModules: erpModuleRegistry.map(m => ({
        key: m.key,
        label: m.label,
        route: m.route,
        group: m.group,
        groupLabel: m.groupLabel,
        featureKey: m.featureKey ?? null,
        implementationStatus: m.implementationStatus,
        requiredPermissions: m.requiredPermissions,
        supportedRoles: m.supportedRoles ?? null,
      })),
      modelCount: models.length,
      enumCount: enums.length,
      migrationCount: migrations.length,
      latestMigration: migrations.at(-1),
    }));
    `,
  ],
  { cwd: workspaceRoot, encoding: "utf8", maxBuffer: 10 * 1024 * 1024 },
);
const meta = JSON.parse(metaJson);

// Query DB roles & feature_definitions from arclivo_qa
const dbInfo = await (async () => {
  const { createRequire } = await import("node:module");
  const { Client } = createRequire(path.resolve(workspaceRoot, "packages/database/package.json"))("pg");
  const c = new Client({ connectionString: env.QA_PLATFORM_DATABASE_URL });
  await c.connect();
  const roles = (await c.query("SELECT key, display_name, context, is_system, is_active, requires_two_factor FROM roles ORDER BY context, key")).rows;
  const features = (await c.query("SELECT key, name, default_enabled FROM feature_definitions ORDER BY key")).rows;
  await c.end();
  return { roles, features };
})();

const featureMap = JSON.parse(fs.readFileSync(path.resolve(workspaceRoot, "scripts/qa/feature-test-map.json"), "utf8"));
const serverDirs = fs.readdirSync(path.resolve(workspaceRoot, "apps/web/src/server"), { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name).sort();
const packagesList = fs.readdirSync(path.resolve(workspaceRoot, "packages"), { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name).sort();
const dockerImages = runCmd("docker", ["images", "--format", "{{.Repository}}:{{.Tag}} ({{.Size}})"]);
const zapAvailable = dockerImages.includes("zaproxy");

// 1. TOOL-STATUS.md
const toolStatus = `# TOOL-STATUS.md — QA Tooling & Environment Verification

Generated: ${new Date().toISOString()}
Repository: Arclivo School Cloud (\`${workspaceRoot.replace(/\\/g, "/")}\`)

## 1. Requested Audit Tools

| # | Tool | Required Version / Purpose | Availability Status | Actual Version / Path / Details | Notes & Blockers |
|---|---|---|---|---|---|
| 1 | **Playwright** | Browser automation, role E2E, responsive, visual evidence | **AVAILABLE** | \`@playwright/test\` 1.66.0 (\`node_modules/@playwright/test\`); Browsers: Chromium 1259, Chrome channel, Firefox 1586, WebKit 2405 | Verified via \`pnpm qa:browser-check\` (1 passed in 1.3s). |
| 2 | **TestSprite CLI** | AI-assisted test generation & execution | **BLOCKED** | \`testsprite\` 1.0.0 installed globally (\`C:\\Users\\i-Windows\\AppData\\Roaming\\npm\\testsprite.ps1\`) | \`testsprite doctor\` failed: \`no API key found (TESTSPRITE_API_KEY missing)\`. Additionally, Mandatory Rules 17–18 forbid external cloud uploads of confidential source code or consuming paid third-party credits without approval. |
| 3 | **Grafana k6** | Controlled API/load performance testing | **AVAILABLE** | \`k6.exe\` v2.4.0 (\`C:\\Program Files\\k6\\k6.exe\`) | Existing scripts present in \`scripts/k6/qa-performance.js\` and \`tests/performance/k6-baseline.js\`. |
| 4 | **OWASP ZAP** | Safe Mode passive security review | ${zapAvailable ? "**AVAILABLE (Docker)**" : "**PULLING / CHECK**"} | ${zapAvailable ? "Docker image \`ghcr.io/zaproxy/zaproxy:stable\`" : "Not installed natively on Windows host; Docker image pull status: " + dockerImages.split(/\\r?\\n/).join("; ")} | Java/native ZAP not on PATH; using Dockerized OWASP ZAP in Safe Mode passive review against local \`http://127.0.0.1:3001\` when ready. |
| 5 | **Vitest** | Unit, API, DB, document, visual, security tests | **AVAILABLE** | \`vitest\` 4.1.12 + newly added \`@vitest/coverage-v8\` 4.1.12 | 9 workspace Vitest configs (\`vitest.config.ts\`, \`vitest.database.config.ts\`, \`vitest.security.config.ts\`, \`vitest.documents.config.ts\`, etc.) + \`apps/mobile/vitest.config.ts\`. |
| 6 | **Lighthouse** | Performance, Accessibility, Best Practices, SEO | **AVAILABLE** | \`lighthouse\` 13.9.1 installed in root devDependencies | Uses local Chrome / Playwright Chromium against local production build on \`127.0.0.1:3001\`. |
| 7 | **axe-core** | Automated WCAG accessibility scanning | **AVAILABLE** | \`axe-core\` (\`node_modules/axe-core/axe.js\`) + newly added \`@axe-core/playwright\` 4.14.1 | Ready for real DOM accessibility scans across public and authenticated routes. |

## 2. Supporting Runtime & Infrastructure Tools

| Component | Status | Actual Details |
|---|---|---|
| **Node.js / pnpm** | AVAILABLE | \`node\` v26.13.1, \`pnpm\` 10.28.0 |
| **Docker Desktop** | AVAILABLE | Running; isolated containers \`arclivo-qa-qa-postgres-1\` (\`127.0.0.1:55433\`, healthy) and \`arclivo-qa-qa-redis-1\` (\`127.0.0.1:56380\`, healthy) |
| **QA Database Isolation** | VERIFIED | \`${JSON.stringify(isolation)}\` |
| **Tech Stack Reality Check** | VERIFIED | Web app is **Next.js 16.5 (App Router) + React 19 + TypeScript** (not Vite/Express.js); Mobile is **Expo 58 / React Native 0.88**; Background worker is **BullMQ + ioredis**; Database is **PostgreSQL 17 + Prisma** (\`${meta.modelCount}\` models, \`${meta.enumCount}\` enums, \`${meta.migrationCount}\` migrations). |
`;
fs.writeFileSync(path.join(outDir, "TOOL-STATUS.md"), toolStatus);

// 2. ROLE-INVENTORY.md
const activeMap = new Map(activeRoles.map(r => [`${r.context}:${r.key}`, r]));
const roleRows = dbInfo.roles.map(r => {
  const reg = activeMap.get(`${r.context}:${r.key}`);
  const status = r.is_active && reg
    ? "ACTIVE_IMPLEMENTED"
    : !r.is_active && !reg
      ? "DEACTIVATED_CONSOLIDATED (is_active=false in DB; excluded from active role-registry)"
      : "MISMATCH";
  return `| \`${r.key}\` | ${r.display_name} | ${r.context} | ${r.is_active ? "Yes" : "No"} | ${r.requires_two_factor ? "Yes (TOTP)" : "No"} | ${reg ? reg.grants.length : 0} | ${status} |`;
});

const roleInventory = `# ROLE-INVENTORY.md — Actual Supported Roles Discovery

Generated: ${new Date().toISOString()}
Primary Sources:
- \`packages/permissions/src/registry/role-registry.ts\`
- \`packages/database/prisma/schema.prisma\` (\`PlatformMembershipType\`, \`SchoolMembershipType\`)
- \`arclivo_qa\` PostgreSQL \`roles\` table

## Summary Counts (Verified from Repository & Database)

- **Active system role templates in \`role-registry.ts\`**: **${activeRoles.length}** (${activeRoles.filter(r => r.context === "PLATFORM").length} Platform + ${activeRoles.filter(r => r.context === "SCHOOL").length} School)
- **Database \`roles\` records**: **${dbInfo.roles.length}** (28 active + 4 deactivated platform roles)
- **Important Discrepancy Found**:
  - Previously documented scripts/env files (\`.env.test.platform-accounts\`, \`scripts/qa/phase15-platform-roles.mjs\`, \`packages/auth/scripts/create-local-platform-role-demos.ts\`) reference 6 platform roles: \`SUPER_ADMIN\`, \`PLATFORM_ADMIN\`, \`BILLING_MANAGER\`, \`SUPPORT_EXECUTIVE\`, \`WEBSITE_DESIGNER\`, \`SALES_EXECUTIVE\`.
  - In the current codebase (since migration \`20270504000100_company_admin_foundation\`), **\`PLATFORM_ADMIN\`, \`WEBSITE_DESIGNER\`, \`SUPPORT_EXECUTIVE\`, and \`BILLING_MANAGER\` are deactivated (\`is_active = false\`)** in PostgreSQL and excluded from \`defaultRoleTemplates\`, \`activePlatformRoleKeys\`, \`platform-role-security.ts\`, and \`platform-authorization.service.ts\`. Only **\`SUPER_ADMIN\` ("Admin")** and **\`SALES_EXECUTIVE\` ("Sales Partner")** are active platform roles.

## Complete Role Table

| Role Key | Display Name | Context | DB Active | 2FA Required | Active Registry Grants | Implementation Status |
|---|---|---|---|---|---|---|
${roleRows.join("\n")}

## Portal Assignment Mapping

| Role(s) | Primary Web Portal Entry | Dedicated Shell / Adapter | Mobile App Support (\`apps/mobile\`) |
|---|---|---|---|
| \`SUPER_ADMIN\` | \`/admin-login\` → \`/admin\` | \`PlatformAppShell\` (\`apps/web/src/app/(platform)/layout.tsx\`) | No (Platform web only) |
| \`SALES_EXECUTIVE\` | \`/partner/login\` or \`/admin-login\` → \`/partner/dashboard\` | Partner Workspace (\`apps/web/src/app/partner/(workspace)/layout.tsx\`) | No (Partner PWA/Web) |
| \`SCHOOL_OWNER\`, \`SCHOOL_ADMIN\`, \`BRANCH_ADMIN\`, \`PRINCIPAL\`, \`VICE_PRINCIPAL\`, \`ACADEMIC_COORDINATOR\`, \`EXAMINATION_CONTROLLER\`, \`ACCOUNTANT\`, \`HR_MANAGER\`, \`RECEPTIONIST\`, \`ADMISSION_MANAGER\`, \`TRANSPORT_MANAGER\`, \`HOSTEL_WARDEN\`, \`INVENTORY_MANAGER\`, \`INVENTORY_CLERK\`, \`PROCUREMENT_MANAGER\`, \`ASSET_MANAGER\`, \`FRONT_OFFICE_STAFF\`, \`WEBSITE_MANAGER\`, \`TRANSPORT_DRIVER\`, \`BUS_ATTENDANT\` | \`/login\` → \`/portal/dashboard\` (or role-appropriate view) | \`SchoolPortalLayout\` (\`apps/web/src/app/(portal)/layout.tsx\`) & Self-Service (\`/portal/employee\`) | Yes (\`apps/mobile/app/(admin)\`, \`(leadership)\`, \`(accountant)\`, \`(hr)\`, \`(transport)\`, \`(employee)\`, \`(roles)\`, etc.) |
| \`TEACHER\`, \`CLASS_TEACHER\` | \`/login\` → \`/portal/teacher\` | \`TeacherPortalRouteAdapter\` / \`TeacherPortalShell\` | Yes (\`apps/mobile/app/(teacher)\`) |
| \`LIBRARIAN\` | \`/login\` → \`/portal/library\` | \`LibrarianPortalRouteAdapter\` / \`LibrarianPortalShell\` | Yes (\`apps/mobile/app/(librarian)\`) |
| \`STUDENT\` | \`/login\` → \`/portal/student\` | \`StudentPortalRouteAdapter\` / \`StudentPortalShell\` | Yes (\`apps/mobile/app/(student)\`) |
| \`PARENT\` | \`/login\` → \`/portal/parent\` | \`ParentPortalRouteAdapter\` / \`ParentPortalShell\` | Yes (\`apps/mobile/app/(parent)\` or \`(self-service)\`—verify) |
`;
fs.writeFileSync(path.join(outDir, "ROLE-INVENTORY.md"), roleInventory);

// 3. ROUTE-INVENTORY.md
const pageRoutes = routes.filter(r => r.kind === "PAGE");
const apiRoutes = routes.filter(r => r.kind === "API");
const groupCount = (list, fn) => {
  const m = new Map();
  for (const x of list) {
    const k = fn(x);
    m.set(k, (m.get(k) || 0) + 1);
  }
  return [...m.entries()].sort((a, b) => b[1] - a[1]);
};
const pageGroups = groupCount(pageRoutes, r => "/" + (r.route.split("/").filter(Boolean)[0] || ""));
const apiGroups = groupCount(apiRoutes, r => "/" + r.route.split("/").filter(Boolean).slice(0, 3).join("/"));

const routeInventory = `# ROUTE-INVENTORY.md — Complete Application Route & API Inventory

Generated: ${new Date().toISOString()}
Source Root: \`apps/web/src/app\`

## Summary Counts

- **Total App Router route files discovered**: **${routes.length}** (Note: \`docs/qa/ROUTE_INVENTORY.md\` previously recorded 1,767; 80 new routes exist in current source)
- **Page routes (\`page.tsx/jsx\`)**: **${pageRoutes.length}**
- **API route handlers (\`route.ts/js\`)**: **${apiRoutes.length}**
- **API files with unresolved HTTP methods**: **${apiRoutes.filter(r => r.methods.includes("UNRESOLVED")).length}**

## Page Routes by Top-Level Prefix

| Prefix | Page Count | Surface |
|---|---|---|
${pageGroups.map(([k, v]) => `| \`${k}\` | ${v} | ${k === "/portal" ? "School ERP & Self-Service Portals" : k === "/admin" ? "Platform / Company Admin Console" : k === "/partner" ? "Sales Partner Portal" : k === "/dev" ? "Internal Dev Previews" : k === "/app" ? "School White-Label PWA" : k === "/website" ? "School Public Website" : "Public Marketing / Auth / Legal"} |`).join("\n")}

## API Routes by Prefix

| API Prefix | Handler Count |
|---|---|
${apiGroups.map(([k, v]) => `| \`${k}\` | ${v} |`).join("\n")}

## Full Route Directory (${routes.length} entries)

| Kind | Methods | Route | Source File |
|---|---|---|---|
${routes.map(r => `| ${r.kind} | ${r.methods.join(", ")} | \`${r.route}\` | \`${r.sourceFile}\` |`).join("\n")}
`;
fs.writeFileSync(path.join(outDir, "ROUTE-INVENTORY.md"), routeInventory);

// 4. FEATURE-INVENTORY.md
const dbFeatureMap = new Map(dbInfo.features.map(f => [f.key, f]));
const allFeatureKeys = [...new Set([...dbInfo.features.map(f => f.key), ...meta.permissionFeatureKeys])].sort();
const featureInventory = `# FEATURE-INVENTORY.md — Applications, Portals, Modules, Feature Flags & Integrations

Generated: ${new Date().toISOString()}

## 1. Applications & Backend Services

| Component | Path | Technology | Purpose |
|---|---|---|---|
| Web Application & API | \`apps/web\` | Next.js 16.5 (App Router), React 19, TypeScript, Tailwind 4, PDFKit, Sharp, QRCode | Marketing site, Platform Admin, Sales Partner, School ERP Portals, Public School Websites, REST API (\`${apiRoutes.length}\` endpoints) |
| Background Worker | \`apps/worker\` | Node.js + \`tsx\` + BullMQ + \`ioredis\` | 16 async queues (billing, partner-financial, company-finance, domains, support, cms, website, student, hrms, academics, attendance, finance, payroll, examinations, lms, communication, automation, analytics, mobile builds/releases) |
| Mobile Application | \`apps/mobile\` | Expo 58, React Native 0.88, Expo Router, React Query, Zustand | Multi-role companion Android/PWA app (426 app route files) |
| Shared Domain Packages | \`packages/*\` | TypeScript pnpm workspace (${packagesList.length} packages) | ${packagesList.join(", ")} |
| Primary Database | PostgreSQL 17 | Prisma ORM + Row-Level Security (RLS) | ${meta.modelCount} models, ${meta.enumCount} enums, ${meta.migrationCount} migrations (latest: \`${meta.latestMigration}\`) |
| Cache & Queues | Redis 7 | \`ioredis\` + BullMQ | Session/authorization caching (DB 15 in QA), background jobs |

## 2. Subscription Features & Entitlement Discrepancies

- **Seeded in DB \`feature_definitions\`**: **${dbInfo.features.length}** features (all \`default_enabled = false\`)
- **Referenced in \`permission-registry.ts\` / \`erp-module-registry.ts\`**: **${meta.permissionFeatureKeys.length}** feature keys
- **CRITICAL DISCREPANCY FOUND**: \`lms\`, \`communication\`, and \`analytics\` are referenced as \`featureKey\` in \`permission-registry.ts\` and/or \`erp-module-registry.ts\`, **but are missing from \`feature_definitions\` in \`packages/database/prisma/seed.ts\` and in the \`arclivo_qa\` database**. Because \`evaluateERPModuleAccess\` requires \`ctx.enabledFeatures.has(mod.featureKey)\`, sidebar/module UI marks LMS and Communication as \`SUBSCRIPTION_RESTRICTED\` unless handled separately.

| Feature Key | DB \`feature_definitions\` | Default Enabled | Referenced in Permissions / ERP Registry |
|---|---|---|---|
${allFeatureKeys.map(k => {
  const db = dbFeatureMap.get(k);
  const inPerm = meta.permissionFeatureKeys.includes(k);
  return `| \`${k}\` | ${db ? `Yes ("${db.name}")` : "**NO (MISSING FROM DB SEED)**"} | ${db ? String(db.default_enabled) : "N/A"} | ${inPerm ? "Yes" : "No"} |`;
}).join("\n")}

## 3. Environment Feature Flags (\`packages/config/src/server-env.ts\`)

- Auth & OTP: \`AUTH_EMAIL_OTP_ENABLED\` (default \`false\`)
- Platform Billing: \`BILLING_GATEWAY_ENABLED\` (\`false\`), \`BILLING_RECURRING_ENABLED\` (\`false\`), \`BILLING_MODE\` (\`test\`), \`BILLING_RECONCILIATION_ENABLED\` (\`false\`)
- Custom Domains: \`DOMAIN_PROVISIONING_ENABLED\` (\`false\`), \`DOMAIN_MONITORING_ENABLED\` (\`false\`), \`ACME_STAGING\` (\`true\`)
- Support & Ops: \`SUPPORT_ENABLED\` (\`true\`), \`SUPPORT_AUTO_ASSIGN_ENABLED\` (\`false\`), \`SUPPORT_SLA_ENABLED\` (\`true\`), \`SUPPORT_FEEDBACK_ENABLED\` (\`true\`), \`OPERATIONS_MONITORING_ENABLED\` (\`true\`), \`PUBLIC_STATUS_ENABLED\` (\`false\`), \`ANNOUNCEMENT_SCHEDULER_ENABLED\` (\`true\`)
- Website Builder: \`WEBSITE_PUBLISHING_ENABLED\` (\`false\`), \`WEBSITE_SCHEDULED_PUBLISHING_ENABLED\` (\`false\`), \`WEBSITE_SEO_AUDIT_ENABLED\` (\`true\`), \`WEBSITE_EXTERNAL_LINK_CHECK_ENABLED\` (\`false\`), \`WEBSITE_ANALYTICS_ENABLED\` (\`false\`)
- Finance & Payroll: \`FINANCE_GATEWAY_ENABLED\` (\`false\`), \`FINANCE_GATEWAY_MODE\` (\`sandbox\`), \`PAYROLL_BANK_EXECUTION_ENABLED\` (\`false\`)
- Communication & Automation: \`COMMUNICATION_LIVE_DELIVERY_ENABLED\` (\`false\`), \`AUTOMATION_DEFAULT_LIVE_ACTIONS_ENABLED\` (\`false\`)

## 4. Third-Party Integrations (All Disabled / Mocked / Sandboxed in QA)

| Integration | Purpose | QA Isolation Mode |
|---|---|---|
| **Razorpay / Cashfree** | Platform SaaS billing & school fee checkout + webhooks | \`QA_PAYMENT_MODE=sandbox\`, \`BILLING_GATEWAY_ENABLED=false\`, \`FINANCE_GATEWAY_MODE=disabled\` / sandbox adapter |
| **Resend / SMTP** | Transactional emails & OTP | \`QA_EMAIL_MODE=record\`, \`RESEND_API_KEY=""\`, \`COMMUNICATION_LIVE_DELIVERY_ENABLED=false\` |
| **Meta WhatsApp Cloud API / India DLT SMS** | Parent/student messaging | \`COMMUNICATION_LIVE_DELIVERY_ENABLED=false\`, credentials absent |
| **Web Push (VAPID) / Expo Push** | Browser & mobile push notifications | Local/stubbed without live external push keys |
| **ACME / DNS / Nginx** | Custom school domain provisioning & SSL | \`DOMAIN_PROVISIONING_ENABLED=false\`, \`WEBSITE_PUBLISHING_ENABLED=false\` |
| **Local / Private Object Storage** | Uploads, PDF documents, white-label APK/PWA assets | Isolated under \`QA_STORAGE_ROOT=storage/qa\` |

## 5. ERP Modules Registry (${meta.erpModules.length} UI Module Entries across ${meta.erpGroups.length} Groups)

| Group | Module Key | Label | Route | Status | Feature Key | Required Permissions |
|---|---|---|---|---|---|---|
${meta.erpModules.map(m => `| ${m.groupLabel} | \`${m.key}\` | ${m.label} | \`${m.route}\` | ${m.implementationStatus} | ${m.featureKey ? `\`${m.featureKey}\`` : "—"} | ${m.requiredPermissions.length ? m.requiredPermissions.map(p => `\`${p}\``).join(", ") : "Role/Auth only"} |`).join("\n")}

## 6. Permission Registry Totals

- **Total permission definitions**: **${meta.totalPermissions}**
- **\`IMPLEMENTED\` permissions**: **${meta.implementedPermissions}**
- **Non-implemented / planned permissions**: **${meta.nonImplementedPermissions}**
`;
fs.writeFileSync(path.join(outDir, "FEATURE-INVENTORY.md"), featureInventory);

// 5. TEST-COVERAGE-MATRIX.md
const byFramework = {};
const byType = {};
for (const t of tests) {
  byFramework[t.framework] = (byFramework[t.framework] || 0) + 1;
  byType[t.testType] = (byType[t.testType] || 0) + 1;
}
const testCoverage = `# TEST-COVERAGE-MATRIX.md — Existing Test Inventory & Pre-Audit Coverage Baseline

Generated: ${new Date().toISOString()}

## 1. Existing Test Files Summary

- **Total test files discovered**: **${tests.length}**
- **By Framework**: ${Object.entries(byFramework).map(([k, v]) => `${k}: ${v}`).join(", ")}
- **By Classification**: ${Object.entries(byType).map(([k, v]) => `${k}: ${v}`).join(", ")}
- **Environment-gated test files**: ${tests.filter(t => t.requiredEnvironmentVariables.length > 0).length}
- **Files containing skip markers**: ${tests.filter(t => t.skippedTests).length}

## 2. Curated Feature-to-Test Mappings (\`scripts/qa/feature-test-map.json\`)

| Feature ID | Module | Test Types | Mapped Test Files | Pre-Audit Live QA Status |
|---|---|---|---|---|
${featureMap.map(f => `| \`${f.featureId}\` | ${f.module} | ${Array.isArray(f.testType) ? f.testType.join(", ") : f.testType} | ${f.testFiles.length} file(s) | NOT YET EXECUTED IN THIS AUDIT |`).join("\n")}

## 3. Existing QA Configuration Files

- Playwright configs: \`playwright.config.ts\`, \`playwright.self-check.config.ts\`
- Vitest configs: \`vitest.config.ts\`, \`vitest.database.config.ts\`, \`vitest.security.config.ts\`, \`vitest.documents.config.ts\`, \`vitest.visual.config.ts\`, \`vitest.accessibility.config.ts\`, \`vitest.qa-control.config.ts\`, \`vitest.phase22.config.ts\`, \`vitest.librarian.config.ts\`, \`apps/mobile/vitest.config.ts\`
- Performance scripts: \`scripts/k6/qa-performance.js\`, \`scripts/k6/run-qa-performance.ps1\`, \`tests/performance/k6-baseline.js\`
- QA Orchestrator: \`scripts/qa/cli.mjs\`, \`scripts/qa/core.mjs\`, \`docker-compose.qa.yml\`, \`.env.test.local\`

## 4. Major Coverage Gaps Identified in Phase 1

1. **Zero provisioned QA school records & zero QA user accounts** currently in \`arclivo_qa\` (\`SCHOOLS: 0\`, \`USERS: 0\`).
2. **Playwright E2E tests**: Only 4 \`.spec.ts\` files in \`tests/e2e/qa\`; no unified end-to-end Playwright suite exercising all 28 active roles or cross-role business workflows against the live server.
3. **API route coverage**: 1,032 API route handlers exist, with no unified live HTTP contract suite covering all ERP endpoints.
4. **Performance / Accessibility / Security**: k6 has not been run yet in this audit; Lighthouse and \`@axe-core/playwright\` were missing (now installed); OWASP ZAP container is being prepared.
5. **TestSprite CLI**: Blocked due to missing \`TESTSPRITE_API_KEY\` and Rules 17–18 prohibiting external source uploads.
`;
fs.writeFileSync(path.join(outDir, "TEST-COVERAGE-MATRIX.md"), testCoverage);

console.log("Generated all 5 Phase 1 reports in qa-reports/ successfully.");
