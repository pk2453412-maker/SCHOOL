import { mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { relative, resolve, sep } from "node:path";
import { getRoleTemplate } from "../../packages/permissions/src/registry/role-registry.ts";
import { erpModuleRegistry, evaluateERPModuleAccess } from "../../apps/web/src/features/navigation/erp-module-registry.ts";
import { ALL_TEACHER_NAV_GROUPS } from "../../apps/web/src/features/teacher-portal/teacher-portal-config.ts";

const root = process.cwd();
const teacherPagesRoot = resolve(root, "apps/web/src/app/(portal)/portal/teacher");
const portalRoot = resolve(root, "apps/web/src/app/(portal)/portal");
const apiRoot = resolve(root, "apps/web/src/app/api/v1/school");
const mobileRoot = resolve(root, "apps/mobile/app/(teacher)");
const outputRoot = resolve(root, "docs/qa/phase-04-teacher");

function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = resolve(dir, entry.name);
    return entry.isDirectory() ? walk(path) : [path];
  });
}

function rel(file: string): string {
  return relative(root, file).split(sep).join("/");
}

function routeFromPage(file: string, base: string): string {
  const path = relative(base, file).split(sep).join("/").replace(/\/page\.tsx$/, "");
  return `/portal/teacher${path ? `/${path}` : ""}`;
}

const roleKeys = ["TEACHER", "CLASS_TEACHER"] as const;
const roleTemplates = roleKeys.map((key) => {
  const role = getRoleTemplate(key);
  if (!role) throw new Error(`Role template ${key} is missing`);
  const permissions = new Set(role.permissions.map((grant) => grant.permissionKey));
  const enabledFeatures = new Set(erpModuleRegistry.flatMap((module) => module.featureKey ? [module.featureKey] : []));
  const evaluated = erpModuleRegistry.map((module) => evaluateERPModuleAccess(module, {
    schoolStatus: "ACTIVE",
    permissions,
    enabledFeatures,
    roleKeys: new Set([key]),
  }));
  return {
    role,
    permissions,
    modules: evaluated.filter((module) => module.accessible),
    denied: evaluated.filter((module) => !module.accessible),
  };
});
const teacherPageFiles = walk(teacherPagesRoot).filter((file) => /(^|[\\/])page\.tsx$/.test(file)).sort();
const allPortalPages = walk(portalRoot).filter((file) => /(^|[\\/])page\.tsx$/.test(file));
const apiRoutes = walk(apiRoot).filter((file) => /(^|[\\/])route\.ts$/.test(file));
const mobileScreens = walk(mobileRoot).filter((file) => file.endsWith(".tsx") && !file.endsWith("_layout.tsx")).sort();
const navItems = ALL_TEACHER_NAV_GROUPS.flatMap((group) => group.items.map((item) => ({ ...item, group: group.label })));
const tests = [
  "apps/web/src/features/teacher-portal/TeacherPortalV1.test.ts",
  "apps/web/src/features/self-service/TeacherWorkspaceNavigation.test.ts",
  "apps/web/src/features/self-service/TeacherHomeworkPanel.test.tsx",
  "apps/web/src/features/self-service/TeacherMarksPanel.test.tsx",
  "apps/web/src/features/self-service/TeacherLessonPlansPanel.test.tsx",
  "apps/web/src/features/self-service/TeacherClassroomsPanel.test.tsx",
  "apps/mobile/src/features/academics/attendance-submission.test.ts",
  "apps/mobile/src/features/academics/marks-validation.test.ts",
  "apps/mobile/tests/mobile-teacher-workflows.test.tsx",
  "tests/phase20/student-attendance-and-percentage.test.ts",
  "tests/phase22/marks-grading-calculations.test.ts",
  "tests/qa/teacher-dashboard-metrics.test.ts",
];

