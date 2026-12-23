import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readFile, readdir, stat, writeFile, copyFile } from "node:fs/promises";
import { relative, resolve } from "node:path";
import { chromium } from "@playwright/test";
import {
  discoverRoleRegistry,
  normalizeVitestStatus,
  readQaConfigFiles,
  ensureQaStorageRoot,
  validateQaEnvironment,
  verifyPostgresIsolation,
  workspaceRoot,
} from "./core.mjs";

const args = process.argv.slice(2);
const action = args[0] ?? "help";
const runId =
  process.env.QA_RUN_ID?.trim() ||
  "qa-" +
    new Date()
      .toISOString()
      .replace(/[-:TZ.]/g, "")
      .slice(0, 14) +
    "-" +
    randomUUID().slice(0, 8);
const runRoot = resolve(workspaceRoot, "artifacts", "qa", "runs", runId);
const runEnvironment = {
  ...process.env,
  ...(await readQaConfigFiles(workspaceRoot)),
  QA_RUN_ID: runId,
};
if (runEnvironment.QA_REDIS_PREFIX) {
  runEnvironment.QA_REDIS_PREFIX = runEnvironment.QA_REDIS_PREFIX + "-" + runId;
}
if (!runEnvironment.QA_BROWSER_CHANNEL && process.platform === "win32") {
  const chromeCandidates = [
    resolve(
      process.env.ProgramFiles ?? "C:\\Program Files",
      "Google",
      "Chrome",
      "Application",
      "chrome.exe",
    ),
    resolve(
      process.env["ProgramFiles(x86)"] ?? "C:\\Program Files (x86)",
      "Google",
      "Chrome",
      "Application",
      "chrome.exe",
    ),
    resolve(process.env.LOCALAPPDATA ?? "", "Google", "Chrome", "Application", "chrome.exe"),
  ];
  if (chromeCandidates.some((candidate) => existsSync(candidate)))
    runEnvironment.QA_BROWSER_CHANNEL = "chrome";
}
const resultRows = [];
const suiteRows = [];
const startedAt = new Date().toISOString();

const defaultDatabaseKeys = [
  "DATABASE_URL",
  "DIRECT_URL",
  "DATABASE_MIGRATION_URL",
  "DATABASE_SHADOW_URL",
  "PLATFORM_ADMIN_DATABASE_URL",
  "AUTH_RESOLVER_DATABASE_URL",
  "TENANT_TEST_DATABASE_URL",
  "PLATFORM_TEST_DATABASE_URL",
  "DISTRIBUTION_TEST_FIXTURE_DATABASE_URL",
  "DISTRIBUTION_TEST_RUNTIME_DATABASE_URL",
  "REDIS_URL",
];
const qaDatabaseKeys = [
  "QA_DATABASE_URL",
  "QA_MIGRATION_DATABASE_URL",
  "QA_PLATFORM_DATABASE_URL",
  "QA_AUTH_DATABASE_URL",
  "QA_REDIS_URL",
  "REDIS_URL",
];
const qaIntegrationAliasKeys = [
  "TENANT_TEST_DATABASE_URL",
  "PLATFORM_TEST_DATABASE_URL",
  "DISTRIBUTION_TEST_FIXTURE_DATABASE_URL",
  "DISTRIBUTION_TEST_RUNTIME_DATABASE_URL",
  "RUN_DB_TESTS",
];
const deliveryCredentialPattern =
  /^(?:RESEND_.+|SENDGRID_.+|SMTP_.+|MAILGUN_.+|TWILIO_.+|WHATSAPP_.+|SMS_.+|PUSH_.+|EMAIL_.+(?:KEY|TOKEN|SECRET|PASSWORD)|RAZORPAY_.+|STRIPE_.+|CASHFREE_.+|PAYMENT_.+SECRET|ACME_DNS_.+)$/i;

function output(message) {
  console.log(message);
}

function withoutDataServices(env) {
  const isolated = { ...env };
  for (const key of [...defaultDatabaseKeys, ...qaDatabaseKeys, ...qaIntegrationAliasKeys]) {
    delete isolated[key];
  }
  for (const key of Object.keys(isolated)) {
    if (deliveryCredentialPattern.test(key)) delete isolated[key];
  }
  return isolated;
}

function getOption(name) {
  const equalForm = args.find((arg) => arg.startsWith(name + "="));
  if (equalForm) return equalForm.slice(name.length + 1);
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : undefined;
}

function featureIdsForAssertion(file, title, stableTag, fileToFeatures) {
  return [
    ...new Set(
      (fileToFeatures.get(file) ?? [])
        .filter(
          (feature) =>
            !feature.testIds?.length ||
            feature.testIds.some((testId) => testId === stableTag || title.includes(testId)),
        )
        .map((feature) => feature.featureId),
    ),
  ];
}

function redactOutput(value, env) {
  let safe = value
    .replace(/(postgres(?:ql)?:\/\/[^:/@\s]+:)[^/@\s]+@/gi, "$1[REDACTED]@")
    .replace(/(redis(?:s)?:\/\/[^:/@\s]*:)[^/@\s]+@/gi, "$1[REDACTED]@");
  for (const [key, secret] of Object.entries(env)) {
    if (
      /PASSWORD|SECRET|TOKEN|API_KEY|DATABASE_URL|REDIS_URL/i.test(key) &&
      secret &&
      secret.length > 4
    ) {
      safe = safe.split(secret).join("[REDACTED]");
    }
  }
  return safe;
}

async function runNodeScript(script, scriptArgs = [], options = {}) {
  const child = spawn(process.execPath, [script, ...scriptArgs], {
    cwd: options.cwd ?? workspaceRoot,
    env: options.env ?? runEnvironment,
    stdio: ["ignore", "pipe", "pipe"],
  });
  const stdout = [];
  const stderr = [];
  child.stdout.on("data", (chunk) => stdout.push(chunk));
  child.stderr.on("data", (chunk) => stderr.push(chunk));
  const exitCode = await new Promise((resolveExit, reject) => {
    child.once("error", reject);
    child.once("close", (code) => resolveExit(code ?? 1));
  });
  const outText = Buffer.concat(stdout).toString("utf8");
  const errText = Buffer.concat(stderr).toString("utf8");
  if (outText.trim()) process.stdout.write(redactOutput(outText, options.env ?? runEnvironment));
  if (errText.trim()) process.stderr.write(redactOutput(errText, options.env ?? runEnvironment));
  return exitCode;
}

