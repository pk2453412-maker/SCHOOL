import { mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { relative, resolve, sep } from "node:path";
import { getRoleTemplate } from "../../packages/permissions/src/registry/role-registry.ts";
import { ALL_STUDENT_NAV_GROUPS } from "../../apps/web/src/features/student-portal/student-portal-config.ts";

const root = process.cwd();
const webRoot = resolve(root, "apps/web/src/app/(self-service)/portal/student");
const apiRoot = resolve(root, "apps/web/src/app/api/v1");
const mobileRoot = resolve(root, "apps/mobile/app/(student)");
const outputRoot = resolve(root, "docs/qa/phase-05-student");

function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const file = resolve(dir, entry.name);
    return entry.isDirectory() ? walk(file) : [file];
  });
}

function rel(file: string): string {
  return relative(root, file).split(sep).join("/");
}

function pageRoute(file: string): string {
  const route = relative(webRoot, file).split(sep).join("/").replace(/\/page\.tsx$/, "");
  return `/portal/student${route ? `/${route}` : ""}`;
}

const role = getRoleTemplate("STUDENT");
if (!role) throw new Error("STUDENT role template is missing");
const webPages = walk(webRoot).filter((file) => /(^|[\\/])page\.tsx$/.test(file)).sort();
const mobileScreens = walk(mobileRoot).filter((file) => file.endsWith(".tsx") && !file.endsWith("_layout.tsx")).sort();
const apiRoutes = walk(apiRoot)
  .filter((file) => /(^|[\\/])route\.ts$/.test(file))
  .filter((file) => {
    const normalized = rel(file);
    return normalized.includes("/self-service/student/") || normalized.includes("/mobile/student/");
  })
  .sort();
const navGroups = ALL_STUDENT_NAV_GROUPS.map((group) => ({
  ...group,
  items: group.items,
}));
const navItems = navGroups.flatMap((group) => group.items.map((item) => ({ ...item, group: group.label })));
const testCandidates = [
  "tests/qa/student-dashboard-metrics.test.ts",
  "apps/mobile/tests/mobile-student-workflows.test.ts",
  "apps/mobile/tests/mobile-student-security.test.ts",
  "apps/mobile/tests/visual/capture-student-phase4.test.tsx",
  "apps/mobile/src/features/academics/attendance-submission.test.ts",
  "tests/phase20/student-attendance-and-percentage.test.ts",
  "tests/phase22/results-reportcards-security-ui.test.tsx",
  "tests/phase21/fees-accounting-integration.test.ts",
  "tests/security/student-document-studio-security.test.ts",
];

const nativeByKey: Record<string, string[]> = {
  dashboard: ["index.tsx"],
  calendar: ["calendar.tsx"],
  notifications: [],
  timetable: ["calendar.tsx"],
  subjects: ["teachers.tsx", "subjects/[id].tsx"],
  homework: ["homework.tsx", "homework/[id].tsx"],
  learning: ["learning.tsx", "lessons/[id].tsx", "materials.tsx", "courses/[id].tsx"],
  examinations: ["examinations.tsx", "examinations/[id].tsx", "quizzes.tsx", "quiz/[id].tsx"],
  results: ["results.tsx"],
  attendance: ["attendance.tsx"],
  fees: ["fees.tsx"],
  library: ["campus.tsx"],
  transport: ["campus.tsx"],
  hostel: ["campus.tsx"],
  documents: ["documents.tsx", "id-card.tsx", "certificates.tsx"],
  requests: ["more.tsx"],
  profile: ["profile.tsx"],
  settings: ["more.tsx"],
  help: ["more.tsx"],
};

