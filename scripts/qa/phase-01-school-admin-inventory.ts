import { mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, relative, resolve, sep } from "node:path";
import { getRoleTemplate } from "../../packages/permissions/src/registry/role-registry.ts";
import { erpModuleRegistry, evaluateERPModuleAccess } from "../../apps/web/src/features/navigation/erp-module-registry.ts";

const root = process.cwd();
const portalRoot = resolve(root, "apps/web/src/app/(portal)/portal");
const apiRoot = resolve(root, "apps/web/src/app/api/v1/school");
const mobileRoot = resolve(root, "apps/mobile/app/(admin)");
function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = resolve(dir, entry.name);
    return entry.isDirectory() ? walk(path) : [path];
  });
}
function routeFromPage(file: string, base: string): string {
  const rel = relative(base, file).split(sep).join("/").replace(/\/page\.tsx$/, "");
  return `/portal${rel ? `/${rel}` : ""}`;
}
const role = getRoleTemplate("SCHOOL_ADMIN");
if (!role) throw new Error("SCHOOL_ADMIN role template is missing");
const permissions = new Set(role.permissions.map((grant) => grant.permissionKey));
const enabledFeatures = new Set(erpModuleRegistry.flatMap((module) => module.featureKey ? [module.featureKey] : []));
const evaluated = erpModuleRegistry.map((module) => evaluateERPModuleAccess(module, {
  schoolStatus: "ACTIVE",
  permissions,
  enabledFeatures,
  roleKeys: new Set(["SCHOOL_ADMIN"]),
}));
const modules = evaluated.filter((module) => module.accessible);
const denied = evaluated.filter((module) => !module.accessible);
const pages = walk(portalRoot).filter((file) => /(^|[\\/])page\.tsx$/.test(file)).sort();
const apiRoutes = walk(apiRoot).filter((file) => /(^|[\\/])route\.ts$/.test(file)).sort();
const mobileScreens = walk(mobileRoot).filter((file) => file.endsWith(".tsx") && !file.endsWith("_layout.tsx")).sort();
const lines = [
  "# School Admin feature inventory",
  "",
  "Generated from the checked-in role template, ERP navigation registry, route files and mobile admin route files. This is a source inventory, not proof of authenticated runtime behavior.",
  "",
  `- Role template: \`${role.key}\` (${role.displayName}), ${permissions.size} permission grants in the current registry.` ,
  `- ERP navigation registry: ${erpModuleRegistry.length} modules total; ${modules.length} pass the role and permission filter with an ACTIVE school and every registered subscription feature enabled; ${denied.length} are excluded by role/permission.` ,
  `- Shared portal page files: ${pages.length}. These include other school roles and dynamic routes; route-level authorization determines whether School Admin may open them.` ,
  `- School API route files: ${apiRoutes.length} under \`apps/web/src/app/api/v1/school\`; this is the school API surface and includes non-admin workflows.` ,
  `- Android admin screen files: ${mobileScreens.length} (the layout is listed separately). PWA uses the website portal and shared web manifest/service worker.` ,
  "",
  "## Navigation modules eligible for School Admin",
  "",
  "The availability evaluation below deliberately enables all registered plan features to isolate role and permission eligibility. Runtime access can be narrower because of subscription, school status, branch/session context, or route-level policy.",
  "",
  "| Group | Module key | Label | Route | Registry status |",
  "| --- | --- | --- | --- | --- |",
  ...modules.map((module) => `| ${module.group} | \`${module.key}\` | ${module.label.replaceAll("|", "\\|")} | \`${module.route}\` | ${module.implementationStatus} |`),
  "",
  "## Registry entries excluded for this role",
  "",
  ...denied.map((module) => `- \`${module.key}\` — ${module.reason}`),
  "",
  "## Android admin screens",
  "",
  ...mobileScreens.map((file) => `- \`${relative(root, file).split(sep).join("/")}\``),
  "",
  `- Layout: \`${relative(root, resolve(mobileRoot, "_layout.tsx")).split(sep).join("/")}\` (five tabs: Home, People, Manage, Approvals, More; capability-filtered tabs may be hidden).`,
  "",
  "## Shared portal page route file inventory",
  "",
  "Each entry is a page file under the portal route tree. Dynamic segments remain bracketed. The list is intentionally not labeled as School Admin-only because it also contains teacher, student, parent, and other school workspaces.",
  "",
  ...pages.map((file) => `- \`${routeFromPage(file, portalRoot)}\` — \`${relative(root, file).split(sep).join("/")}\``),
  "",
  "## Backend and persistence boundaries",
  "",
  "- Web portal pages and API handlers live in `apps/web/src/app/(portal)/portal` and `apps/web/src/app/api/v1/school`; server services are in `apps/web/src/server` and use the existing Prisma/PostgreSQL layer.",
  "- Mobile admin screens call the same school API paths through the mobile session client. API and database integration requires the isolated QA PostgreSQL service, which is currently unavailable because Docker Desktop’s Linux engine is not running.",
  "- Create/update/delete, persistence across re-login, and cross-platform synchronization are not marked passed without isolated backend runtime evidence.",
  "",
].join("\n");
const out = resolve(root, "docs/qa/phase-01-school-admin/FEATURE-INVENTORY.md");
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, lines, "utf8");
const comparison = [
  "# School Admin platform comparison",
  "",
  "This feature-by-feature parity inventory is generated from the School Admin role filtered ERP module registry. “Source present” is static code evidence, not an authenticated runtime pass. PWA uses the same portal page routes; Android has a smaller native route surface and must be compared at workflow level rather than by copying desktop pages.",
  "",
  `- Eligible module rows: ${modules.length}. All registered subscription features were enabled for role-filtering; actual plans can further restrict access.`,
  "- Website and PWA runtime parity: not verified in a browser with an authenticated School Admin session.",
  "- Android runtime parity: not verified on an emulator/device. Expo JS bundle export succeeds; this does not prove native runtime behavior.",
  "- The issue column records parity verification as pending, not a confirmed product defect.",
  "",
  "| Module | Feature | Website | PWA | Android | Expected support | Issue / evidence | Fix | Retest |",
  "| --- | --- | --- | --- | --- | --- | --- | --- | --- |",
  ...modules.map((module) => `| \`${module.key}\` | ${module.label.replaceAll("|", "\\|")} | Source route \`${module.route}\` present | Shares website route; install/runtime pending | Native coverage varies across the 8 admin screens; runtime pending | Website + installable PWA; Android follows role capabilities and native hubs | No authenticated cross-platform evidence | No confirmed parity fix | Blocked by unavailable DB/browser/device runtime |`),
  "",
  "## Native Android route surface",
  "",
  ...mobileScreens.map((file) => `- \`${relative(root, file).split(sep).join("/")}\``),
  "",
  "The mobile role capabilities list allows overview, people, approvals, reports, operations, settings, security and notifications. Screen tests cover routing, dashboard rendering, Manage/More hubs, account/settings contracts and selected academic workflows. The native routes do not establish full parity for every web module.",
  "",
].join("\n");
const comparisonOut = resolve(root, "docs/qa/phase-01-school-admin/PLATFORM-COMPARISON.md");
writeFileSync(comparisonOut, comparison, "utf8");
console.log(`Wrote ${relative(root, out)} and ${relative(root, comparisonOut)} (${modules.length} modules, ${pages.length} portal pages, ${mobileScreens.length} mobile screens, ${apiRoutes.length} school APIs).`);
