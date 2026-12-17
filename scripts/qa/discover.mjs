import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import {
  discoverRoleRegistry,
  discoverRoutes,
  discoverTests,
  stableRouteFeatureId,
  workspaceRoot,
} from "./core.mjs";

const mapPath = resolve(workspaceRoot, "scripts", "qa", "feature-test-map.json");
const mappings = JSON.parse(await readFile(mapPath, "utf8"));
const [routes, roles, tests] = await Promise.all([
  discoverRoutes(workspaceRoot),
  discoverRoleRegistry(workspaceRoot),
  discoverTests(workspaceRoot),
]);
const testsByPath = new Map(tests.map((test) => [test.file, test]));
const curatedByRoute = new Map();
for (const mapping of mappings) {
  for (const route of mapping.routes) curatedByRoute.set(route, mapping);
}

const features = [];
for (const mapping of mappings) {
  const missingTests = mapping.testFiles.filter((file) => !testsByPath.has(file));
  features.push({
    featureId: mapping.featureId,
    title: mapping.title,
    module: mapping.module,
    routes: mapping.routes,
    testFiles: mapping.testFiles,
    testIds: mapping.testIds ?? [],
    testType: Array.isArray(mapping.testType) ? mapping.testType : [mapping.testType],
    coverageStatus:
      mapping.testFiles.length > 0 && missingTests.length === 0 ? "PARTIAL" : "UNTESTED",
    missingTestFiles: missingTests,
    latestResult: "NO_FEATURE_LEVEL_RESULT",
  });
}

for (const route of routes) {
  const mapping = curatedByRoute.get(route.route);
  if (mapping) {
    const feature = features.find((item) => item.featureId === mapping.featureId);
    if (!feature.routes.includes(route.route)) feature.routes.push(route.route);
    feature.routes.sort();
    continue;
  }
  features.push({
    featureId: stableRouteFeatureId(route),
    title: route.route === "/" ? "Application home page" : route.route,
    module:
      route.kind === "API"
        ? "API"
        : (route.routeGroups[0]?.replace(/[()]/g, "") ?? route.route.split("/")[1] ?? "root"),
    routes: [route.route],
    testFiles: [],
    testType: [route.kind === "API" ? "API" : "SMOKE"],
    coverageStatus: "UNTESTED",
    missingTestFiles: [],
    latestResult: "NO_FEATURE_LEVEL_RESULT",
  });
}
features.sort((a, b) => a.featureId.localeCompare(b.featureId));

const routeInventory = {
  schemaVersion: 1,
  generatedAt: new Date().toISOString(),
  sourceRoot: "apps/web/src/app",
  limitations: [
    "Route discovery includes App Router page.tsx/jsx and route.ts/js files only.",
    "Route groups are removed, dynamic segments are normalized, and parallel route slots are excluded.",
    "Navigation configuration is not yet linked to routes; entries report source routes only.",
    "A discovered route is not evidence that the page or handler is implemented or working.",
  ],
  totals: {
    all: routes.length,
    pageRoutes: routes.filter((route) => route.kind === "PAGE").length,
    apiRoutes: routes.filter((route) => route.kind === "API").length,
    unresolvedApiMethods: routes.filter((route) => route.methods?.includes("UNRESOLVED")).length,
  },
  routes,
};

const roleInventory = {
  schemaVersion: 1,
  generatedAt: new Date().toISOString(),
  source: "packages/permissions/src/registry/role-registry.ts",
  totals: {
    supportedRoles: roles.length,
    platformRoles: roles.filter((role) => role.context === "PLATFORM").length,
    schoolRoles: roles.filter((role) => role.context === "SCHOOL").length,
  },
  accountStatus: "NOT_PROVISIONED",
  roles: roles.map((role) => ({
    key: role.key,
    displayName: role.displayName,
    context: role.context,
    permissionCount: role.grants.length,
    testAccountStatus: "NOT_PROVISIONED",
  })),
};

const permissionMatrix = {
  schemaVersion: 1,
  generatedAt: new Date().toISOString(),
  source: "packages/permissions/src/registry/role-registry.ts",
  roles: roles.map((role) => ({
    key: role.key,
    displayName: role.displayName,
    context: role.context,
    permissions: role.grants,
  })),
};