const inventory = [
  "# Teacher Portal feature inventory",
  "",
  "Generated from checked-in Teacher route files, navigation configuration, permission templates, mobile routes and automated test paths. Counts describe source structure. They do not prove authenticated UI or PostgreSQL workflow behavior.",
  "",
  ...roleTemplates.map(({ role, permissions, modules, denied }) => `- **${role.key}** (${role.displayName}): ${role.permissions.length} permission grants, ${permissions.size} distinct permission keys; ${modules.length} ERP navigation modules eligible with all registered feature flags enabled; ${denied.length} excluded by the registry permission/role rules.`),
  `- **Website Teacher pages:** ${teacherPageFiles.length} dedicated page files under \`apps/web/src/app/(portal)/portal/teacher\`.`,
  `- **Shared portal page files:** ${allPortalPages.length}; they include other school roles and are not counted as Teacher-only.`,
  `- **Teacher navigation entries:** ${navItems.length} across ${ALL_TEACHER_NAV_GROUPS.length} groups.`,
  `- **Android Teacher screens:** ${mobileScreens.length} dedicated route screen files plus the Teacher layout.`,
  `- **Shared school API route files:** ${apiRoutes.length} under \`apps/web/src/app/api/v1/school\`; this count is a shared API surface, not a Teacher-only endpoint count. Teacher clients call the existing school APIs through role and assignment scoped services.`,
  `- **PWA:** uses the website portal routes, web manifest and service worker; it does not have an independent Teacher route tree. Runtime installation and offline behavior require a supported browser session and are not inferred from source presence.`,
  `- **Role naming:** \`SUBJECT_TEACHER\` is accepted as a portal compatibility alias in web actor detection. No separate SUBJECT_TEACHER permission template was found; actual subject/section scope comes from active teacher assignment records.`,
  "",
  "## Teacher navigation and website routes",
  "",
  "| Group | Entry | Route | Class Teacher-only marker |",
  "| --- | --- | --- | --- |",
  ...navItems.map((item) => `| ${item.group} | ${item.label.replaceAll("|", "\\|")} | \`${item.href}\` | ${item.classTeacherOnly ? "Yes" : "No"} |`),
  "",
  "## Dedicated Teacher page files",
  "",
  ...teacherPageFiles.map((file) => `- \`${routeFromPage(file, teacherPagesRoot)}\` — \`${rel(file)}\``),
  "",
  "## Android Teacher route screens",
  "",
  ...mobileScreens.map((file) => `- \`${rel(file)}\``),
  `- Layout: \`${rel(resolve(mobileRoot, "_layout.tsx"))}\` (5-tab Teacher shell).`,
  "",
  "## Existing regression tests",
  "",
  ...tests.map((file) => `- \`${file}\``),
  "",
  "## Backend and database boundaries",
  "",
  "- The Teacher dashboard aggregates assignments, timetable entries, substitutions, school holidays, attendance drafts, marks submissions and examinations through the server Prisma client.",
  "- Attendance, homework, marks, leave, communications, reports and downloads share existing services and routes. A focused route count cannot establish which mutations work end to end.",
  "- Cross-portal synchronization and persistence require an isolated PostgreSQL environment and authenticated test identities. No production records are used by this audit.",
  "",
].join("\n");

const nativeRoutesByNavKey: Record<string, string[]> = {
  dashboard: ["index.tsx"],
  classes: ["classes.tsx", "classes/[id].tsx"],
  schedule: ["schedule.tsx"],
  attendance: ["attendance.tsx", "attendance-history.tsx"],
  students: ["students.tsx", "students/[id].tsx"],
  tasks: ["tasks.tsx"],
  homework: ["homework.tsx", "homework-create.tsx", "homework/[id].tsx", "submission-review.tsx"],
  lessonPlans: ["lesson-plans.tsx"],
  syllabus: ["syllabus.tsx"],
  materials: ["materials.tsx"],
  quizzes: ["quizzes.tsx"],
  examinations: ["examinations.tsx"],
  marks: ["marks.tsx"],
  analytics: ["analytics.tsx"],
  classTeacher: ["class-teacher.tsx"],
  messages: ["messages.tsx", "conversations/[id].tsx"],
  announcements: ["announcements.tsx"],
  meetings: ["meetings.tsx"],
};
const parityRows = navItems.map((item) => {
  const routeSuffixes = nativeRoutesByNavKey[item.key];
  const candidates = routeSuffixes
    ? mobileScreens.filter((file) => routeSuffixes.some((suffix) => rel(file).endsWith(`/${suffix}`)))
    : [];
  const androidEvidence = candidates.length
    ? `Native route source: ${candidates.map((file) => `\`${rel(file)}\``).join(", ")}`
    : "No one-to-one dedicated route filename identified; shared/native hub mapping needs runtime review";
  return `| ${item.group} | ${item.label.replaceAll("|", "\\|")} | \`${item.href}\` source present | Same web route/source; install/runtime pending | ${androidEvidence} | Website + PWA; Android per role capabilities | Static source only; authenticated parity unverified | No additional missing feature inferred from filenames | Blocked pending DB/browser/device runtime |`;
});
const comparison = [
  "# Teacher Portal platform comparison",
  "",
  "The website and installable PWA share the same Teacher route tree. The table uses the configured web navigation as the feature baseline; Android entries are mapped by route names where possible and must not be read as proof of runtime parity. A no-match filename is not proof that the feature is absent from a shared mobile hub.",
  "",
  `- Role templates: TEACHER (${roleTemplates[0]!.permissions.size} distinct permission keys), CLASS_TEACHER (${roleTemplates[1]!.permissions.size}). Role-eligible ERP module counts are in FEATURE-INVENTORY.md; actual subscription, branch, session and assignment scope can further restrict access.`,
  `- Website dedicated Teacher page files: ${teacherPageFiles.length}.`,
  `- Android dedicated Teacher screen files: ${mobileScreens.length}.`,
  "- Website and PWA runtime parity: not verified in an authenticated browser.",
  "- PWA install, offline/update behavior and push: not verified.",
  "- Android emulator/device runtime: not verified.",
  "",
  "| Module | Feature | Website | PWA | Android | Expected support | Issue / evidence | Fix | Retest |",
  "| --- | --- | --- | --- | --- | --- | --- | --- | --- |",
  ...parityRows,
  "",
  "## Native route inventory",
  "",
  ...mobileScreens.map((file) => `- \`${rel(file)}\``),
  "",
].join("\n");

mkdirSync(outputRoot, { recursive: true });
writeFileSync(resolve(outputRoot, "FEATURE-INVENTORY.md"), inventory, "utf8");
writeFileSync(resolve(outputRoot, "PLATFORM-COMPARISON.md"), comparison, "utf8");
console.log(`Wrote Teacher inventory and parity report (${teacherPageFiles.length} pages, ${mobileScreens.length} Android screens, ${navItems.length} navigation entries, ${apiRoutes.length} shared school APIs).`);
