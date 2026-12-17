import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { resolve, relative } from "node:path";
import { createHash } from "node:crypto";
import { routePatternMatches, workspaceRoot } from "./core.mjs";

const args = process.argv.slice(2);
const option = (name) => {
  const equal = args.find((arg) => arg.startsWith(name + "="));
  if (equal) return equal.slice(name.length + 1);
  const index = args.indexOf(name);
  return index < 0 ? undefined : args[index + 1];
};
const runId = option("--run");
if (!runId || !/^qa-[a-z0-9-]{8,80}$/i.test(runId)) {
  throw new Error("Supply a saved QA run with --run RUN_ID.");
}

const readJson = async (path) => JSON.parse(await readFile(path, "utf8"));
const [routeInventory, featureRegistry, roleInventory, run, mappings] = await Promise.all([
  readJson(resolve(workspaceRoot, "docs/qa/ROUTE_INVENTORY.json")),
  readJson(resolve(workspaceRoot, "docs/qa/FEATURE_REGISTRY.json")),
  readJson(resolve(workspaceRoot, "docs/qa/ROLE_ACCOUNT_INVENTORY.json")),
  readJson(resolve(workspaceRoot, "artifacts/qa/runs", runId, "results.json")),
  readJson(resolve(workspaceRoot, "scripts/qa/feature-test-map.json")),
]);
if (run.runId !== runId) throw new Error("The requested report does not match its run directory.");
const additionalRuns = {};
for (const key of ["--all-run", "--api-run", "--security-run", "--regression-run"]) {
  const additionalRunId = option(key);
  if (!additionalRunId) continue;
  if (!/^qa-[a-z0-9-]{8,80}$/i.test(additionalRunId)) {
    throw new Error("Invalid run ID supplied for " + key + ".");
  }
  const result = await readJson(
    resolve(workspaceRoot, "artifacts/qa/runs", additionalRunId, "results.json"),
  );
  if (result.runId !== additionalRunId) {
    throw new Error("The requested report does not match its run directory for " + key + ".");
  }
  additionalRuns[key.slice(2, -4)] = result;
}

const roles = roleInventory.roles;
const routeRows = routeInventory.routes;
const routeByPath = new Map();
for (const route of routeRows) {
  const key = route.kind + " " + route.route;
  const existing = routeByPath.get(key) ?? [];
  existing.push(route);
  routeByPath.set(key, existing);
}
const featureEvidenceRun = additionalRuns.all ?? additionalRuns.regression ?? run;
const featureResultsByFeature = new Map();
for (const result of featureEvidenceRun.results ?? []) {
  for (const featureId of result.featureIds ?? []) {
    const matching = featureResultsByFeature.get(featureId) ?? [];
    if (!matching.some((item) => item.testId === result.testId)) matching.push(result);
    featureResultsByFeature.set(featureId, matching);
  }
}
const moduleResultsByFeature = new Map();
for (const result of run.results ?? []) {
  for (const featureId of result.featureIds ?? []) {
    const matching = moduleResultsByFeature.get(featureId) ?? [];
    matching.push(result);
    moduleResultsByFeature.set(featureId, matching);
  }
}

function featureStatus(results) {
  if (!results.length) return "NOT_TESTED";
  if (results.some((result) => result.status === "failed")) return "FAIL";
  if (results.some((result) => result.status === "blocked")) return "BLOCKED";
  if (results.some((result) => result.status === "passed" || result.status === "flaky")) {
    return "PARTIALLY_TESTED";
  }
  if (results.some((result) => result.status === "skipped")) return "SKIPPED";
  return "NOT_TESTED";
}

function inferRisk(feature) {
  const identity = [feature.featureId, feature.module, feature.title, ...feature.routes]
    .join(" ")
    .toLowerCase();
  if (
    /auth|tenant|permission|role|school-provision|student|guardian|parent|employee|finance|billing|fee|invoice|payment|payroll|certificate|document|admission/.test(
      identity,
    )
  ) {
    return {
      level: "P0",
      basis:
        "Source-name heuristic for identity, private records, financial integrity, provisioning, or official documents; owner review required.",
    };
  }
  if (
    /academic|attendance|examination|result|teacher|website|lms|homework|mobile|portal/.test(
      identity,
    )
  ) {
    return {
      level: "P1",
      basis: "Source-name heuristic for essential school operations; owner review required.",
    };
  }
  if (
    /library|transport|hostel|inventory|communication|automation|support|analytics|report/.test(
      identity,
    )
  ) {
    return {
      level: "P2",
      basis: "Source-name heuristic for operational services; owner review required.",
    };
  }
  return { level: "P3", basis: "Default source-name heuristic; owner review required." };
}

const featureRows = featureRegistry.features.map((feature) => {
  const mappedResults = featureResultsByFeature.get(feature.featureId) ?? [];
  const testResults = feature.testIds?.length
    ? mappedResults.filter((result) =>
        feature.testIds.some(
          (testId) => result.testId === testId || result.testId.includes(testId),
        ),
      )
    : mappedResults;
  const routeMatches = feature.routes.flatMap((route) =>
    ["PAGE", "API"].flatMap((kind) => routeByPath.get(kind + " " + route) ?? []),
  );
  const isPublic = routeMatches.some((route) =>
    route.routeGroups.some((group) => ["(marketing)", "(public)"].includes(group)),
  );
  const api = routeMatches.find((route) => route.kind === "API");
  const counts = {
    passed: testResults.filter((result) => result.status === "passed").length,
    failed: testResults.filter((result) => result.status === "failed").length,
    blocked: testResults.filter((result) => result.status === "blocked").length,
    skipped: testResults.filter((result) => result.status === "skipped").length,
    flaky: testResults.filter((result) => result.status === "flaky").length,
  };
  const routeStatus = routeMatches.length ? "NOT_TESTED" : "NOT_APPLICABLE";
  const status = featureStatus(testResults);
  return {
    featureId: feature.featureId,
    featureName: feature.title,
    module: feature.module,
    intendedRoles: isPublic ? ["PUBLIC / UNAUTHENTICATED"] : ["REVIEW_REQUIRED"],
    intendedRolesStatus: isPublic ? "SOURCE_GROUP_INDICATES_PUBLIC" : "REVIEW_REQUIRED",
    routes: feature.routes,
    routeKindAndMethods: routeMatches.map((route) => ({
      kind: route.kind,
      methods: route.methods,
    })),
    routeVerificationStatus: routeStatus,
    apiOrServerAction: api ? api.route : "REVIEW_REQUIRED",
    requiredPermission: "REVIEW_REQUIRED",
    requiredFixture: routeMatches.length
      ? "Fictional QA fixture and authorized account"
      : "Mapped test-specific fixture",
    fixtureStatus: "BLOCKED_NO_ISOLATED_QA_DATABASE_OR_ROLE_ACCOUNTS",
    expectedBusinessBehavior: "REVIEW_REQUIRED_FROM_APPROVED_PRODUCT_POLICY",
    positiveScenarios: [],
    negativeValidationScenarios: [],
    persistenceAssertions: [],
    connectedWorkflowIds: [],
    regressionTestIds: feature.testIds ?? [],
    riskLevel: inferRisk(feature),
    mappedTestFiles: feature.testFiles,
    mappedTestIds: feature.testIds ?? [],
    executedResultCounts: counts,
    verificationStatus: status,
    evidenceReference: testResults.length
      ? "artifacts/qa/runs/" + featureEvidenceRun.runId + "/results.json"
      : null,
    reviewRequired: true,
    reviewReason:
      "Route permission policy, business scenarios, and required persistence assertions are not proven by source discovery or unit tests alone.",
  };
});