const testInventory = {
  schemaVersion: 1,
  generatedAt: new Date().toISOString(),
  totals: {
    files: tests.length,
    vitest: tests.filter((test) => test.framework === "Vitest").length,
    playwright: tests.filter((test) => test.framework === "Playwright").length,
    cdpCustomHarness: tests.filter((test) => test.framework === "CDP custom harness").length,
    unresolvedFramework: tests.filter((test) => test.framework === "Unresolved").length,
    filesWithEnvironmentGates: tests.filter((test) => test.requiredEnvironmentVariables.length > 0)
      .length,
    filesWithSkipMarkers: tests.filter((test) => test.skippedTests).length,
  },
  baseline: {
    command: "pnpm test",
    result: "PASS",
    filesPassed: 101,
    filesSkipped: 19,
    testsPassed: 455,
    testsSkipped: 31,
    mobileFilesPassed: 6,
    mobileTestsPassed: 20,
    note: "This aggregate result does not identify individual file outcomes.",
  },
  tests,
};

function markdownTable(headers, rows) {
  return [
    "| " + headers.join(" | ") + " |",
    "| " + headers.map(() => "---").join(" | ") + " |",
    ...rows.map(
      (row) =>
        "| " +
        row
          .map((cell) =>
            String(cell ?? "")
              .replace(/\|/g, "\\|")
              .replace(/\r?\n/g, " "),
          )
          .join(" | ") +
        " |",
    ),
  ].join("\n");
}

const docs = resolve(workspaceRoot, "docs", "qa");
await mkdir(docs, { recursive: true });
const outputs = new Map([
  ["ROUTE_INVENTORY.json", routeInventory],
  [
    "FEATURE_REGISTRY.json",
    { schemaVersion: 1, generatedAt: routeInventory.generatedAt, count: features.length, features },
  ],
  ["TEST_INVENTORY.json", testInventory],
  ["ROLE_ACCOUNT_INVENTORY.json", roleInventory],
  ["ROLE_PERMISSION_MATRIX.json", permissionMatrix],
]);
for (const [name, value] of outputs) {
  await writeFile(resolve(docs, name), JSON.stringify(value, null, 2) + "\n", "utf8");
}

const routeRows = routes.map((route) => [
  route.kind,
  route.methods.join(", "),
  route.route,
  route.sourceFile,
  route.routeGroups.join(", ") || "—",
]);
await writeFile(
  resolve(docs, "ROUTE_INVENTORY.md"),
  [
    "# App Router inventory",
    "",
    "Generated from the current source tree. A route entry records a source file and does not claim working behavior or test coverage.",
    "",
    "## Counts",
    "",
    "- Total route files: " + routeInventory.totals.all,
    "- Page routes: " + routeInventory.totals.pageRoutes,
    "- API route handlers: " + routeInventory.totals.apiRoutes,
    "- API files without statically discovered methods: " +
      routeInventory.totals.unresolvedApiMethods,
    "",
    "## Limitations",
    "",
    ...routeInventory.limitations.map((item) => "- " + item),
    "",
    "## Routes",
    "",
    markdownTable(["Kind", "Methods", "Route", "Source", "Route groups"], routeRows),
    "",
    "Machine-readable copy: ROUTE_INVENTORY.json.",
    "",
  ].join("\n"),
  "utf8",
);

const featureRows = features.map((feature) => [
  feature.featureId,
  feature.module,
  feature.routes.join(", ") || "—",
  feature.testFiles.join(", ") || "—",
  feature.coverageStatus,
]);
await writeFile(
  resolve(docs, "FEATURE_REGISTRY.md"),
  [
    "# Feature registry",
    "",
    "Registry IDs for route-backed features are derived from normalized route paths and stay unchanged when implementation files move. A route rename changes its generated ID; curated IDs are stored in scripts/qa/feature-test-map.json.",
    "",
    "The registry is an inventory. It does not imply that a feature works or has complete coverage. Only explicitly mapped test files are listed.",
    "",
    "## Counts",
    "",
    "- Registered features: " + features.length,
    "- Features with mapped test files: " +
      features.filter((feature) => feature.testFiles.length > 0).length,
    "- Untested route features: " +
      features.filter((feature) => feature.coverageStatus === "UNTESTED").length,
    "",
    markdownTable(
      ["Feature ID", "Module", "Route(s)", "Mapped test file(s)", "Coverage"],
      featureRows,
    ),
    "",
    "Machine-readable copy: FEATURE_REGISTRY.json.",
    "",
  ].join("\n"),
  "utf8",
);