const featureInventory = [
  "# Student Portal feature inventory",
  "",
  "Generated from the Student permission template, navigation config, web/mobile route files, Student self-service/mobile API paths and test source. Source counts do not establish authenticated workflow correctness.",
  "",
  `- **Role template:** STUDENT, ${role.permissions.length} permission grants and ${new Set(role.permissions.map((grant) => grant.permissionKey)).size} unique permission keys in the registry. The role grants own-record access; it does not grant school-wide fee collection or student administration.`,
  `- **Web Student pages:** ${webPages.length} files under \`apps/web/src/app/(self-service)/portal/student\`.`,
  `- **Student navigation:** ${navItems.length} entries across ${navGroups.length} groups. Service links are filtered through fee/library/transport/hostel capability flags.`,
  `- **Android Student screens:** ${mobileScreens.length} dedicated route files plus the Student layout. Shared routes (notifications, account requests and support) are not counted as Student-specific files.`,
  `- **Student self-service/mobile API routes:** ${apiRoutes.length} route files under \`/api/v1/school/self-service/student\` and \`/api/v1/mobile/student\`.`,
  "- **PWA:** Student website pages are the PWA route surface; the role-aware shell and shared manifest/service worker are used rather than a separate PWA Student app tree. Installation/offline/runtime behavior requires browser evidence.",
  `- **Automated test sources found:** ${testCandidates.filter((file) => walk(resolve(root, file.slice(0, file.lastIndexOf("/")))).some((candidate) => rel(candidate) === file)).length} listed representative files. See the test table below; test execution status is tracked separately.`,
  "",
  "## Student navigation feature inventory",
  "",
  "| Group | Feature | Website route | Capability gate | Android source evidence |",
  "| --- | --- | --- | --- | --- |",
  ...navItems.map((item) => {
    const routes = (nativeByKey[item.key] ?? [])
      .flatMap((suffix) => mobileScreens.filter((file) => rel(file).endsWith(`/${suffix}`)));
    const android = routes.length ? routes.map((file) => `\`${rel(file)}\``).join(", ") : "Shared/native route not identified";
    return `| ${item.group} | ${item.label.replaceAll("|", "\\|")} | \`${item.href}\` | ${item.capability ?? "Student role/route policy"} | ${android} |`;
  }),
  "",
  "## Dedicated Student web route files",
  "",
  ...webPages.map((file) => `- \`${pageRoute(file)}\` — \`${rel(file)}\``),
  "",
  "## Android Student route files",
  "",
  ...mobileScreens.map((file) => `- \`${rel(file)}\``),
  `- Layout: \`${rel(resolve(mobileRoot, "_layout.tsx"))}\` (five primary tabs with role capability gating).`,
  "",
  "## Student self-service API route files",
  "",
  ...apiRoutes.map((file) => `- \`${rel(file)}\``),
  "",
  "## Representative automated tests",
  "",
  ...testCandidates.map((file) => `- \`${file}\``),
  "",
  "## Backend and data boundaries",
  "",
  "- Student identity is resolved from the verified school membership’s active StudentAccountLink. Enrollment determines class, section, branch and academic session; self-service data must remain scoped to this linked student.",
  "- Homework, results, timetable, attendance, examinations, fees, library, transport, hostel, notices and documents use the existing PostgreSQL/Prisma-backed services.",
  "- Student-only permissions do not authorize parent/guardian payment or school-wide student administration. Fee visibility follows the existing policy service.",
  "- Persistence, payment sandbox, multi-school branding, document downloads and cross-portal synchronization need an isolated database/storage environment and authenticated test accounts.",
  "",
].join("\n");

const comparison = [
  "# Student Portal platform comparison",
  "",
  "The website and PWA share Student routes and responsive web components. Android has dedicated native routes plus shared app destinations. Route files establish source presence only; this matrix does not claim workflow parity or runtime success.",
  "",
  `- Student role permissions: ${role.permissions.length} grants.`,
  `- Website Student page files: ${webPages.length}.`,
  `- Android dedicated Student screen files: ${mobileScreens.length}.`,
  `- Student-specific API files: ${apiRoutes.length}.`,
  "- Website runtime and PWA browser runtime: pending authenticated browser evidence.",
  "- Android native runtime: pending emulator/device and SDK availability.",
  "",
  "| Module | Feature | Website | PWA | Android | Expected support | Issue / evidence | Fix | Retest |",
  "| --- | --- | --- | --- | --- | --- | --- | --- | --- |",
  ...navItems.map((item) => {
    const routes = (nativeByKey[item.key] ?? [])
      .flatMap((suffix) => mobileScreens.filter((file) => rel(file).endsWith(`/${suffix}`)));
    const android = routes.length ? `Source route(s): ${routes.map((file) => `\`${rel(file)}\``).join(", ")}` : "Shared route or no one-to-one Student file; runtime mapping pending";
    return `| ${item.group} | ${item.label.replaceAll("|", "\\|")} | \`${item.href}\` present | Same web route/source; install and offline runtime pending | ${android}; device runtime pending | Website + PWA and role-appropriate Android workflow | Static source only; no authenticated cross-platform proof | No missing implementation inferred from filenames | Runtime retest blocked/pending |`;
  }),
  "",
].join("\n");

mkdirSync(outputRoot, { recursive: true });
writeFileSync(resolve(outputRoot, "FEATURE-INVENTORY.md"), featureInventory, "utf8");
writeFileSync(resolve(outputRoot, "PLATFORM-COMPARISON.md"), comparison, "utf8");
console.log(`Wrote Student inventory and platform matrix (${webPages.length} web pages, ${mobileScreens.length} Android screens, ${navItems.length} navigation entries, ${apiRoutes.length} Student APIs).`);