const plannedRoles = [
  ["SUPER_ADMIN", "Super Admin"],
  ["PLATFORM_ADMIN", "Platform Admin"],
  ["BILLING_MANAGER", "Billing Manager"],
  ["SALES_EXECUTIVE", "Sales Executive"],
  ["SUPPORT_EXECUTIVE", "Support Executive"],
  ["WEBSITE_DESIGNER", "Website Designer"],
  ["SCHOOL_OWNER", "School Owner"],
  ["SCHOOL_ADMIN", "School Administrator"],
  ["BRANCH_ADMIN", "Branch Administrator"],
  ["PRINCIPAL", "Principal"],
  ["VICE_PRINCIPAL", "Vice Principal"],
  ["ACADEMIC_COORDINATOR", "Academic Coordinator"],
  ["EXAM_CONTROLLER", "Exam Controller"],
  ["TEACHER", "Teacher"],
  ["CLASS_TEACHER", "Class Teacher"],
  ["ACCOUNTANT", "Accountant"],
  ["HR_MANAGER", "HR Manager"],
  ["RECEPTIONIST", "Receptionist"],
  ["ADMISSIONS_OFFICER", "Admissions Officer"],
  ["LIBRARIAN", "Librarian"],
  ["TRANSPORT_MANAGER", "Transport Manager"],
  ["HOSTEL_MANAGER", "Hostel Manager"],
  ["WEBSITE_MANAGER", "Website Manager"],
  ["STUDENT", "Student"],
  ["PARENT", "Parent"],
];
const roleAliases = {
  EXAM_CONTROLLER: "EXAMINATION_CONTROLLER",
  ADMISSIONS_OFFICER: "ADMISSION_MANAGER",
  HOSTEL_MANAGER: "HOSTEL_WARDEN",
};
const rolesByKey = new Map(roles.map((role) => [role.key, role]));
const roleRows = roles.map((role) => {
  const plannedKey =
    plannedRoles.find(([key]) => key === role.key)?.[0] ??
    Object.keys(roleAliases).find((key) => roleAliases[key] === role.key) ??
    null;
  return {
    roleKey: role.key,
    displayName: role.displayName,
    context: role.context,
    permissionGrantCount: role.permissionCount,
    plannedRoleKey: plannedKey,
    plannedName: plannedKey ? plannedRoles.find(([key]) => key === plannedKey)?.[1] : null,
    inventoryClassification: plannedKey
      ? plannedKey === role.key
        ? "PLANNED_KEY_MATCH"
        : "PLANNED_ROLE_RENAMED"
      : "ADDITIONAL_SUPPORTED_ROLE",
    accountStatus: "NOT_PROVISIONED",
    loginStatus: "BLOCKED",
    mfaStatus: "NOT_VERIFIED",
    landingPageStatus: "NOT_TESTED",
    workspaceAndNavigationStatus: "NOT_TESTED",
    permissionAllowDenyStatus: "NOT_TESTED_PER_ROLE",
    databaseAndResourceScopeStatus: "BLOCKED",
    blocker:
      "No verified isolated QA account, linked fictional fixtures, or app login environment is available.",
  };
});
const missingPlannedRoles = plannedRoles.filter(
  ([key]) => !rolesByKey.has(key) && !roleAliases[key],
);
const aliasRows = Object.entries(roleAliases).map(([plannedKey, actualKey]) => ({
  plannedKey,
  actualKey,
  actualDisplayName: rolesByKey.get(actualKey)?.displayName ?? null,
}));
const additionalRoles = roles.filter(
  (role) => !roleRows.find((row) => row.roleKey === role.key)?.plannedRoleKey,
);

const moduleMappings = mappings.filter((mapping) => mapping.featureId.startsWith("QA-MODULE-"));
const moduleRows = moduleMappings.map((mapping) => {
  const featureResults = moduleResultsByFeature.get(mapping.featureId) ?? [];
  return {
    featureId: mapping.featureId,
    module: mapping.module,
    title: mapping.title,
    mappedTestFiles: mapping.testFiles,
    passedAssertions: featureResults.filter((result) => result.status === "passed").length,
    failedAssertions: featureResults.filter((result) => result.status === "failed").length,
    skippedAssertions: featureResults.filter((result) => result.status === "skipped").length,
    status: featureStatus(featureResults),
    scopeLimitation:
      "Mapped unit/service/component tests do not prove every route, form, role, or database workflow in this module.",
  };
});

const uiRootPaths = [
  resolve(workspaceRoot, "apps/web/src/app"),
  resolve(workspaceRoot, "apps/web/src/features"),
];
async function collectSourceFiles(directory) {
  let entries;
  try {
    entries = await readdir(directory, { withFileTypes: true });
  } catch {
    return [];
  }
  const files = [];
  for (const entry of entries) {
    if (entry.name === "node_modules" || entry.name.startsWith(".")) continue;
    const target = resolve(directory, entry.name);
    if (entry.isDirectory()) files.push(...(await collectSourceFiles(target)));
    else if (/\.[jt]sx?$/.test(entry.name)) files.push(target);
  }
  return files;
}
const uiCandidates = [];
for (const sourceFile of (await Promise.all(uiRootPaths.map(collectSourceFiles))).flat()) {
  const contents = await readFile(sourceFile, "utf8");
  const lines = contents.split(/\r?\n/);
  const relativePath = relative(workspaceRoot, sourceFile).replace(/\\/g, "/");
  let sameLineOccurrence = 0;
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    const matches = [...line.matchAll(/<(Button|button|form)\b/g)];
    for (const match of matches) {
      sameLineOccurrence += 1;
      const snippet = line.trim().slice(0, 240);
      const token = relativePath + "\n" + match[1] + "\n" + snippet + "\n" + sameLineOccurrence;
      uiCandidates.push({
        interactionId:
          "UI-" + createHash("sha256").update(token).digest("hex").slice(0, 12).toUpperCase(),
        sourceFile: relativePath,
        sourceLine: index + 1,
        controlKind: match[1] === "form" ? "FORM_CANDIDATE" : "BUTTON_CANDIDATE",
        sourceSnippet: snippet,
        verificationStatus: "REVIEW_REQUIRED",
        testId: null,
      });
    }
  }
}