async function runExecutable(executable, commandArgs, options = {}) {
  const child = spawn(executable, commandArgs, {
    cwd: options.cwd ?? workspaceRoot,
    env: options.env ?? runEnvironment,
    stdio: ["ignore", "pipe", "pipe"],
    windowsHide: true,
  });
  const stdout = [];
  const stderr = [];
  child.stdout?.on("data", (chunk) => stdout.push(chunk));
  child.stderr?.on("data", (chunk) => stderr.push(chunk));
  const exitCode = await new Promise((resolveExit) => {
    child.once("error", (error) => {
      stderr.push(
        Buffer.from(
          error.code === "ENOENT"
            ? "Required command was not found.\n"
            : "Command could not start.\n",
        ),
      );
      resolveExit(127);
    });
    child.once("close", (code) => resolveExit(code ?? 1));
  });
  const outText = Buffer.concat(stdout).toString("utf8");
  const errText = Buffer.concat(stderr).toString("utf8");
  if (outText.trim()) process.stdout.write(redactOutput(outText, options.env ?? runEnvironment));
  if (errText.trim()) process.stderr.write(redactOutput(errText, options.env ?? runEnvironment));
  return exitCode;
}

async function runQaMigrations() {
  const prismaCli = resolve(
    workspaceRoot,
    "packages",
    "database",
    "node_modules",
    "prisma",
    "build",
    "index.js",
  );
  const migrationEnvironment = {
    ...runEnvironment,
    DATABASE_URL: runEnvironment.QA_DATABASE_URL,
    DIRECT_URL: runEnvironment.QA_DATABASE_URL,
    DATABASE_MIGRATION_URL: runEnvironment.QA_MIGRATION_DATABASE_URL,
    DATABASE_SHADOW_URL: "",
    PLATFORM_ADMIN_DATABASE_URL: runEnvironment.QA_PLATFORM_DATABASE_URL,
  };
  output("Applying repository migrations to the verified arclivo_qa database...");
  return runNodeScript(prismaCli, ["migrate", "deploy", "--config", "prisma.config.ts"], {
    cwd: resolve(workspaceRoot, "packages", "database"),
    env: migrationEnvironment,
  });
}

function vitestExecutable() {
  return resolve(workspaceRoot, "node_modules", "vitest", "vitest.mjs");
}

async function runVitest(name, config, fileFilters = [], options = {}) {
  const suiteStart = new Date();
  const rawOutput = resolve(runRoot, "raw", name + ".json");
  await mkdir(resolve(runRoot, "raw"), { recursive: true });
  const rawChildEnv = { ...runEnvironment, ...(options.env ?? {}) };
  const childEnv = name === "database" ? rawChildEnv : withoutDataServices(rawChildEnv);
  const argsForVitest = [
    vitestExecutable(),
    "run",
    "--config",
    config,
    "--reporter=default",
    "--reporter=json",
    "--outputFile=" + rawOutput,
    ...fileFilters,
  ];
  output("Running " + name + " suite...");
  const exitCode = await runNodeScript(argsForVitest[0], argsForVitest.slice(1), {
    cwd: options.cwd,
    env: childEnv,
  });
  const suiteEnd = new Date();

  let raw = null;
  try {
    raw = JSON.parse(await readFile(rawOutput, "utf8"));
  } catch {
    raw = null;
  }

  const assertions = [];
  for (const fileResult of raw?.testResults ?? []) {
    for (const assertion of fileResult.assertionResults ?? []) {
      assertions.push({ fileResult, assertion });
    }
  }
  if (!assertions.length) {
    const reason =
      exitCode === 0
        ? "The runner selected no tests or did not write a JSON result."
        : "The runner exited before writing a test result.";
    resultRows.push(makeBlockedResult(name, reason));
    suiteRows.push({
      name,
      status: "BLOCKED",
      exitCode,
      tests: 0,
      durationMs: suiteEnd - suiteStart,
      reason,
    });
    return exitCode === 0 ? 2 : exitCode;
  }

  const featureRegistry = await loadFeatureRegistry();
  const fileToFeatures = new Map();
  for (const feature of featureRegistry.features ?? []) {
    for (const file of feature.testFiles ?? []) {
      const existing = fileToFeatures.get(file) ?? [];
      existing.push(feature);
      fileToFeatures.set(file, existing);
    }
  }

  for (const { fileResult, assertion } of assertions) {
    const assertionTitle = assertion.fullName || assertion.title || "(unnamed test)";
    const stableTag = assertionTitle.match(/\[([A-Z][A-Z0-9]+(?:-[A-Z0-9]+)+)\]/)?.[1];
    const absoluteFile = String(fileResult.name ?? "").replace(/\\/g, "/");
    const file = absoluteFile.startsWith(workspaceRoot.replace(/\\/g, "/"))
      ? relative(workspaceRoot, absoluteFile).replace(/\\/g, "/")
      : absoluteFile.replace(/^\//, "");
    const idSuffix = assertionTitle
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 72);
    const status = normalizeVitestStatus(assertion.status);
    const failure = (assertion.failureMessages ?? []).join("\n").trim();
    resultRows.push({
      schemaVersion: 1,
      runId,
      testId: stableTag ?? "VITEST-" + idSuffix,
      featureIds: featureIdsForAssertion(file, assertionTitle, stableTag, fileToFeatures),
      module: file.split("/").slice(0, 3).join("/"),
      testType: classifyResultType(file, name),
      status,
      startedAt: new Date(fileResult.startTime ?? suiteStart).toISOString(),
      finishedAt: new Date(fileResult.endTime ?? suiteEnd).toISOString(),
      durationMs: typeof assertion.duration === "number" ? assertion.duration : undefined,
      attempts: 1,
      failureSummary: failure
        ? redactOutput(failure.split(/\r?\n/)[0].slice(0, 500), childEnv)
        : undefined,
      artifactReferences: [],
    });
  }

  suiteRows.push({
    name,
    status: exitCode === 0 ? "COMPLETED" : "FAILED",
    exitCode,
    tests: assertions.length,
    durationMs: suiteEnd - suiteStart,
  });
  return exitCode;
}