await writeFile(
  resolve(docs, "ROLE_ACCOUNT_INVENTORY.md"),
  [
    "# Supported role and QA account inventory",
    "",
    "Roles come from the active default role registry. No QA role accounts were created: the isolated database and authorized school provisioning workflow are not available in this environment.",
    "",
    "- Supported roles discovered: " + roles.length,
    "- Platform roles: " + roleInventory.totals.platformRoles,
    "- School roles: " + roleInventory.totals.schoolRoles,
    "- Prepared test accounts: 0",
    "- Verified browser logins: 0",
    "",
    markdownTable(
      ["Role key", "Display name", "Context", "Permission grants", "QA account"],
      roleInventory.roles.map((role) => [
        role.key,
        role.displayName,
        role.context,
        role.permissionCount,
        role.testAccountStatus,
      ]),
    ),
    "",
    "See ROLE_PERMISSION_MATRIX.json for the complete permission-to-role mapping.",
    "",
  ].join("\n"),
  "utf8",
);

await writeFile(
  resolve(docs, "ROLE_PERMISSION_MATRIX.md"),
  [
    "# Role permission matrix",
    "",
    "Generated from the source role registry. It describes configured grants, not successful account login or database authorization.",
    "",
    ...roles.map((role) =>
      [
        "## " + role.key + " — " + role.displayName,
        "",
        "Context: " + role.context + ". Configured grants: " + role.grants.length + ".",
        "",
        role.grants.length
          ? markdownTable(
              ["Permission", "Scope"],
              role.grants.map((grant) => [grant.permission, grant.scope]),
            )
          : "No grants are present in the source registry.",
        "",
      ].join("\n"),
    ),
    "Machine-readable copy: ROLE_PERMISSION_MATRIX.json.",
    "",
  ].join("\n"),
  "utf8",
);

const testRows = tests.map((test) => [
  test.file,
  test.framework,
  test.testType,
  test.requiredEnvironmentVariables.join(", ") || "—",
  test.skippedTests ? "Skip markers present" : "None detected",
]);
await writeFile(
  resolve(docs, "TEST_INVENTORY.md"),
  [
    "# Test inventory and baseline",
    "",
    "The baseline command completed before the QA foundation changes.",
    "",
    "- Workspace: 101 test files passed, 19 skipped; 455 tests passed, 31 skipped.",
    "- Mobile: 6 test files passed; 20 tests passed.",
    "- Total: 475 tests passed, 50 skipped.",
    "- The test runner emitted a Vite config-loader warning. It did not fail the command.",
    "- Database-backed tests are gated by dedicated test URLs and were skipped when those URLs were absent.",
    "",
    "A skipped marker in a file is only a source-level indicator; consult actual test output for the result of a run.",
    "",
    markdownTable(
      ["File", "Framework", "Test type", "Environment variables", "Skip markers"],
      testRows,
    ),
    "",
    "Machine-readable copy: TEST_INVENTORY.json.",
    "",
  ].join("\n"),
  "utf8",
);

const mappedRows = mappings.map((mapping) => [
  mapping.featureId,
  mapping.module,
  mapping.testFiles.join(", "),
  mapping.routes.join(", ") || "No route mapping",
  "PARTIAL — mapped tests exist; feature-level result not collected",
]);
await writeFile(
  resolve(docs, "FEATURE_COVERAGE_REPORT.md"),
  [
    "# Feature coverage report",
    "",
    "Coverage is partial and route discovery alone does not count as coverage. The baseline reports only aggregate suite totals, so no individual feature is marked passed.",
    "",
    "- Source route files discovered: " + routes.length,
    "- Feature registry entries: " + features.length,
    "- Curated features mapped to test files: " + mappings.length,
    "- Features without mapped tests: " + (features.length - mappings.length),
    "",
    markdownTable(
      ["Feature ID", "Module", "Mapped test files", "Route mapping", "Coverage status"],
      mappedRows,
    ),
    "",
    "Database isolation, role logins, API mutation behavior, browser smoke, visual, responsive, and document route coverage remain unverified unless a specific executed test report says otherwise.",
    "",
  ].join("\n"),
  "utf8",
);

console.log(
  "Discovered " +
    routes.length +
    " page/API routes, " +
    roles.length +
    " supported roles, " +
    tests.length +
    " test files, and " +
    features.length +
    " feature records.",
);
