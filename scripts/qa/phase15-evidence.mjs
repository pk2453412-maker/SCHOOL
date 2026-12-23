import { readFile, writeFile } from "node:fs/promises";
import { basename, resolve } from "node:path";

const evidence = resolve(import.meta.dirname, "../../artifacts/qa/phase-15");
async function readJson(path) {
  try {
    return JSON.parse((await readFile(path, "utf8")).replace(/^\uFEFF/, ""));
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }
}

const rowsToCsv = (rows) =>
  rows
    .map((row) => row.map((cell) => `"${String(cell ?? "").replaceAll('"', '""')}"`).join(","))
    .join("\n") + "\n";
const writeJson = (name, value) =>
  writeFile(resolve(evidence, name), JSON.stringify(value, null, 2) + "\n");
const writeCsv = (name, rows) => writeFile(resolve(evidence, name), rowsToCsv(rows));
const reportNames = [
  "root-regression.json",
  "mobile-regression.json",
  "student-documents-tests.json",
];
const roleAliases = { HR_MANAGER: "HR", FRONT_OFFICE_STAFF: "EMPLOYEE", CLASS_TEACHER: "TEACHER" };

const [registry, roles, android, pwa, qr, ...vitest] = await Promise.all([
  readJson(resolve(evidence, "inventory/FEATURE_REGISTRY.json")),
  readJson(resolve(evidence, "inventory/ROLE_ACCOUNT_INVENTORY.json")),
  readJson(resolve(evidence, "android/build-result.json")),
  readJson(resolve(evidence, "onboarding/white-label-results.json")),
  readJson(resolve(evidence, "posters/results.json")),
  ...reportNames.map((name) => readJson(resolve(evidence, name))),
]);
const api = await Promise.all(
  process.argv.slice(2).map(async (file) => ({
    report: basename(file),
    result: await readJson(resolve(file)),
  })),
);
const roleEvidence = [];
for (const role of roles.roles) {
  const persona = roleAliases[role.key] ?? role.key;
  const observed = api.flatMap(({ report, result }) => {
    if (!result) return [];
    const login = result.results.find(
      (entry) => entry.name === `${persona} mobile login and bootstrap`,
    );
    if (!login) return [];
    const dashboard = result.results.find((entry) => entry.name === `${persona} dashboard`);
    const logout = result.results.find(
      (entry) => entry.name === `${persona} logout revokes session`,
    );
    return [
      [
        role.key,
        role.context,
        result.schoolCode,
        login.status,
        dashboard?.status,
        logout?.status,
        report,
      ],
    ];
  });
  if (role.key === "SUPER_ADMIN") {
    roleEvidence.push([
      role.key,
      role.context,
      "PLATFORM",
      "BROWSER_TOTP_PASS",
      "BROWSER_ADMIN_PASS",
      "",
      "onboarding-v4.log",
    ]);
  } else {
    roleEvidence.push(
      ...(observed.length
        ? observed
        : [[role.key, role.context, "", "NO_OBSERVED_RESULT", "", "", ""]]),
    );
  }
}

const blockers = [
  { id: "QA15-09", gate: "Full restricted PostgreSQL integration suite", state: "OPEN" },
  {
    id: "QA15-10",
    gate: "Physical Android and approved signing and update verification",
    state: "OPEN",
  },
  { id: "QA15-11", gate: "Notification provider and queue verification", state: "OPEN" },
  {
    id: "QA15-12",
    gate: "iPhone Home Screen, verified TLS distribution, backup and realistic load",
    state: "OPEN",
  },
  {
    id: "QA15-14",
    gate: "Complete feature, role workflow, language, theme and accessibility acceptance",
    state: "OPEN",
  },
];

const defectDocument = await readFile(resolve(import.meta.dirname,
  "../../docs/mobile-v2/phase-15/DEFECTS_AND_BLOCKERS.md"), "utf8");
const defects = defectDocument.split(/\r?\n/).filter((line) => line.startsWith("| QA15-") )
  .map((line) => line.split("|").slice(1, -1).map((cell) => cell.trim()));

await Promise.all([
  writeCsv("feature-matrix.csv", [
    [
      "feature_id",
      "title",
      "module",
      "routes",
      "linked_tests",
      "source_coverage",
      "feature_result",
    ],
    ...registry.features.map((feature) => [
      feature.featureId,
      feature.title,
      feature.module,
      feature.routes.join(" | "),
      feature.testFiles.join(" | "),
      feature.coverageStatus,
      feature.latestResult,
    ]),
  ]),
  writeCsv("role-coverage.csv", [
    [
      "registered_role",
      "context",
      "school_code",
      "login_bootstrap",
      "dashboard",
      "logout",
      "evidence",
    ],
    ...roleEvidence,
  ]),
  writeJson("test-results.json", {
    vitest: vitest.map((result, index) => ({
      report: reportNames[index],
      passed: result?.numPassedTests,
      failed: result?.numFailedTests,
      skipped: result?.numPendingTests,
      suites: result?.numTotalTestSuites,
    })),
    api: api.map(({ report, result }) => ({
      report,
      schoolCode: result?.schoolCode,
      status: result?.status,
      checks: result?.results.map(({ name, status }) => ({ name, status })),
    })),
    pwa: pwa?.apps.map(({ code, layout, ownerLogin, cache }) => ({
      code,
      viewportWidths: layout.length,
      ownerLogin,
      cacheChecked: Boolean(cache),
    })),
    pwaFailures: pwa?.failures,
  }),
  writeJson("build-artifact-manifest.json", {
    android,
    qr,
    pwa: pwa?.apps.map(({ code, androidPackage, manifest, iconHashes }) => ({
      code,
      androidPackage,
      manifest,
      iconHashes,
    })),
  }),
  writeJson("deployment-readiness.json", {
    production: "NOT_READY",
    environment: "ISOLATED_QA",
    blockers,
  }),
  writeCsv("outstanding-blockers.csv", [
    ["id", "release_gate", "state"],
    ...blockers.map(({ id, gate, state }) => [id, gate, state]),
  ]),
  writeCsv("defect-tracking.csv", [["id", "priority", "area", "observed_and_correction", "evidence_state"], ...defects]),
]);