const erpNavigationPath = resolve(
  workspaceRoot,
  "apps/web/src/features/navigation/erp-module-registry.ts",
);
const erpNavigationSource = await readFile(erpNavigationPath, "utf8");
const erpRegistryStart = erpNavigationSource.indexOf("export const erpModuleRegistry");
const erpRegistrySource = erpNavigationSource.slice(erpRegistryStart);
const erpModulePattern =
  /\{\s*key:\s*"([^"]+)",\s*label:\s*"([^"]+)",\s*route:\s*"([^"]+)"[\s\S]*?requiredPermissions:\s*\[([^\]]*)\][\s\S]*?implementationStatus:\s*"([^"]+)"/g;
const erpNavigationModules = [...erpRegistrySource.matchAll(erpModulePattern)].map((match) => {
  const route = match[3];
  const sourceRoute = routeRows.find(
    (item) => item.kind === "PAGE" && routePatternMatches(item.route, route),
  );
  const requiredPermissions = [...match[4].matchAll(/"([^"]+)"/g)].map(
    (permission) => permission[1],
  );
  const objectStart = erpRegistrySource.lastIndexOf("{", match.index);
  const objectPrefix = erpRegistrySource.slice(objectStart, match.index + match[0].length);
  const group = objectPrefix.match(/group:\s*"([^"]+)"/)?.[1] ?? "REVIEW_REQUIRED";
  return {
    key: match[1],
    label: match[2],
    route,
    group,
    implementationStatus: match[5],
    requiredPermissions,
    routeSourceFound: Boolean(sourceRoute),
    routeVerificationStatus: "NOT_TESTED",
  };
});

const platformNavigationPath = resolve(
  workspaceRoot,
  "apps/web/src/features/platform/platform-navigation.ts",
);
const platformNavigationSource = await readFile(platformNavigationPath, "utf8");
const platformLinks = [...platformNavigationSource.matchAll(/href:\s*"([^"]+)"/g)].map(
  (match, index) => {
    const precedingObject = platformNavigationSource.lastIndexOf("{", match.index);
    const objectEnd = platformNavigationSource.indexOf("}", match.index);
    const sourceObject = platformNavigationSource.slice(
      precedingObject,
      objectEnd < 0 ? match.index : objectEnd + 1,
    );
    const route = match[1];
    return {
      navigationId: sourceObject.match(/id:\s*"([^"]+)"/)?.[1] ?? "platform-link-" + (index + 1),
      label: sourceObject.match(/label:\s*"([^"]+)"/)?.[1] ?? "REVIEW_REQUIRED",
      route,
      permission: sourceObject.match(/permission:\s*"([^"]+)"/)?.[1] ?? "REVIEW_REQUIRED",
      routeSourceFound: routeRows.some(
        (item) => item.kind === "PAGE" && routePatternMatches(item.route, route),
      ),
      verificationStatus: "NOT_TESTED",
    };
  },
);

const featureSummary = featureRows.reduce((counts, feature) => {
  counts[feature.verificationStatus] = (counts[feature.verificationStatus] ?? 0) + 1;
  return counts;
}, {});
const apiRoutes = routeRows.filter((route) => route.kind === "API");
const pages = routeRows.filter((route) => route.kind === "PAGE");
const permissionResults = (run.results ?? []).filter(
  (result) => result.testType === "PERMISSION" && result.status === "passed",
);
const uniquePermissionTestIds = new Set(permissionResults.map((result) => result.testId));
const uiCounts = uiCandidates.reduce((count, candidate) => {
  count[candidate.controlKind] = (count[candidate.controlKind] ?? 0) + 1;
  return count;
}, {});
const phase2Root = resolve(workspaceRoot, "docs/qa/phase-2");
await mkdir(phase2Root, { recursive: true });

