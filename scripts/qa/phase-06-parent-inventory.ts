import { mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { relative, resolve, sep } from "node:path";
import { getRoleTemplate } from "../../packages/permissions/src/registry/role-registry.ts";
import { ALL_PARENT_NAV_GROUPS } from "../../apps/web/src/features/parent-portal/parent-portal-config.ts";

const root = process.cwd();
const webRoot = resolve(root, "apps/web/src/app/(self-service)/portal/parent");
const apiRoot = resolve(root, "apps/web/src/app/api/v1");
const mobileRoot = resolve(root, "apps/mobile/app/(parent)");
const outputRoot = resolve(root, "docs/qa/phase-06-parent");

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
  return `/portal/parent${route ? `/${route}` : ""}`;
}

const role = getRoleTemplate("PARENT");
if (!role) throw new Error("PARENT role template is missing");
const webPages = walk(webRoot).filter((file) => /(^|[\\/])page\.tsx$/.test(file)).sort();
const mobileScreens = walk(mobileRoot)
  .filter((file) => file.endsWith(".tsx") && !file.endsWith("_layout.tsx"))
  .sort();
const apiRoutes = walk(apiRoot)
  .filter((file) => /(^|[\\/])route\.ts$/.test(file))
  .filter((file) => {
    const normalized = rel(file);
    return (
      normalized.includes("/self-service/parent/") ||
      normalized.includes("/mobile/parent/") ||
      normalized.includes("/api/v1/guardian/")
    );
  })
  .sort();
const navGroups = ALL_PARENT_NAV_GROUPS.map((group) => ({ ...group, items: group.items }));
const navItems = navGroups.flatMap((group) =>
  group.items.map((item) => ({ ...item, group: group.label })),
);
const nativeByKey: Record<string, string[]> = {
  dashboard: ["index.tsx"],
  children: ["child-profile.tsx"],
  calendar: ["calendar.tsx"],
  notifications: [],
  timetable: ["timetable.tsx"],
  attendance: ["attendance.tsx"],
  subjects: ["academics.tsx"],
  homework: ["homework.tsx", "homework/[id].tsx"],
  learning: ["academics.tsx"],
  examinations: ["examinations.tsx", "performance.tsx"],
  fees: ["fees.tsx"],
  payments: ["fees.tsx", "payment-return.tsx"],
  transport: ["transport-hostel.tsx"],
  library: ["library.tsx"],
  hostel: ["transport-hostel.tsx"],
  leave: ["leave.tsx"],
  documents: ["documents.tsx"],
  requests: ["more.tsx"],
  messages: ["messages.tsx", "conversations/[id].tsx"],
  meetings: ["meetings.tsx"],
  announcements: ["messages.tsx"],
  profile: ["child-profile.tsx"],
  settings: ["more.tsx"],
  help: ["more.tsx"],
};
const tests = [
  "tests/qa/parent-dashboard-metrics.test.ts",
  "apps/mobile/tests/mobile-parent-workflows.test.tsx",
  "apps/web/src/features/self-service/ParentFinanceCenter.test.tsx",
  "apps/web/src/features/self-service/ParentPortalV2.test.ts",
  "apps/web/src/features/self-service/ParentAttendancePanel.test.tsx",
  "apps/web/src/features/self-service/ParentDocumentsPanel.test.tsx",
  "apps/web/src/features/self-service/ParentLearningPanel.test.tsx",
  "apps/web/src/features/self-service/ParentMeetingsPanel.test.tsx",
  "apps/web/src/features/self-service/ParentMeetingsService.test.ts",
  "packages/students/src/guardian-access.test.ts",
];