async function collectPlaywrightResults(reportPath, suiteName, exitCode) {
  let report;
  try {
    report = JSON.parse(await readFile(reportPath, "utf8"));
  } catch {
    resultRows.push(
      makeBlockedResult(suiteName, "Playwright did not write a structured JSON result."),
    );
    suiteRows.push({ name: suiteName, status: "BLOCKED", exitCode, tests: 0 });
    return false;
  }
  const specs = [];
  const visit = (suite) => {
    for (const spec of suite.specs ?? []) specs.push(spec);
    for (const child of suite.suites ?? []) visit(child);
  };
  for (const suite of report.suites ?? []) visit(suite);

  let mapped = 0;
  for (const spec of specs) {
    for (const test of spec.tests ?? []) {
      const attempts = test.results ?? [];
      const latest = attempts.at(-1);
      const title = spec.title ?? "Unnamed Playwright test";
      const stableTag = title.match(/\[([A-Z][A-Z0-9]+(?:-[A-Z0-9]+)+)\]/)?.[1];
      const titleSlug = title
        .toUpperCase()
        .replace(/[^A-Z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 72);
      const lastStatus = latest?.status ?? test.status;
      let status = "failed";
      if (test.status === "skipped" || lastStatus === "skipped") status = "skipped";
      else if (lastStatus === "passed") status = attempts.length > 1 ? "flaky" : "passed";
      else if (lastStatus === "interrupted") status = "blocked";
      const attachments = attempts
        .flatMap((attempt) => attempt.attachments ?? [])
        .map((attachment) => attachment.path)
        .filter(Boolean)
        .map((path) => path.replace(/\\/g, "/"));
      const annotations = test.annotations ?? [];
      const featureIds = [
        ...new Set(
          annotations
            .filter((annotation) => annotation.type === "qa:feature" && annotation.description)
            .map((annotation) => annotation.description),
        ),
      ];
      const roleAnnotation = annotations.find((annotation) => annotation.type === "qa:role");
      const errors = attempts.flatMap((attempt) => attempt.errors ?? []);
      const failure = errors.map((error) => error.message ?? "").find(Boolean);
      resultRows.push({
        schemaVersion: 1,
        runId,
        testId: stableTag ?? "PLAYWRIGHT-" + titleSlug,
        featureIds,
        module: String(spec.file ?? "tests/e2e/qa")
          .replace(/\\/g, "/")
          .split("/")
          .slice(-3, -1)
          .join("/"),
        ...(roleAnnotation?.description ? { role: roleAnnotation.description } : {}),
        testType: "E2E",
        status,
        startedAt: new Date(report.config?.metadata?.startTime ?? Date.now()).toISOString(),
        finishedAt: new Date().toISOString(),
        durationMs: latest?.duration,
        browser: test.projectName || report.config?.projects?.[0]?.name || "chromium",
        attempts: attempts.length,
        failureSummary: failure
          ? redactOutput(failure.split(/\r?\n/)[0].slice(0, 500), runEnvironment)
          : undefined,
        artifactReferences: attachments.map((path) =>
          path.startsWith(workspaceRoot) ? path.slice(workspaceRoot.length + 1) : path,
        ),
      });
      mapped += 1;
    }
  }
  if (mapped === 0) {
    resultRows.push(makeBlockedResult(suiteName, "Playwright selected no tests."));
    suiteRows.push({ name: suiteName, status: "BLOCKED", exitCode, tests: 0 });
    return false;
  }
  suiteRows.push({
    name: suiteName,
    status: exitCode === 0 ? "COMPLETED" : "FAILED",
    exitCode,
    tests: mapped,
  });
  return true;
}

function classifyResultType(file, suite) {
  if (suite === "api") return "API";
  if (file.includes("/security/") || /permission|rbac/i.test(file)) return "PERMISSION";
  if (/isolation/i.test(file)) return "TENANT_ISOLATION";
  if (/integration/i.test(file)) return "INTEGRATION";
  return "UNIT";
}

async function loadFeatureRegistry() {
  try {
    return JSON.parse(
      await readFile(resolve(workspaceRoot, "docs", "qa", "FEATURE_REGISTRY.json"), "utf8"),
    );
  } catch {
    return { features: [] };
  }
}

function makeBlockedResult(name, reason) {
  return {
    schemaVersion: 1,
    runId,
    testId: "QA-SUITE-" + name.toUpperCase().replace(/[^A-Z0-9]+/g, "-"),
    featureIds: [],
    module: "QA foundation",
    testType: name === "smoke" ? "SMOKE" : "INTEGRATION",
    status: "blocked",
    startedAt,
    finishedAt: new Date().toISOString(),
    attempts: 0,
    failureSummary: reason,
    artifactReferences: [],
  };
}

async function persistReport() {
  const finishedAt = new Date().toISOString();
  const counts = {
    total: resultRows.length,
    discovered: resultRows.filter((result) => result.status !== "blocked").length,
    executed: resultRows.filter((result) => ["passed", "failed", "flaky"].includes(result.status))
      .length,
    passed: resultRows.filter((result) => result.status === "passed").length,
    failed: resultRows.filter((result) => result.status === "failed").length,
    blocked: resultRows.filter((result) => result.status === "blocked").length,
    skipped: resultRows.filter((result) => result.status === "skipped").length,
    flaky: resultRows.filter((result) => result.status === "flaky").length,
    notExecuted: 0,
    blockedSuites: suiteRows.filter((suite) => suite.status === "BLOCKED").length,
  };
  const revision = await new Promise((resolveRevision) => {
    const child = spawn("git", ["rev-parse", "HEAD"], {
      cwd: workspaceRoot,
      stdio: ["ignore", "pipe", "ignore"],
    });
    const output = [];
    child.stdout.on("data", (chunk) => output.push(chunk));
    child.once("close", (code) =>
      resolveRevision(code === 0 ? Buffer.concat(output).toString("utf8").trim() : "UNKNOWN"),
    );
    child.once("error", () => resolveRevision("UNKNOWN"));
  });
  const report = {
    schemaVersion: 1,
    runId,
    sourceRevision: revision,
    startedAt,
    finishedAt,
    durationMs: Math.max(0, Date.parse(finishedAt) - Date.parse(startedAt)),
    environmentCategory:
      runEnvironment.QA_ENVIRONMENT === "isolated-test"
        ? "ISOLATED_QA"
        : "LOCAL_WITHOUT_QA_DATABASE",
    totals: counts,
    suites: suiteRows,
    results: resultRows,
    artifactsDirectory: "artifacts/qa/runs/" + runId,
  };
  await mkdir(runRoot, { recursive: true });
  await writeFile(resolve(runRoot, "results.json"), JSON.stringify(report, null, 2) + "\n", "utf8");
  const markdown = [
    "# QA run " + runId,
    "",
    "- Revision: " + revision,
    "- Environment: " + report.environmentCategory,
    "- Started: " + startedAt,
    "- Finished: " + finishedAt,
    "- Total: " + counts.total,
    "- Discovered tests with results: " + counts.discovered,
    "- Passed: " + counts.passed,
    "- Failed: " + counts.failed,
    "- Blocked: " + counts.blocked,
    "- Skipped: " + counts.skipped,
    "- Flaky: " + counts.flaky,
    "- Not executed: " + counts.notExecuted,
    "- Blocked suites: " + counts.blockedSuites,
    "",
    "## Suites",
    "",
    ...suiteRows.map(
      (suite) =>
        "- " + suite.name + ": " + suite.status + (suite.reason ? " — " + suite.reason : ""),
    ),
    "",
  ].join("\n");
  await writeFile(resolve(runRoot, "summary.md"), markdown, "utf8");
  await writeFile(
    resolve(runRoot, "summary.json"),
    JSON.stringify({ ...report, results: undefined }, null, 2) + "\n",
    "utf8",
  );
  const latest = resolve(workspaceRoot, "artifacts", "qa", "latest");
  await mkdir(latest, { recursive: true });
  await copyFile(resolve(runRoot, "results.json"), resolve(latest, "results.json"));
  await copyFile(resolve(runRoot, "summary.md"), resolve(latest, "summary.md"));
  await copyFile(resolve(runRoot, "summary.json"), resolve(latest, "summary.json"));
  output(
    "QA " +
      runId +
      ": " +
      counts.passed +
      " passed, " +
      counts.failed +
      " failed, " +
      counts.blocked +
      " blocked, " +
      counts.skipped +
      " skipped. Report: artifacts/qa/runs/" +
      runId,
  );
  return counts;
}

function assertConfig(options) {
  const result = validateQaEnvironment(runEnvironment, options);
  if (!result.safe) {
    for (const error of result.errors) output("BLOCKED: " + error);
    return false;
  }
  return true;
}

async function verifyDatabase() {
  const result = await verifyPostgresIsolation(runEnvironment);
  if (!result.safe) {
    for (const error of result.errors) output("BLOCKED: " + error);
    return false;
  }
  output(
    "Verified isolated PostgreSQL database " +
      result.databaseName +
      " using restricted runtime login " +
      result.loginName +
      ".",
  );
  return true;
}

function validateRunSelection(options) {
  if (!assertConfig(options)) {
    resultRows.push(
      makeBlockedResult(options.name ?? action, "QA environment safety checks failed."),
    );
    suiteRows.push({ name: options.name ?? action, status: "BLOCKED", tests: 0 });
    return false;
  }
  return true;
}

async function executeUnitSuite() {
  let code = await runVitest("unit", "vitest.config.ts");
  const mobile = await runVitest("mobile", "vitest.config.ts", [], {
    cwd: resolve(workspaceRoot, "apps", "mobile"),
  });
  if (mobile !== 0) code = mobile;
  return code;
}

async function executeDatabaseSuite() {
  if (!validateRunSelection({ name: "database", requireDatabase: true })) return 2;
  if (!(await verifyDatabase())) {
    resultRows.push(
      makeBlockedResult(
        "database",
        "PostgreSQL marker and restricted-runtime verification failed.",
      ),
    );
    suiteRows.push({ name: "database", status: "BLOCKED", tests: 0 });
    return 2;
  }
  const childEnv = {
    ...runEnvironment,
    DATABASE_URL: runEnvironment.QA_DATABASE_URL,
    DIRECT_URL: runEnvironment.QA_DATABASE_URL,
    DATABASE_MIGRATION_URL: runEnvironment.QA_MIGRATION_DATABASE_URL,
    PLATFORM_ADMIN_DATABASE_URL: runEnvironment.QA_PLATFORM_DATABASE_URL,
    TENANT_TEST_DATABASE_URL: runEnvironment.QA_DATABASE_URL,
    PLATFORM_TEST_DATABASE_URL: runEnvironment.QA_PLATFORM_DATABASE_URL,
    RUN_DB_TESTS: "1",
  };
  const workers = runEnvironment.QA_MAX_WORKERS ?? "1";
  if (!/^[1-4]$/.test(workers)) {
    const reason = "QA_MAX_WORKERS must be between 1 and 4 for database verification.";
    resultRows.push(makeBlockedResult("database", reason));
    suiteRows.push({ name: "database", status: "BLOCKED", tests: 0, reason });
    return 2;
  }
  return runVitest("database", "vitest.database.config.ts", ["--maxWorkers", workers], { env: childEnv });
}

async function executeSmokeSuite() {
  if (
    !validateRunSelection({
      name: "smoke",
      requireDatabase: true,
      requireApplication: true,
      requireStorage: true,
    })
  )
    return 2;
  if (!(await verifyDatabase())) {
    resultRows.push(
      makeBlockedResult("smoke", "The application database did not pass the QA marker check."),
    );
    suiteRows.push({ name: "smoke", status: "BLOCKED", tests: 0 });
    return 2;
  }
  const cliPath = resolve(workspaceRoot, "node_modules", "@playwright", "test", "cli.js");
  output("Running Playwright public homepage smoke test...");
  const exitCode = await runNodeScript(
    cliPath,
    ["test", "--config=playwright.config.ts", "tests/e2e/qa/application-smoke.spec.ts"],
    { env: { ...runEnvironment, QA_START_WEB_SERVER: "1" } },
  );
  await collectPlaywrightResults(resolve(runRoot, "playwright-results.json"), "smoke", exitCode);
  return exitCode;
}

async function executeBrowserCheck() {
  const cliPath = resolve(workspaceRoot, "node_modules", "@playwright", "test", "cli.js");
  output("Checking Chromium and the Playwright runner without application or database access...");
  const exitCode = await runNodeScript(
    cliPath,
    ["test", "--config=playwright.self-check.config.ts", "tests/e2e/qa/foundation.spec.ts"],
    { env: withoutDataServices(runEnvironment) },
  );
  await collectPlaywrightResults(
    resolve(runRoot, "self-check-results.json"),
    "browser-check",
    exitCode,
  );
  return exitCode;
}

async function executeApiSuite() {
  return runVitest("api", "vitest.config.ts", ["apps/web/src/server"]);
}

async function executeRoleSuite() {
  const requested = getOption("--role")?.trim().toUpperCase();
  const roles = await discoverRoleRegistry(workspaceRoot);
  if (requested && !/^[A-Z][A-Z0-9_]{1,63}$/.test(requested)) {
    output("BLOCKED: Role identifiers must use the repository's uppercase role-key format.");
    resultRows.push(makeBlockedResult("roles", "Invalid role identifier."));
    suiteRows.push({ name: "roles", status: "BLOCKED", tests: 0 });
    return 2;
  }
  const selected = requested ? roles.filter((role) => role.key === requested) : roles;
  if (!selected.length) {
    output("BLOCKED: The requested role is not in the source role registry.");
    resultRows.push(makeBlockedResult("roles", "No supported source role matched the request."));
    suiteRows.push({ name: "roles", status: "BLOCKED", tests: 0 });
    return 2;
  }
  output(
    "BLOCKED: " +
      selected.length +
      " source role(s) are recognized, but no isolated QA role accounts " +
      "or verified school fixtures are provisioned. No login was attempted.",
  );
  resultRows.push(
    makeBlockedResult(
      "roles",
      "QA role accounts and linked fictional school fixtures are not provisioned.",
    ),
  );
  suiteRows.push({ name: "roles", status: "BLOCKED", tests: 0, roleCount: selected.length });
  return 2;
}

async function executeModuleSuite() {
  const requested = getOption("--module")?.trim().toLowerCase();
  if (!requested || !/^[a-z0-9][a-z0-9-]{0,63}$/.test(requested)) {
    output("BLOCKED: Supply a module slug, for example --module website-builder.");
    resultRows.push(makeBlockedResult("module", "A valid --module slug is required."));
    suiteRows.push({ name: "module", status: "BLOCKED", tests: 0 });
    return 2;
  }
  const registry = await loadFeatureRegistry();
  const normalizedPath = "/" + requested.replace(/-/g, "/");
  const features = (registry.features ?? []).filter((feature) => {
    const values = [feature.module, feature.featureId, ...(feature.routes ?? [])]
      .join(" ")
      .toLowerCase();
    return values.includes(requested) || values.includes(normalizedPath);
  });
  const files = [...new Set(features.flatMap((feature) => feature.testFiles ?? []))];
  const vitestFiles = [];
  for (const file of files) {
    try {
      const source = await readFile(resolve(workspaceRoot, file), "utf8");
      if (source.includes('from "vitest"') || source.includes("from 'vitest'"))
        vitestFiles.push(file);
    } catch {
      // The generated registry reports missing mappings; do not turn one into an executable selection.
    }
  }
  if (!vitestFiles.length) {
    output("BLOCKED: No mapped Vitest files were found for module " + requested + ".");
    resultRows.push(
      makeBlockedResult("module-" + requested, "No executable tests are mapped to this module."),
    );
    suiteRows.push({ name: "module-" + requested, status: "BLOCKED", tests: 0 });
    return 2;
  }
  return runVitest("module-" + requested, "vitest.config.ts", vitestFiles);
}

async function executeMappedModulesSuite() {
  const registry = await loadFeatureRegistry();
  const features = (registry.features ?? []).filter((feature) => feature.testFiles?.length > 0);
  const files = [...new Set(features.flatMap((feature) => feature.testFiles ?? []))];
  const vitestFiles = [];
  for (const file of files) {
    try {
      const source = await readFile(resolve(workspaceRoot, file), "utf8");
      if (source.includes('from "vitest"') || source.includes("from 'vitest'")) {
        vitestFiles.push(file);
      }
    } catch {
      output("BLOCKED: A mapped test file is missing: " + file);
      resultRows.push(
        makeBlockedResult("modules", "A curated module test mapping points to a missing file."),
      );
      suiteRows.push({ name: "modules", status: "BLOCKED", tests: 0, missingFile: file });
      return 2;
    }
  }
  if (!vitestFiles.length) {
    output("BLOCKED: No executable Vitest files are mapped to the discovered modules.");
    resultRows.push(makeBlockedResult("modules", "No curated executable module tests exist."));
    suiteRows.push({ name: "modules", status: "BLOCKED", tests: 0 });
    return 2;
  }
  output(
    "Running " +
      vitestFiles.length +
      " mapped Vitest files across " +
      features.length +
      " curated features/modules.",
  );
  return runVitest("modules", "vitest.config.ts", vitestFiles);
}

async function executeRegressionSuite() {
  const mapPath = resolve(workspaceRoot, "scripts", "qa", "regression-map.json");
  const map = JSON.parse(await readFile(mapPath, "utf8"));
  if (!map.length) {
    output("BLOCKED: No verified defect-to-test regression mappings are registered.");
    resultRows.push(makeBlockedResult("regression", "Regression registry is empty."));
    suiteRows.push({ name: "regression", status: "BLOCKED", tests: 0 });
    return 2;
  }
  const files = [...new Set(map.flatMap((entry) => entry.testFiles ?? []))];
  return runVitest("regression", "vitest.config.ts", files);
}

async function executeReportRebuild() {
  const sourceRunId = getOption("--run")?.trim();
  if (!sourceRunId || !/^qa-[a-z0-9-]{8,80}$/i.test(sourceRunId)) {
    output("BLOCKED: Supply an existing QA run ID with --run.");
    return 2;
  }
  const sourceRoot = resolve(workspaceRoot, "artifacts", "qa", "runs", sourceRunId);
  let sourceReport;
  try {
    sourceReport = JSON.parse(await readFile(resolve(sourceRoot, "results.json"), "utf8"));
  } catch {
    output("BLOCKED: No structured report exists for source run " + sourceRunId + ".");
    return 2;
  }

  const registry = await loadFeatureRegistry();
  const fileToFeatures = new Map();
  for (const feature of registry.features ?? []) {
    for (const file of feature.testFiles ?? []) {
      const existing = fileToFeatures.get(file) ?? [];
      existing.push(feature);
      fileToFeatures.set(file, existing);
    }
  }
  const rebuiltResults = [];
  let rawFiles = [];
  try {
    rawFiles = (await readdir(resolve(sourceRoot, "raw"))).filter((file) => file.endsWith(".json"));
  } catch {
    output("BLOCKED: Source run has no raw framework result files to aggregate.");
    return 2;
  }
  for (const rawFile of rawFiles) {
    const suite = rawFile.replace(/\.json$/, "");
    const raw = JSON.parse(await readFile(resolve(sourceRoot, "raw", rawFile), "utf8"));
    for (const fileResult of raw.testResults ?? []) {
      for (const assertion of fileResult.assertionResults ?? []) {
        const title = assertion.fullName || assertion.title || "(unnamed test)";
        const stableTag = title.match(/\[([A-Z][A-Z0-9]+(?:-[A-Z0-9]+)+)\]/)?.[1];
        const absoluteFile = String(fileResult.name ?? "").replace(/\\/g, "/");
        const file = absoluteFile.startsWith(workspaceRoot.replace(/\\/g, "/"))
          ? relative(workspaceRoot, absoluteFile).replace(/\\/g, "/")
          : absoluteFile.replace(/^\//, "");
        const slug = title
          .toUpperCase()
          .replace(/[^A-Z0-9]+/g, "-")
          .replace(/^-|-$/g, "")
          .slice(0, 72);
        const failure = (assertion.failureMessages ?? []).join("\n").trim();
        rebuiltResults.push({
          schemaVersion: 1,
          runId,
          testId: stableTag ?? "VITEST-" + slug,
          featureIds: featureIdsForAssertion(file, title, stableTag, fileToFeatures),
          module: file.split("/").slice(0, 3).join("/"),
          testType: classifyResultType(file, suite),
          status: normalizeVitestStatus(assertion.status),
          startedAt: new Date(fileResult.startTime ?? sourceReport.startedAt).toISOString(),
          finishedAt: new Date(fileResult.endTime ?? sourceReport.finishedAt).toISOString(),
          durationMs: typeof assertion.duration === "number" ? assertion.duration : undefined,
          attempts: 1,
          failureSummary: failure
            ? redactOutput(failure.split(/\r?\n/)[0].slice(0, 500), runEnvironment)
            : undefined,
          artifactReferences: [],
        });
      }
    }
  }
  for (const blocked of (sourceReport.results ?? []).filter(
    (result) => result.status === "blocked",
  )) {
    rebuiltResults.push({ ...blocked, runId });
  }

  const counts = {
    total: rebuiltResults.length,
    discovered: rebuiltResults.filter((result) => result.status !== "blocked").length,
    executed: rebuiltResults.filter((result) =>
      ["passed", "failed", "flaky"].includes(result.status),
    ).length,
    passed: rebuiltResults.filter((result) => result.status === "passed").length,
    failed: rebuiltResults.filter((result) => result.status === "failed").length,
    blocked: rebuiltResults.filter((result) => result.status === "blocked").length,
    skipped: rebuiltResults.filter((result) => result.status === "skipped").length,
    flaky: rebuiltResults.filter((result) => result.status === "flaky").length,
    notExecuted: 0,
    blockedSuites: (sourceReport.suites ?? []).filter((suite) => suite.status === "BLOCKED").length,
  };
  const report = {
    schemaVersion: 1,
    runId,
    reaggregatedFrom: sourceRunId,
    sourceRevision: sourceReport.sourceRevision ?? "UNKNOWN",
    startedAt: sourceReport.startedAt,
    finishedAt: sourceReport.finishedAt,
    durationMs: sourceReport.durationMs,
    environmentCategory: sourceReport.environmentCategory,
    totals: counts,
    suites: sourceReport.suites ?? [],
    results: rebuiltResults,
    artifactsDirectory: "artifacts/qa/runs/" + runId,
    sourceArtifactsDirectory: "artifacts/qa/runs/" + sourceRunId,
  };
  await mkdir(runRoot, { recursive: true });
  await writeFile(resolve(runRoot, "results.json"), JSON.stringify(report, null, 2) + "\n", "utf8");
  await writeFile(
    resolve(runRoot, "summary.json"),
    JSON.stringify({ ...report, results: undefined }, null, 2) + "\n",
    "utf8",
  );
  const markdown = [
    "# QA reaggregation " + runId,
    "",
    "- Reaggregated from: " + sourceRunId,
    "- Original raw results: artifacts/qa/runs/" + sourceRunId + "/raw/",
    "- Source revision: " + report.sourceRevision,
    "- Environment: " + report.environmentCategory,
    "- Started: " + report.startedAt,
    "- Finished: " + report.finishedAt,
    "- Total result records: " + counts.total,
    "- Discovered tests: " + counts.discovered,
    "- Passed: " + counts.passed,
    "- Failed: " + counts.failed,
    "- Blocked: " + counts.blocked,
    "- Skipped: " + counts.skipped,
    "- Flaky: " + counts.flaky,
    "- Not executed: " + counts.notExecuted,
    "",
    "The original run report remains unchanged. This command re-read saved runner JSON; it did not rerun tests.",
    "",
  ].join("\n");
  await writeFile(resolve(runRoot, "summary.md"), markdown, "utf8");
  const latest = resolve(workspaceRoot, "artifacts", "qa", "latest");
  await mkdir(latest, { recursive: true });
  await copyFile(resolve(runRoot, "results.json"), resolve(latest, "results.json"));
  await copyFile(resolve(runRoot, "summary.json"), resolve(latest, "summary.json"));
  await copyFile(resolve(runRoot, "summary.md"), resolve(latest, "summary.md"));
  output(
    "Reaggregated " +
      sourceRunId +
      ": " +
      counts.passed +
      " passed, " +
      counts.failed +
      " failed, " +
      counts.blocked +
      " blocked, " +
      counts.skipped +
      " skipped. New report: " +
      "artifacts/qa/runs/" +
      runId,
  );
  return counts.failed > 0 ? 1 : counts.blocked > 0 ? 2 : 0;
}

async function checkRedis() {
  const url = new URL(runEnvironment.QA_REDIS_URL);
  const net = await import("node:net");
  const socket = net.createConnection({ host: url.hostname, port: Number(url.port) });
  socket.setTimeout(5000);
  const password = decodeURIComponent(url.password);
  const commands = [];
  if (password)
    commands.push(
      "*2\r\n$4\r\nAUTH\r\n$" + Buffer.byteLength(password) + "\r\n" + password + "\r\n",
    );
  commands.push("*2\r\n$6\r\nSELECT\r\n$2\r\n15\r\n");
  commands.push("*1\r\n$4\r\nPING\r\n");
  return new Promise((resolveResult) => {
    let response = "";
    let sent = false;
    const finish = (safe) => {
      socket.destroy();
      resolveResult(safe);
    };
    socket.on("connect", () => {
      if (!sent) {
        sent = true;
        socket.write(commands.join(""));
      }
    });
    socket.on("data", (chunk) => {
      response += chunk.toString("utf8");
      if (response.includes("-NOAUTH") || response.includes("-ERR")) return finish(false);
      if (response.includes("+PONG")) finish(true);
    });
    socket.on("timeout", () => finish(false));
    socket.on("error", () => finish(false));
  });
}

async function executeSetup() {
  if (
    !assertConfig({
      requireDatabase: true,
      requireRedis: true,
      requireApplication: true,
      requireStorage: true,
    })
  ) {
    resultRows.push(makeBlockedResult("setup", "QA setup prerequisites failed validation."));
    suiteRows.push({ name: "setup", status: "BLOCKED", tests: 0 });
    return 2;
  }
  const composeArgs = [
    "compose",
    "--project-name",
    "arclivo-qa",
    "--env-file",
    ".env.test.local",
    "-f",
    "docker-compose.qa.yml",
    "up",
    "-d",
    "--wait",
  ];
  output("Starting only the isolated arclivo-qa PostgreSQL and Redis services...");
  const composeCode = await runExecutable("docker", composeArgs);
  if (composeCode !== 0) {
    output("BLOCKED: Docker Compose could not start the dedicated QA services.");
    resultRows.push(
      makeBlockedResult("setup", "Docker Compose is unavailable or the QA service start failed."),
    );
    suiteRows.push({ name: "setup", status: "BLOCKED", exitCode: composeCode, tests: 0 });
    return 2;
  }
  if (!(await verifyDatabase())) {
    resultRows.push(makeBlockedResult("setup", "PostgreSQL safety marker verification failed."));
    suiteRows.push({ name: "setup", status: "BLOCKED", tests: 0 });
    return 2;
  }
  const migrationCode = await runQaMigrations();
  if (migrationCode !== 0) {
    output("BLOCKED: The isolated QA database did not accept the repository migration chain.");
    resultRows.push(
      makeBlockedResult("setup", "Database migration failed; review the migration command output."),
    );
    suiteRows.push({ name: "setup", status: "BLOCKED", exitCode: migrationCode, tests: 0 });
    return 2;
  }
  if (!(await checkRedis())) {
    output("BLOCKED: Isolated Redis did not authenticate, select database 15, and answer PING.");
    resultRows.push(makeBlockedResult("setup", "Isolated Redis readiness check failed."));
    suiteRows.push({ name: "setup", status: "BLOCKED", tests: 0 });
    return 2;
  }
  const browser = await chromium.launch({
    ...(runEnvironment.QA_BROWSER_CHANNEL === "chrome" ? { channel: "chrome" } : {}),
    headless: true,
  });
  await browser.close();
  const storage = await ensureQaStorageRoot(runEnvironment, workspaceRoot);
  if (!storage.safe) {
    for (const error of storage.errors ?? []) output("BLOCKED: " + error);
    resultRows.push(
      makeBlockedResult("setup", "The QA storage path failed canonical path verification."),
    );
    suiteRows.push({ name: "setup", status: "BLOCKED", tests: 0 });
    return 2;
  }
  output(
    "Verified isolated PostgreSQL migrations, Redis database 15, storage path, and browser launch.",
  );
  output(
    "BLOCKED: Fictional school fixtures, role accounts, and application readiness are not configured.",
  );
  resultRows.push(
    makeBlockedResult(
      "setup",
      "QA fixture creation and role login prerequisites are not yet provisioned.",
    ),
  );
  suiteRows.push({ name: "setup", status: "BLOCKED", tests: 0 });
  return 2;
}

async function executeReset() {
  if (!validateRunSelection({ name: "reset", requireDatabase: true })) return 2;
  if (runEnvironment.QA_RESET_CONFIRMATION !== "RESET_ARCLIVO_QA_DATABASE_ONLY") {
    output(
      "BLOCKED: Set QA_RESET_CONFIRMATION=RESET_ARCLIVO_QA_DATABASE_ONLY to reset the isolated QA database.",
    );
    resultRows.push(
      makeBlockedResult("reset", "Explicit QA database reset confirmation was not provided."),
    );
    suiteRows.push({ name: "reset", status: "BLOCKED", tests: 0 });
    return 2;
  }
  if (!(await verifyDatabase())) {
    resultRows.push(
      makeBlockedResult(
        "reset",
        "The dedicated QA database marker check failed; no reset was performed.",
      ),
    );
    suiteRows.push({ name: "reset", status: "BLOCKED", tests: 0 });
    return 2;
  }
  const requireFromDatabasePackage = (await import("node:module")).createRequire(
    resolve(workspaceRoot, "packages", "database", "package.json"),
  );
  const { Client } = requireFromDatabasePackage("pg");
  const client = new Client({
    connectionString: runEnvironment.QA_MIGRATION_DATABASE_URL,
    connectionTimeoutMillis: 5000,
  });
  try {
    await client.connect();
    const identity = await client.query(
      "SELECT current_database() AS database_name, current_user AS login_name, " +
        "(SELECT marker FROM qa_control.environment_marker WHERE marker_name = 'environment') AS marker",
    );
    if (
      identity.rows[0]?.database_name !== runEnvironment.QA_DATABASE_NAME ||
      identity.rows[0]?.login_name !== "arclivo_migration" ||
      identity.rows[0]?.marker !== "ARCLIVO_QA_ISOLATED_V1"
    ) {
      output(
        "BLOCKED: Migration login identity did not match the protected QA marker; no reset was performed.",
      );
      resultRows.push(makeBlockedResult("reset", "Reset identity check failed."));
      suiteRows.push({ name: "reset", status: "BLOCKED", tests: 0 });
      return 2;
    }
    await client.query(
      "DROP SCHEMA public CASCADE; " +
        "CREATE SCHEMA public AUTHORIZATION arclivo_migrator; " +
        "REVOKE CREATE ON SCHEMA public FROM PUBLIC; " +
        "GRANT USAGE, CREATE ON SCHEMA public TO arclivo_migrator; " +
        "GRANT USAGE ON SCHEMA public TO arclivo_app, arclivo_platform_admin, arclivo_auth",
    );
  } catch (error) {
    const code = typeof error?.code === "string" ? " (" + error.code + ")" : "";
    output("QA database reset failed" + code + ".");
    resultRows.push(
      makeBlockedResult(
        "reset",
        "The isolated QA schema reset failed; its marker schema was preserved.",
      ),
    );
    suiteRows.push({ name: "reset", status: "FAILED", tests: 0 });
    return 1;
  } finally {
    await client.end().catch(() => undefined);
  }
  const migrationCode = await runQaMigrations();
  suiteRows.push({
    name: "reset",
    status: migrationCode === 0 ? "COMPLETED" : "FAILED",
    exitCode: migrationCode,
    tests: 0,
  });
  if (migrationCode !== 0) {
    resultRows.push(
      makeBlockedResult("reset", "Schema was reset safely, but migrations did not complete."),
    );
    return 1;
  }
  output("Reset completed against the verified, restricted-login QA database only.");
  return 0;
}

async function dispatch() {
  await mkdir(runRoot, { recursive: true });
  if (action === "discover") {
    return runNodeScript(resolve(workspaceRoot, "scripts", "qa", "discover.mjs"), [], {
      env: runEnvironment,
    });
  }
  if (action === "browser-check") return executeBrowserCheck();
  if (action === "unit") return executeUnitSuite();
  if (action === "api") return executeApiSuite();
  if (action === "security") return runVitest("security", "vitest.security.config.ts");
  if (action === "database") return executeDatabaseSuite();
  if (action === "smoke") return executeSmokeSuite();
  if (action === "setup") return executeSetup();
  if (action === "reset") return executeReset();
  if (action === "seed") {
    if (!validateRunSelection({ name: "seed", requireDatabase: true, requireStorage: true }))
      return 2;
    if (!(await verifyDatabase())) return 2;
    const exitCode = await runNodeScript(resolve(workspaceRoot, "scripts/qa/seed-mobile.mjs"));
    suiteRows.push({ name: "seed", status: exitCode === 0 ? "COMPLETED" : "FAILED", exitCode, tests: 0 });
    return exitCode;
  }
  if (action === "roles") return executeRoleSuite();
  if (action === "module") return executeModuleSuite();
  if (action === "modules") return executeMappedModulesSuite();
  if (action === "regression") return executeRegressionSuite();
  if (action === "all") {
    let exitCode = 0;
    const suites = [
      executeUnitSuite,
      executeApiSuite,
      () => runVitest("security", "vitest.security.config.ts"),
      executeDatabaseSuite,
      executeSmokeSuite,
      executeRoleSuite,
      executeRegressionSuite,
    ];
    for (const runSuite of suites) {
      const result = await runSuite();
      if (result !== 0 && exitCode === 0) exitCode = result;
    }
    return exitCode;
  }
  if (action === "report") {
    const latest = resolve(workspaceRoot, "artifacts", "qa", "latest", "summary.md");
    try {
      process.stdout.write(await readFile(latest, "utf8"));
      return 0;
    } catch {
      output("No QA report exists yet. Run pnpm qa:unit or pnpm qa:all first.");
      return 2;
    }
  }
  if (action === "report-rebuild") return executeReportRebuild();
  if (action === "report-open") {
    const cliPath = resolve(workspaceRoot, "node_modules", "@playwright", "test", "cli.js");
    let reportPath = null;
    let reportRun = null;
    const runsRoot = resolve(workspaceRoot, "artifacts", "qa", "runs");
    let runs = [];
    try {
      const entries = (await readdir(runsRoot, { withFileTypes: true }))
        .filter((entry) => entry.isDirectory() && /^qa-[a-z0-9-]+$/i.test(entry.name))
        .map((entry) => entry.name);
      runs = await Promise.all(
        entries.map(async (name) => ({
          name,
          modifiedAt: (await stat(resolve(runsRoot, name))).mtimeMs,
        })),
      );
      runs.sort((left, right) => right.modifiedAt - left.modifiedAt);
    } catch {
      runs = [];
    }
    for (const { name: run } of runs) {
      for (const folder of ["playwright-report", "self-check-report"]) {
        const candidate = resolve(runsRoot, run, folder);
        try {
          await readFile(resolve(candidate, "index.html"));
          reportPath = candidate;
          reportRun = run;
          break;
        } catch {
          // Continue to the next preserved browser report.
        }
      }
      if (reportPath) break;
    }
    if (!reportPath) {
      output(
        "No Playwright HTML report exists for the latest run. Run pnpm qa:smoke or pnpm qa:browser-check.",
      );
      return 2;
    }
    output("Opening Playwright report from run " + reportRun + ".");
    return runNodeScript(cliPath, ["show-report", reportPath]);
  }
  output(
    "Supported commands: setup, seed, discover, smoke, unit, api, database, security, roles, module, modules, regression, all, report, report-open, browser-check.",
  );
  return 2;
}

let exitCode = 1;
try {
  exitCode = await dispatch();
} catch (error) {
  output(
    "QA command failed: " +
      (error instanceof Error ? error.message.split(/\r?\n/)[0] : "unknown error"),
  );
  exitCode = 1;
}

if (
  action !== "discover" &&
  action !== "report" &&
  action !== "report-open" &&
  action !== "report-rebuild"
) {
  const counts = await persistReport();
  if (counts.failed > 0) exitCode = exitCode === 2 ? 2 : 1;
  else if (counts.blocked > 0 && exitCode === 0) exitCode = 2;
}
process.exitCode = exitCode;