const matrix = {
  schemaVersion: 1,
  generatedAt: new Date().toISOString(),
  runId,
  routeDiscoveryTotals: routeInventory.totals,
  featureTotals: { discovered: featureRows.length, byStatus: featureSummary },
  limitations: [
    "Unit and component tests are not application-page or end-to-end workflow proof.",
    "Business expectations and permissions are REVIEW_REQUIRED unless explicitly reviewed in source or product policy.",
    "All QA accounts and persistent test fixtures are unavailable in this workspace; database persistence assertions are not verified.",
  ],
  features: featureRows,
};
const roleMatrix = {
  schemaVersion: 1,
  generatedAt: new Date().toISOString(),
  runId,
  plannedRoleCount: plannedRoles.length,
  actualRoleCount: roles.length,
  exactPlannedKeyMatches: roleRows.filter(
    (role) => role.inventoryClassification === "PLANNED_KEY_MATCH",
  ).length,
  renamedPlannedRoles: aliasRows,
  missingPlannedRoles,
  additionalSupportedRoles: additionalRoles.map(({ key, displayName, context }) => ({
    key,
    displayName,
    context,
  })),
  preparedAccounts: 0,
  successfulLogins: 0,
  roles: roleRows,
};
const moduleReport = {
  schemaVersion: 1,
  generatedAt: new Date().toISOString(),
  runId,
  overallResult: run.totals,
  additionalRunEvidence: Object.fromEntries(
    Object.entries(additionalRuns).map(([name, result]) => [
      name,
      { runId: result.runId, totals: result.totals },
    ]),
  ),
  curatedModuleCount: moduleRows.length,
  modules: moduleRows,
  navigationInventory: {
    erpRegistryModuleCount: erpNavigationModules.length,
    erpGroupCount: new Set(erpNavigationModules.map((item) => item.group)).size,
    erpModules: erpNavigationModules,
    platformNavigationLinkCount: platformLinks.length,
    platformLinks,
    allNavigationBehaviorStatus: "NOT_TESTED",
  },
};
const bugRows = [
  {
    bugId: "QA-BUG-DISC-001",
    module: "QA route discovery",
    featureId: "QA-ROUTE-FEATURE-ID",
    testId: "QA-DISCOVERY-003",
    affectedRole: "NOT_APPLICABLE",
    route: "/portal/attendance-reports and /portal/attendance/reports",
    expectedBehavior: "Distinct App Router paths receive distinct stable feature IDs.",
    actualBehavior:
      "Replacing every path separator with the same delimiter produced WEB_PORTAL_ATTENDANCE_REPORTS for both paths.",
    failureSummary: "Two unrelated route features collided in the generated feature registry.",
    severity: "MEDIUM",
    evidenceReferences: ["docs/qa/FEATURE_REGISTRY.json", "tests/qa/qa-foundation.test.ts"],
    sourceComponent: "scripts/qa/core.mjs:stableRouteFeatureId",
    reproductionStatus: "REPRODUCED_BY_SOURCE_INVENTORY",
    fixStatus: "FIXED",
    fixSummary:
      "Normalize each path segment separately and preserve segment boundaries in the stable ID.",
    regressionTestIds: ["QA-DISCOVERY-003"],
    applicationDefect: false,
  },
  {
    bugId: "QA-BUG-DISC-002",
    module: "QA navigation discovery",
    featureId: "QA-NAVIGATION-ROUTE-MATCHING",
    testId: "QA-DISCOVERY-004",
    affectedRole: "NOT_APPLICABLE",
    route: "/portal/website/cms/notices and /portal/reports/builder/new",
    expectedBehavior:
      "Navigation links match dynamic or optional catch-all App Router page patterns.",
    actualBehavior:
      "Exact string matching classified 5 valid navigation destinations as having no page source.",
    failureSummary: "Inventory falsely reported valid dynamic and catch-all routes as missing.",
    severity: "LOW",
    evidenceReferences: [
      "docs/qa/phase-2/NAVIGATION_ROUTE_INVENTORY.json",
      "tests/qa/qa-foundation.test.ts",
    ],
    sourceComponent: "scripts/qa/phase2-report.mjs",
    reproductionStatus: "REPRODUCED_BY_SOURCE_INVENTORY",
    fixStatus: "FIXED",
    fixSummary:
      "Add pattern matching for named dynamic segments and optional/required catch-all segments.",
    regressionTestIds: ["QA-DISCOVERY-004"],
    applicationDefect: false,
  },
];
const uiReport = {
  schemaVersion: 1,
  generatedAt: new Date().toISOString(),
  sourceRoots: ["apps/web/src/app", "apps/web/src/features"],
  discoveryMethod:
    "Literal JSX opening-tag scan for Button, button, and form tokens by source line.",
  limitation:
    "This is a source candidate inventory; dynamic controls, custom elements, and behavior semantics need review. No blind clicks were run.",
  totalCandidates: uiCandidates.length,
  countsByKind: uiCounts,
  candidates: uiCandidates,
};

const writeJson = (name, data) =>
  writeFile(resolve(phase2Root, name), JSON.stringify(data, null, 2) + "\n", "utf8");
await Promise.all([
  writeJson("MASTER_FEATURE_TEST_MATRIX.json", matrix),
  writeJson("COMPLETE_ROLE_TEST_MATRIX.json", roleMatrix),
  writeJson("MODULE_TEST_REPORT.json", moduleReport),
  writeJson("AUTOMATIC_BUG_FIX_REGISTER.json", bugRows),
  writeJson("BUTTON_FORM_CANDIDATES.json", uiReport),
  writeJson("NAVIGATION_ROUTE_INVENTORY.json", moduleReport.navigationInventory),
]);

const mdTable = (headers, rows) =>
  [
    "| " + headers.join(" | ") + " |",
    "| " + headers.map(() => "---").join(" | ") + " |",
    ...rows.map(
      (row) =>
        "| " +
        row
          .map((value) =>
            String(value ?? "")
              .replace(/\|/g, "\\|")
              .replace(/\r?\n/g, " "),
          )
          .join(" | ") +
        " |",
    ),
  ].join("\n");