const featureInventory = [
  "# Parent Portal feature inventory",
  "",
  "Generated from the Parent role template, navigation configuration, website/native route files, Parent/Guardian API paths and representative test source. Source counts describe discovery only; they do not establish authenticated workflow coverage.",
  "",
  `- **Role template:** PARENT, ${role.permissions.length} grants and ${new Set(role.permissions.map((grant) => grant.permissionKey)).size} unique permission keys. Linked-child access and guardian relationship permissions remain enforced in the server services.`,
  `- **Website route pages:** ${webPages.length} files under \`apps/web/src/app/(self-service)/portal/parent\`.`,
  `- **Configured navigation:** ${navItems.length} entries across ${navGroups.length} groups. Attendance, academics, fees, documents, notifications and optional school services are gated by child relationship capabilities.`,
  `- **Android route screens:** ${mobileScreens.length} dedicated screens plus the Parent tab layout. Shared account/notification screens are not counted as Parent-specific screens.`,
  `- **Parent/Guardian API routes:** ${apiRoutes.length} route files under Parent self-service, Parent mobile and Guardian API namespaces. Shared school fee, payment, account and notification routes also serve this portal but are not included in that directory count.`,
  "- **PWA:** Parent uses the responsive website route tree and shared web manifest/service worker. Installation, offline, update and push runtime behavior requires browser evidence.",
  `- **Representative automated test sources:** ${tests.length}; run status is recorded in TEST-RESULTS.md. Buttons/actions are not enumerated because shared components and record policies render actions dynamically.`,
  "",
  "## Navigation and platform source map",
  "",
  "| Group | Feature | Website route | Capability gate | Android source evidence |",
  "| --- | --- | --- | --- | --- |",
  ...navItems.map((item) => {
    const routes = (nativeByKey[item.key] ?? []).flatMap((suffix) =>
      mobileScreens.filter((file) => rel(file).endsWith(`/${suffix}`)),
    );
    const android = routes.length
      ? routes.map((file) => `\`${rel(file)}\``).join(", ")
      : "Shared native route; no one-to-one Parent screen file";
    return `| ${item.group} | ${item.label.replaceAll("|", "\\|")} | \`${item.href}\` | ${item.permission ?? item.requiresModule ?? "Parent route / account policy"} | ${android} |`;
  }),
  "",
  "## Website page files",
  "",
  ...webPages.map((file) => `- \`${pageRoute(file)}\` — \`${rel(file)}\``),
  "",
  "## Android screen files",
  "",
  ...mobileScreens.map((file) => `- \`${rel(file)}\``),
  `- Tab layout: \`${rel(resolve(mobileRoot, "_layout.tsx"))}\`.`,
  "",
  "## Parent/Guardian API route files",
  "",
  ...apiRoutes.map((file) => `- \`${rel(file)}\``),
  "",
  "## Representative tests",
  "",
  ...tests.map((file) => `- \`${file}\``),
  "",
  "## Data and permission boundary",
  "",
  "- The web Parent shell resolves verified guardian relationships from PostgreSQL and restores a saved child only when it remains in the authorized linked-child set.",
  "- Parent dashboard, attendance, homework, examinations, fee ledger, messages, meetings, library, transport/hostel and documents use the existing verified guardian services or authorized school fee APIs.",
  "- Website/PWA and Android share server permissions and linked-child policy. Android query keys include the selected student and workspace epoch; switching removes the prior child's private cached records.",
  "- Database persistence, payment confirmation, cross-portal workflow, school branding, document rendering and location updates require the isolated QA database/storage and sandbox integrations.",
  "",
].join("\n");

const comparison = [
  "# Parent Portal platform comparison",
  "",
  "Website and PWA share the responsive Parent route tree. Android has dedicated Parent routes plus shared account, notification and support destinations. Source presence is not workflow parity evidence.",
  "",
  `- Website Parent page files: ${webPages.length}.`,
  `- Android Parent screen files: ${mobileScreens.length}.`,
  `- Parent/Guardian API route files in dedicated namespaces: ${apiRoutes.length}.`,
  "- Authenticated website and PWA runtime: blocked in this session; no browser automation surface is available after the app restart.",
  "- Android native runtime: blocked pending Android SDK/adb and emulator or connected device.",
  "",
  "| Module | Feature | Website | PWA | Android | Expected support | Evidence / issue | Fix | Retest |",
  "| --- | --- | --- | --- | --- | --- | --- | --- | --- |",
  ...navItems.map((item) => {
    const routes = (nativeByKey[item.key] ?? []).flatMap((suffix) =>
      mobileScreens.filter((file) => rel(file).endsWith(`/${suffix}`)),
    );
    const android = routes.length
      ? `Source: ${routes.map((file) => `\`${rel(file)}\``).join(", ")}; runtime pending`
      : "Shared/native route; runtime mapping pending";
    return `| ${item.group} | ${item.label.replaceAll("|", "\\|")} | \`${item.href}\` source present | Same responsive route; install/offline runtime unverified | ${android} | Website + PWA + Android where role policy permits | Source mapped; no authenticated cross-platform workflow proof | See BUG-TRACKER.md; no missing implementation inferred from filenames | Focused regressions only; runtime retest blocked |`;
  }),
  "",
].join("\n");

mkdirSync(outputRoot, { recursive: true });
writeFileSync(resolve(outputRoot, "FEATURE-INVENTORY.md"), featureInventory, "utf8");
writeFileSync(resolve(outputRoot, "PLATFORM-COMPARISON.md"), comparison, "utf8");
console.log(
  `Wrote Parent inventory/matrix (${webPages.length} web pages, ${mobileScreens.length} Android screens, ${navItems.length} navigation entries, ${apiRoutes.length} Parent/Guardian API routes).`,
);