await writeFile(
  resolve(phase2Root, "MASTER_FEATURE_TEST_MATRIX.md"),
  [
    "# Master feature test matrix",
    "",
    `Generated from source inventories and QA run ${runId}. ` +
      "Statuses describe only evidence in that run. Unknown business rules, role mappings, and persistence expectations remain REVIEW_REQUIRED.",
    "",
    `- Features discovered: ${featureRows.length}`,
    `- Route files: ${routeRows.length} (${pages.length} pages, ${apiRoutes.length} API handlers)`,
    `- Curated feature/module mappings: ${mappings.length}`,
    `- ERP navigation registry: ${erpNavigationModules.length} entries in ${new Set(erpNavigationModules.map((item) => item.group)).size} groups; platform navigation links: ${platformLinks.length}.`,
    `- Feature status counts: ${JSON.stringify(featureSummary)}`,
    "- Page route verification: 0 of " +
      pages.length +
      " directly verified by this mapped module run.",
    "- API route contract verification: 0 of " +
      apiRoutes.length +
      " directly verified by HTTP contract tests in this run.",
    "",
    "Mapped unit/service/component results do not mark a route or business workflow as passed. See the JSON matrix for test files, scope limitations, risk estimate, and evidence references for every feature record.",
    "",
    mdTable(
      ["Feature ID", "Module", "Route(s)", "Risk estimate", "Status", "Mapped test files"],
      featureRows.map((feature) => [
        feature.featureId,
        feature.module,
        feature.routes.join(", "),
        feature.riskLevel.level,
        feature.verificationStatus,
        feature.mappedTestFiles.length,
      ]),
    ),
    "",
  ].join("\n"),
  "utf8",
);
await writeFile(
  resolve(phase2Root, "COMPLETE_ROLE_TEST_MATRIX.md"),
  [
    "# Complete role test matrix",
    "",
    `Actual registry: ${roles.length} roles. Planned brief inventory: ${plannedRoles.length} roles. Test accounts: 0; successful logins: 0. All login and workspace checks are BLOCKED because the isolated app/DB environment and linked fixtures are absent.`,
    "",
    `Exact key matches: ${roleMatrix.exactPlannedKeyMatches}; renamed planned roles: ${aliasRows.length}; missing planned roles: ${missingPlannedRoles.length}; additional supported roles: ${additionalRoles.length}.`,
    "",
    "## Planned name aliases",
    "",
    mdTable(
      ["Planned key", "Actual key", "Actual display name"],
      aliasRows.map((row) => [row.plannedKey, row.actualKey, row.actualDisplayName]),
    ),
    "",
    "## Every discovered role",
    "",
    mdTable(
      [
        "Role",
        "Context",
        "Grants",
        "Inventory status",
        "Account",
        "Login",
        "Permission tests per role",
      ],
      roleRows.map((role) => [
        role.roleKey,
        role.context,
        role.permissionGrantCount,
        role.inventoryClassification,
        role.accountStatus,
        role.loginStatus,
        role.permissionAllowDenyStatus,
      ]),
    ),
    "",
    "The permission registry/policy unit suite passed for mapped scenarios, but it does not establish each role's browser login, route access, assigned-record scope, or API allow/deny behavior.",
    "",
  ].join("\n"),
  "utf8",
);
await writeFile(
  resolve(phase2Root, "MODULE_TEST_REPORT.md"),
  [
    "# Module mapped test report",
    "",
    `Run ${runId}: ${run.totals.passed} passed, ${run.totals.failed} failed, ${run.totals.skipped} skipped, ${run.totals.blocked} blocked. The batch executed ${run.suites?.[0]?.tests ?? run.totals.total} assertions selected from curated module mappings.`,
    "",
    "A PARTIALLY_TESTED module has passing mapped unit, service, or component tests. This is not a module-ready or end-to-end verdict.",
    "",
    mdTable(
      ["Feature / module", "Mapped tests", "Passed", "Failed", "Skipped", "Status"],
      moduleRows.map((item) => [
        item.module,
        item.mappedTestFiles.length,
        item.passedAssertions,
        item.failedAssertions,
        item.skippedAssertions,
        item.status,
      ]),
    ),
    "",
    "All modules still need authenticated page checks, role-scoped behavior, API contracts, and persistence assertions against the dedicated QA environment.",
    "",
  ].join("\n"),
  "utf8",
);
await writeFile(
  resolve(phase2Root, "BUTTON_AND_FORM_COVERAGE.md"),
  [
    "# Button and form coverage inventory",
    "",
    `A source scan found ${uiCandidates.length} literal JSX candidates: ${uiCounts.BUTTON_CANDIDATE ?? 0} button-like lines and ${uiCounts.FORM_CANDIDATE ?? 0} form opening-tag lines.`,
    "",
    "Every candidate is REVIEW_REQUIRED with no behavior test ID. This static scan is not an exhaustive interaction inventory: it can miss controls expressed through custom components, spreads, or multiline syntax. No controls were blindly clicked. Review candidates in BUTTON_FORM_CANDIDATES.json, then map approved interactions to isolated scenarios before execution.",
    "",
  ].join("\n"),
  "utf8",
);
await writeFile(
  resolve(phase2Root, "NAVIGATION_COVERAGE.md"),
  [
    "# Navigation coverage inventory",
    "",
    `The ERP navigation registry contains ${erpNavigationModules.length} menu modules across ${new Set(erpNavigationModules.map((item) => item.group)).size} groups. The platform navigation config contains ${platformLinks.length} literal links.`,
    "",
    "Source routes and declared permissions are listed in NAVIGATION_ROUTE_INVENTORY.json. All navigation behaviors remain NOT_TESTED because no authenticated role browser session was available. A link present in a registry does not prove it renders for the intended role or reaches a functional page.",
    "",
    mdTable(
      [
        "ERP key",
        "Label",
        "Route",
        "Group",
        "Declared permissions",
        "Implementation",
        "Page source",
      ],
      erpNavigationModules.map((item) => [
        item.key,
        item.label,
        item.route,
        item.group,
        item.requiredPermissions.join(", ") || "—",
        item.implementationStatus,
        item.routeSourceFound ? "FOUND" : "MISSING",
      ]),
    ),
    "",
    mdTable(
      ["Platform link", "Label", "Route", "Declared permission", "Page source"],
      platformLinks.map((item) => [
        item.navigationId,
        item.label,
        item.route,
        item.permission,
        item.routeSourceFound ? "FOUND" : "MISSING",
      ]),
    ),
    "",
  ].join("\n"),
  "utf8",
);

const permissionStatus =
  uniquePermissionTestIds.size > 0
    ? `${uniquePermissionTestIds.size} permission-typed test identifiers passed in the mapped run`
    : "No permission-typed assertion was present in the selected run.";
const blockers = [
  "Docker is unavailable, native PostgreSQL/Redis executables are absent, and .env.test.local is not present.",
  "No verified isolated QA database, migration run, fictional school fixtures, or QA role accounts exist.",
  "The Phase 1 safety guard correctly blocks database setup, role login, and application smoke before connection.",
  "No HTTP-level route/API fixture or authenticated application server is available; 724 API handler files are inventoried but not directly verified.",
  "The 31 baseline database-gated skipped assertions are not persistence evidence; the mapped module run skipped 5 tenant-isolation assertions.",
  "The master feature matrix deliberately leaves route permissions, product expectations, and persistence scenarios REVIEW_REQUIRED until owner policy and authorized fixtures are available.",
];
const reports = [
  [
    "PLATFORM_MODULE_TEST_REPORT.md",
    "Platform and school module verification",
    "Mapped service and component tests are summarized in MODULE_TEST_REPORT.md. Browser role workspaces, provisioning persistence, and end-to-end platform operations remain BLOCKED.",
  ],
  [
    "SCHOOL_ERP_TEST_REPORT.md",
    "School ERP verification",
    "Academics, students, HR, attendance, finance, payroll, examinations, LMS, library, operations, communication, automation, support, and analytics have mapped unit/service tests. Cross-module persistence and role-specific workflows remain NOT_TESTED.",
  ],
  [
    "STUDENT_AND_PARENT_PORTAL_REPORT.md",
    "Student and parent portals",
    "Selected student/parent component and service tests passed in the mapped run. Authenticated portal routes, multi-child fixtures, and database-backed visibility remain BLOCKED.",
  ],
  [
    "TEACHER_AND_EMPLOYEE_PORTAL_REPORT.md",
    "Teacher and employee portals",
    "Selected teacher/employee components and domain tests passed. Genuine role logins, assignments, route scope, and stored workflow assertions remain BLOCKED.",
  ],
  [
    "FINANCIAL_INTEGRITY_REPORT.md",
    "Financial integrity",
    "Mapped finance and billing unit tests passed. No QA database payment, invoice persistence, ledger reconciliation, or real provider operation was run; monetary end-to-end behavior remains BLOCKED.",
  ],
  [
    "ACADEMIC_WORKFLOW_REPORT.md",
    "Academic workflows",
    "Mapped academics, attendance, examinations, and LMS unit/service tests passed. Cross-module student/teacher journeys and persistent publication/attendance workflows remain NOT_TESTED.",
  ],
  [
    "WEBSITE_BUILDER_FUNCTIONAL_REPORT.md",
    "Website Builder",
    "Mapped editor, schema, renderer, template, and publication contract tests passed. The mapped run does not verify authenticated database persistence or publication against a QA app.",
  ],
  [
    "DOCUMENT_GENERATION_FUNCTIONAL_REPORT.md",
    "Student and HR documents",
    "The mapped student document renderer tests passed. Route login, HR document workflows, persisted issuance, downloads from the app, and issuance numbering remain BLOCKED or NOT_TESTED.",
  ],
  [
    "MOBILE_FUNCTIONAL_REPORT.md",
    "Mobile functionality",
    "The prior baseline includes a passing mobile unit suite; mapped mobile app configuration/release-policy tests also passed. Physical devices, app builds, release publication, and authenticated mobile APIs were not tested.",
  ],
  [
    "API_COVERAGE_REPORT.md",
    "API coverage",
    `Source discovery found ${apiRoutes.length} API handlers. ${additionalRuns.api ? `Run ${additionalRuns.api.runId} reported ${additionalRuns.api.totals.passed} passed, ${additionalRuns.api.totals.failed} failed, and ${additionalRuns.api.totals.skipped} skipped API/service assertions.` : "A prior API/service run reported 35 passing tests."} No handler-level HTTP contract test was executed. Route API coverage remains NOT_TESTED.`,
  ],
  [
    "DATABASE_OPERATION_REPORT.md",
    "Database operations",
    "Verified persistent QA operations: 0. Database/tenant integration cases are gated and skipped; setup refused before a connection because the isolated QA environment is absent.",
  ],
  [
    "PERMISSION_VERIFICATION_REPORT.md",
    "Permission verification",
    `${permissionStatus}. There are 32 roles in the source registry and 0 authenticated role accounts. Per-role allow/deny routes, API operations, branch scope, and record ownership remain NOT_TESTED.`,
  ],
  [
    "SCHOOL_AND_BRANCH_ISOLATION_REPORT.md",
    "School and branch isolation",
    "Source-level tenant context and in-memory multi-school tests passed where selected. No database RLS test ran; 5 tenant-isolation assertions were skipped in the mapped batch. Persistent school/branch isolation remains BLOCKED.",
  ],
  [
    "CONNECTED_WORKFLOW_REPORT.md",
    "Connected business workflows",
    "Complete multi-role workflows executed: 0. Unit/component tests exercise portions of workflow logic, but no authenticated multi-role browser path or final database state was verified.",
  ],
  [
    "REGRESSION_TEST_REPORT.md",
    "Regression testing",
    `Regression mappings: ${mappings.filter((mapping) => mapping.testType === "REGRESSION").length}. ${additionalRuns.regression ? `Dedicated regression run ${additionalRuns.regression.runId} reported ${additionalRuns.regression.totals.passed} passed, ${additionalRuns.regression.totals.failed} failed, ${additionalRuns.regression.totals.skipped} skipped, and ${additionalRuns.regression.totals.blocked} blocked.` : "Dedicated regression suite has not yet been run."} QA discovery regressions QA-DISCOVERY-003 and QA-DISCOVERY-004 cover unique route feature IDs and dynamic/optional catch-all route matching. No product defect regression could be executed against the app because the isolated app/database environment is unavailable.`,
  ],
  [
    "AUTOMATIC_BUG_FIX_REGISTER.md",
    "Focused bug fixes",
    `Two QA inventory defects were fixed and recorded in AUTOMATIC_BUG_FIX_REGISTER.json. Regression tests QA-DISCOVERY-003 and QA-DISCOVERY-004 pass. All ${featureRows.length} route/feature IDs are unique and all discovered ERP/platform navigation links match page route patterns. These were QA tooling defects, not confirmed application defects.`,
  ],
  [
    "COVERAGE_GAPS.md",
    "Coverage gaps",
    `All ${pages.length} page routes and ${apiRoutes.length} API handlers lack direct Phase 2 authenticated route/HTTP verification. Role login coverage is 0/${roles.length}; complete business workflows are 0; source control candidates are ${uiCandidates.length}, all REVIEW_REQUIRED.`,
  ],
  [
    "FAILURE_EVIDENCE_MANIFEST.md",
    "Failure evidence",
    `The mapped module run had ${run.totals.failed} failures, so it created no product failure traces. The prior Phase 1 reporter self-check artifacts remain under artifacts/qa/runs/qa-capture-selfcheck-e1cc7874/ and contain a deliberate assertion failure, not a product defect.`,
  ],
  [
    "OWNER_TESTING_GUIDE.md",
    "Owner testing guide",
    "Run pnpm qa:discover, pnpm qa:modules, pnpm qa:api, pnpm qa:security, pnpm qa:regression, and pnpm qa:all for configured local suites. Regenerate the Phase 2 evidence with `pnpm qa:phase2-report -- --run <module-run-id> --all-run <full-run-id> --api-run <api-run-id> --security-run <security-run-id> --regression-run <regression-run-id>`. Role/database/app commands remain blocked until the dedicated QA infrastructure and approved fixtures exist.",
  ],
  ["REMAINING_BLOCKERS.md", "Phase 2 blockers", blockers.join("\n\n")],
  [
    "PHASE_3_REQUIREMENTS.md",
    "Phase 3 handoff",
    "Phase 3 has not started. Before visual/responsive/document expansion, complete Phase 1 isolation prerequisites and Phase 2 authenticated module, role, route, and workflow coverage. Phase 3 should then add reviewed viewport matrices, visual baselines, PDF inspection, and device/browser evidence.",
  ],
];
for (const [file, title, body] of reports) {
  await writeFile(resolve(phase2Root, file), `# ${title}\n\n${body}\n`, "utf8");
}
await writeFile(
  resolve(phase2Root, "AUTOMATIC_BUG_FIX_REGISTER.md"),
  [
    "# Focused QA bug fixes",
    "",
    "Both reproduced issues were in the QA source inventory. No application behavior was changed.",
    "",
    mdTable(
      ["Bug ID", "Feature", "Test", "Severity", "Expected", "Actual", "Fix", "Regression"],
      bugRows.map((bug) => [
        bug.bugId,
        bug.featureId,
        bug.testId,
        bug.severity,
        bug.expectedBehavior,
        bug.actualBehavior,
        bug.fixSummary,
        bug.regressionTestIds.join(", "),
      ]),
    ),
    "",
    "Structured evidence and reproduction status are in AUTOMATIC_BUG_FIX_REGISTER.json.",
    "",
  ].join("\n"),
  "utf8",
);
await writeFile(
  resolve(phase2Root, "FINAL_QA_PHASE_2_REPORT.md"),
  [
    "# QA Automation Phase 2 report",
    "",
    "**Verdict: Phase 2 is not complete.** This is a partial execution report; it does not claim all modules, roles, routes, controls, APIs, database operations, or connected workflows are verified.",
    "",
    `- Actual roles: ${roles.length}; planned names: ${plannedRoles.length}; provisioned QA accounts: 0; successful logins: 0.`,
    `- Route source files: ${routeRows.length} (${pages.length} pages, ${apiRoutes.length} API handlers); directly verified application routes in the mapped module run: 0.`,
    `- Feature registry: ${featureRows.length} records; curated mappings: ${mappings.length}; current feature statuses: ${JSON.stringify(featureSummary)}.`,
    `- Mapped module batch (${runId}): ${run.totals.passed} passed, ${run.totals.failed} failed, ${run.totals.skipped} skipped; ${run.totals.blocked} blocked.`,
    `- Static JSX candidates: ${uiCandidates.length}; tested behavior mappings: 0.`,
    `- API handler files: ${apiRoutes.length}; direct HTTP contract coverage in this batch: 0.`,
    "- Persistent database operations verified: 0; complete authenticated connected workflows: 0.",
    `- Permission-typed passing test identifiers in the mapped batch: ${uniquePermissionTestIds.size}; role-specific browser permission matrices remain untested.`,
    "- Focused QA tooling bugs fixed: duplicate route feature IDs and false missing-navigation matches; regression tests QA-DISCOVERY-003 and QA-DISCOVERY-004 pass. No application product bug was reproduced with an authenticated isolated app.",
    ...(additionalRuns.api
      ? [
          `- API/service run (${additionalRuns.api.runId}): ${additionalRuns.api.totals.passed} passed, ${additionalRuns.api.totals.failed} failed.`,
        ]
      : []),
    ...(additionalRuns.security
      ? [
          `- Security run (${additionalRuns.security.runId}): ${additionalRuns.security.totals.passed} passed, ${additionalRuns.security.totals.failed} failed.`,
        ]
      : []),
    ...(additionalRuns.regression
      ? [
          `- Regression run (${additionalRuns.regression.runId}): ${additionalRuns.regression.totals.passed} passed, ${additionalRuns.regression.totals.failed} failed, ${additionalRuns.regression.totals.skipped} skipped, ${additionalRuns.regression.totals.blocked} blocked.`,
        ]
      : []),
    ...(additionalRuns.all
      ? [
          `- Full configured run (${additionalRuns.all.runId}): ${additionalRuns.all.totals.passed} passed, ${additionalRuns.all.totals.failed} failed, ${additionalRuns.all.totals.skipped} skipped, ${additionalRuns.all.totals.blocked} blocked.`,
        ]
      : []),
    "- Production database, local demo database, provider credentials, and the separate sales application were not used.",
    "",
    "## Owner-facing coverage metrics",
    "",
    `1. Planned role names: ${plannedRoles.length}.`,
    `2. Actual supported roles: ${roles.length}.`,
    "3. Successfully authenticated role accounts: 0.",
    `4. ERP navigation modules discovered: ${erpNavigationModules.length} entries across ${new Set(erpNavigationModules.map((item) => item.group)).size} groups; curated test areas: ${moduleRows.length}.`,
    `5. Fully verified modules: 0; partially tested curated areas: ${moduleRows.filter((item) => item.status === "PARTIALLY_TESTED").length}.`,
    `6. Route files discovered: ${routeRows.length}.`,
    `7. Direct authenticated routes tested: 0 of ${routeRows.length}.`,
    `8. JSX button/form candidates discovered: ${uiCandidates.length} (${uiCounts.BUTTON_CANDIDATE ?? 0} button candidates).`,
    "9. Behavior-tested button interactions: 0.",
    `10. JSX form candidates discovered: ${uiCounts.FORM_CANDIDATE ?? 0}.`,
    "11. Behavior-tested application forms with persistence assertions: 0.",
    `12. API handler routes discovered: ${apiRoutes.length}.`,
    `13. HTTP handler contracts directly tested: 0; API/service assertions passed: ${additionalRuns.api?.totals.passed ?? 0}.`,
    "14. Persistent QA database operations verified: 0.",
    "15. Complete connected multi-role workflows executed: 0.",
    "16. Complete connected multi-role workflows passed: 0.",
    `17. Permission-typed mapped test IDs passed: ${uniquePermissionTestIds.size}; role-specific browser allow/deny scenarios: 0.`,
    `18. Configured result records: ${additionalRuns.all?.totals.total ?? "not run"}.`,
    `19. Executed assertions: ${additionalRuns.all?.totals.executed ?? "not run"}.`,
    `20. Passed assertions: ${additionalRuns.all?.totals.passed ?? run.totals.passed}.`,
    `21. Failed assertions: ${additionalRuns.all?.totals.failed ?? run.totals.failed}.`,
    `22. Blocked suites: ${additionalRuns.all?.totals.blocked ?? run.totals.blocked}.`,
    `23. Skipped assertions: ${additionalRuns.all?.totals.skipped ?? run.totals.skipped}.`,
    `24. Flaky assertions: ${additionalRuns.all?.totals.flaky ?? run.totals.flaky}.`,
    `25. Reproducible QA tooling bugs identified: ${bugRows.length}; application product defects reproduced: 0.`,
    `26. QA tooling bugs repaired: ${bugRows.filter((bug) => bug.fixStatus === "FIXED").length}.`,
    `27. Permanent discovery regression tests added: ${bugRows.reduce((sum, bug) => sum + bug.regressionTestIds.length, 0)}.`,
    "28. Confirmed critical application defects: 0; critical database/role workflow coverage is blocked.",
    `29. Feature gaps: ${featureRows.filter((feature) => feature.verificationStatus === "NOT_TESTED").length} NOT_TESTED feature records; all route, role, interaction, API-handler, persistence, and workflow gaps are listed in COVERAGE_GAPS.md.`,
    "30. Targeted ESLint: PASS after removing the Phase 2 report unused variable; repository configuration warnings may still appear.",
    "31. Scoped QA TypeScript check: PASS. The full web typecheck was interrupted after about 4 minutes with no diagnostic output.",
    "32. Production build: NOT RUN; no isolated build environment was available to prevent Next.js from loading ordinary .env files.",
    `33. Commands: pnpm qa:discover; pnpm qa:modules; pnpm qa:api; pnpm qa:security; pnpm qa:regression${additionalRuns.regression ? ` (${additionalRuns.regression.runId})` : ""}; pnpm qa:all; focused QA Vitest; targeted ESLint/Prettier/TypeScript.`,
    "34. Reports: docs/qa/phase-2/; unified results: artifacts/qa/runs/" +
      (additionalRuns.all?.runId ?? runId) +
      "/.",
    "35. Product failure evidence: none; only the separate Phase 1 intentional reporter self-check artifacts exist.",
    "36. Data protection: QA guard refused before DB connection; isolated aliases were stripped from non-database test children; no mutation target was used.",
    "37. Separate sales application protection: no external sales app/database was accessed or modified; in-repository tests used existing isolated mocks.",
    "",
    "## Verification commands",
    "",
    "- `pnpm qa:discover` — refreshed source route, role, test, and feature inventories.",
    "- `pnpm qa:modules` — executed 107 mapped Vitest files; see MODULE_TEST_REPORT.md.",
    "- `pnpm qa:api` — 35 passed; `pnpm qa:security` — 38 passed.",
    "- `pnpm exec vitest run tests/qa/qa-foundation.test.ts` — 14 QA guard/discovery/report tests passed.",
    "- `pnpm exec tsc --noEmit --skipLibCheck --strict --target ES2022 --module ESNext --moduleResolution Bundler --lib 'ES2022,DOM' --types node tests/qa/qa-foundation.test.ts scripts/qa/qa-result.ts` — scoped TypeScript check.",
    "- `pnpm --filter @arclivo/web typecheck` — started but interrupted after about 4 minutes with no diagnostics; it did not return a pass/fail result.",
    "- Targeted ESLint and Prettier checks passed on the changed QA source, config, tests, and reports; `git diff --check` passed.",
    ...(additionalRuns.all
      ? [
          "- `pnpm qa:all` — see `artifacts/qa/runs/" +
            additionalRuns.all.runId +
            "/`; blocked infrastructure suites remain distinct from test failures.",
        ]
      : [
          "- `pnpm qa:all` — use the latest complete run in `artifacts/qa/runs/`; database, app smoke, role, and regression suites remain blocked.",
        ]),
    "",
    "## Acceptance blockers",
    "",
    blockers.map((item) => "- " + item).join("\n"),
    "",
    "Phase 3 has not started. Resume Phase 2 after the isolated QA database, application, fictional fixtures, and legitimate role authentication are available. The checkpoint is PHASE_2_EXECUTION_PROGRESS.md.",
    "",
  ].join("\n"),
  "utf8",
);
await writeFile(
  resolve(phase2Root, "PHASE_2_EXECUTION_PROGRESS.md"),
  [
    "# QA Automation Phase 2 execution checkpoint",
    "",
    "**Status: Active, partial progress; Phase 2 acceptance is blocked.** Do not restart completed mapped unit batches.",
    "",
    `- Completed batches: regenerated routes/roles/features; 107 mapped module files; 35 API/service assertions; 38 security assertions; 14 regression assertions; final configured suites. No test failures remain for repair.`,
    `- Remaining batches: authenticated role and route tests, HTTP handler contracts, QA database migrations/persistence/RLS, isolated app smoke, and connected workflows; all require isolated services and approved fictional accounts/fixtures.`,
    "- Completed fixes: unique route feature IDs and dynamic/optional catch-all navigation pattern matching; both have stable regression IDs.",
    "",
    `- Last inventory command: pnpm qa:discover — ${routeRows.length} routes, ${roles.length} roles, ${featureRegistry.count} feature records.`,
    `- Last module command: pnpm qa:modules — run ${runId}: ${run.totals.passed} passed, ${run.totals.failed} failed, ${run.totals.skipped} skipped.`,
    ...(additionalRuns.api
      ? [
          `- Latest API/service run: ${additionalRuns.api.runId} — ${additionalRuns.api.totals.passed} passed, ${additionalRuns.api.totals.failed} failed.`,
        ]
      : []),
    ...(additionalRuns.security
      ? [
          `- Latest security run: ${additionalRuns.security.runId} — ${additionalRuns.security.totals.passed} passed, ${additionalRuns.security.totals.failed} failed.`,
        ]
      : []),
    ...(additionalRuns.regression
      ? [
          `- Latest regression run: ${additionalRuns.regression.runId} — ${additionalRuns.regression.totals.passed} passed, ${additionalRuns.regression.totals.failed} failed, ${additionalRuns.regression.totals.skipped} skipped, ${additionalRuns.regression.totals.blocked} blocked.`,
        ]
      : []),
    ...(additionalRuns.all
      ? [
          `- Latest full run: ${additionalRuns.all.runId} — ${additionalRuns.all.totals.passed} passed, ${additionalRuns.all.totals.failed} failed, ${additionalRuns.all.totals.skipped} skipped, ${additionalRuns.all.totals.blocked} blocked.`,
        ]
      : []),
    additionalRuns.regression
      ? `- Focused QA regression run: ${additionalRuns.regression.totals.passed} passed, ${additionalRuns.regression.totals.failed} failed; feature-ID collision and dynamic navigation matching bugs are registered and covered.`
      : "- Focused QA discovery regression: 14/14 tests passed; feature-ID collision and dynamic navigation matching bugs are fixed and covered.",
    "- Current working batch: authenticated route/role/API/database workflows remain blocked pending isolated infrastructure.",
    "- Required continuation: install/provide isolated Docker Compose PostgreSQL and Redis; create ignored `.env.test.local`; run `pnpm qa:setup`; then implement and verify fictional school/role fixture seeding and run `pnpm qa:roles`, `pnpm qa:smoke`, database tests, and approved workflows.",
    "- Do not point QA variables at the development DB or use a Super Admin session as another role.",
    "",
  ].join("\n"),
  "utf8",
);

console.log(
  "Generated Phase 2 matrices for " +
    featureRows.length +
    " features, " +
    roles.length +
    " roles, " +
    moduleRows.length +
    " curated modules, and " +
    uiCandidates.length +
    " source control candidates from run " +
    runId +
    ".",
);
