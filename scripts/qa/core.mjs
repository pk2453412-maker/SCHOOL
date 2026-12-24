import { createRequire } from "node:module";
import { readdir, readFile, realpath, mkdir, writeFile } from "node:fs/promises";
import { basename, dirname, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

export const QA_ACKNOWLEDGEMENT = "I_ACKNOWLEDGE_THIS_IS_AN_ISOLATED_QA_ENVIRONMENT";
export const QA_DATABASE_MARKER = "ARCLIVO_QA_ISOLATED_V1";
export const QA_TEST_TYPES = Object.freeze([
  "SMOKE",
  "UNIT",
  "INTEGRATION",
  "API",
  "E2E",
  "PERMISSION",
  "TENANT_ISOLATION",
  "REGRESSION",
  "RESPONSIVE",
  "VISUAL",
  "DOCUMENT",
  "PERFORMANCE",
  "BUILD",
]);

export function normalizeVitestStatus(status) {
  if (status === "passed") return "passed";
  if (status === "skipped" || status === "pending" || status === "todo") return "skipped";
  return "failed";
}

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const databaseKeys = [
  "QA_DATABASE_URL",
  "QA_MIGRATION_DATABASE_URL",
  "QA_PLATFORM_DATABASE_URL",
  "QA_AUTH_DATABASE_URL",
];
const unsafeDefaultDatabaseKeys = [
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
const providerCredentialPattern =
  /^(?:RESEND_.+|SENDGRID_.+|SMTP_.+|MAILGUN_.+|TWILIO_.+|WHATSAPP_.+|SMS_.+|PUSH_.+|EMAIL_.+(?:KEY|TOKEN|SECRET|PASSWORD)|RAZORPAY_.+|STRIPE_.+|CASHFREE_.+|PAYMENT_.+SECRET|ACME_DNS_.+)$/i;

function nonEmpty(value) {
  return typeof value === "string" && value.trim().length > 0;
}

function parseList(value) {
  return (value ?? "")
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
}

function parseDatabaseUrl(value, label, env, errors) {
  if (!nonEmpty(value)) {
    errors.push(label + " is missing.");
    return null;
  }

  let url;
  try {
    url = new URL(value);
  } catch {
    errors.push(label + " is not a valid PostgreSQL URL.");
    return null;
  }

  if (url.protocol !== "postgres:" && url.protocol !== "postgresql:") {
    errors.push(label + " must use PostgreSQL.");
  }

  const allowedHosts = parseList(env.QA_DATABASE_ALLOWED_HOSTS);
  if (!allowedHosts.length || !allowedHosts.includes(url.hostname.toLowerCase())) {
    errors.push(label + " host is not on QA_DATABASE_ALLOWED_HOSTS.");
  }

  const expectedPort = String(env.QA_DATABASE_PORT ?? "");
  if (!expectedPort || url.port !== expectedPort) {
    errors.push(label + " does not use the explicitly configured QA database port.");
  }

  const databaseName = decodeURIComponent(url.pathname.replace(/^\//, ""));
  if (
    databaseName !== env.QA_DATABASE_NAME ||
    !/^arclivo_qa(?:_[a-z0-9_-]+)?$/i.test(databaseName)
  ) {
    errors.push(label + " does not target the configured arclivo_qa database.");
  }

  const username = decodeURIComponent(url.username);
  const expectedUsers = {
    QA_DATABASE_URL: "arclivo_app_runtime",
    QA_MIGRATION_DATABASE_URL: "arclivo_migration",
    QA_PLATFORM_DATABASE_URL: "arclivo_platform_admin_runtime",
    QA_AUTH_DATABASE_URL: "arclivo_auth_runtime",
  };
  if (expectedUsers[label] && username !== expectedUsers[label]) {
    errors.push(label + " must use its designated non-owner QA login.");
  }
  if (["postgres", "root", "admin"].includes(username.toLowerCase())) {
    errors.push(label + " uses an owner or privileged database login.");
  }
  if (!username || !url.password || /change[_-]?me|placeholder|example/i.test(url.password)) {
    errors.push(label + " must use a named login with a password.");
  }

  return { url, databaseName, username };
}

function checkStoragePath(value, cwd, errors) {
  if (!nonEmpty(value)) {
    errors.push("QA_STORAGE_ROOT is missing.");
    return;
  }
  const storageRoot = resolve(cwd, value);
  const allowedRoot = resolve(cwd, "storage", "qa");
  const pathFromAllowedRoot = relative(allowedRoot, storageRoot);
  if (
    pathFromAllowedRoot === ".." ||
    pathFromAllowedRoot.startsWith(".." + sep) ||
    resolve(storageRoot) === resolve(cwd, "storage")
  ) {
    errors.push("QA_STORAGE_ROOT must stay inside storage/qa.");
  }
}

export function validateQaEnvironment(env = process.env, options = {}) {
  const cwd = resolve(options.cwd ?? root);
  const errors = [];

  if (env.QA_ENVIRONMENT !== "isolated-test") {
    errors.push("QA_ENVIRONMENT must be explicitly set to isolated-test.");
  }
  if (env.QA_ACKNOWLEDGEMENT !== QA_ACKNOWLEDGEMENT) {
    errors.push("The explicit QA environment acknowledgement is missing.");
  }
  if (env.QA_EXTERNAL_SERVICES !== "disabled") {
    errors.push("QA_EXTERNAL_SERVICES must be disabled.");
  }
  if (
    env.QA_EMAIL_MODE !== "record" ||
    env.QA_PAYMENT_MODE !== "sandbox" ||
    env.QA_PUBLISH_MODE !== "dry-run"
  ) {
    errors.push(
      "Email, payment, and publication adapters must use record, sandbox, and dry-run modes.",
    );
  }
  if (env.QA_DATABASE_MARKER !== QA_DATABASE_MARKER) {
    errors.push("The expected QA database marker is missing.");
  }

  for (const key of unsafeDefaultDatabaseKeys) {
    if (nonEmpty(env[key])) {
      errors.push(
        "Default database variable " + key + " is set; QA commands require dedicated QA URLs.",
      );
    }
  }

  const liveProviderKey = Object.keys(env).find(
    (key) => providerCredentialPattern.test(key) && nonEmpty(env[key]),
  );
  if (liveProviderKey) {
    errors.push(
      "A delivery or payment provider credential is set; QA mutation runs require provider credentials to be absent.",
    );
  }

  const databaseConfigured = databaseKeys.some((key) => nonEmpty(env[key]));
  const mustCheckDatabase = options.requireDatabase === true || databaseConfigured;
  if (mustCheckDatabase) {
    if (!/^arclivo_qa(?:_[a-z0-9_-]+)?$/i.test(env.QA_DATABASE_NAME ?? "")) {
      errors.push("QA_DATABASE_NAME must use the arclivo_qa prefix.");
    }
    const allowedServerAddresses = parseList(env.QA_DATABASE_ALLOWED_SERVER_ADDRESSES);
    if (options.requireDatabase && allowedServerAddresses.length === 0) {
      errors.push("QA_DATABASE_ALLOWED_SERVER_ADDRESSES must identify the database server itself.");
    }
    for (const key of databaseKeys) {
      if (options.requireDatabase && !nonEmpty(env[key])) {
        errors.push(key + " is required for database-backed QA.");
      } else if (nonEmpty(env[key])) {
        parseDatabaseUrl(env[key], key, env, errors);
      }
    }
    if (
      !nonEmpty(env.QA_DATABASE_INSTANCE_ID) ||
      !/^arclivo-qa-[a-z0-9-]+$/i.test(env.QA_DATABASE_INSTANCE_ID)
    ) {
      errors.push("QA_DATABASE_INSTANCE_ID must identify the isolated QA instance.");
    }
  }

  if (options.requireRedis || nonEmpty(env.QA_REDIS_URL)) {
    try {
      const url = new URL(env.QA_REDIS_URL ?? "");
      const hosts = parseList(env.QA_REDIS_ALLOWED_HOSTS);
      if (url.protocol !== "redis:" && url.protocol !== "rediss:") {
        errors.push("QA_REDIS_URL must use Redis.");
      }
      if (!hosts.length || !hosts.includes(url.hostname.toLowerCase())) {
        errors.push("QA_REDIS_URL host is not on QA_REDIS_ALLOWED_HOSTS.");
      }
      if (!env.QA_REDIS_PORT || url.port !== String(env.QA_REDIS_PORT)) {
        errors.push("QA_REDIS_URL does not use the explicitly configured QA Redis port.");
      }
      if (!url.password || /change[_-]?me|placeholder|example/i.test(url.password)) {
        errors.push("QA_REDIS_URL must use a real local-only QA password.");
      }
      if (url.pathname !== "/15") {
        errors.push("QA Redis must use database 15.");
      }
      if (!/^arclivo-qa-[a-z0-9-]+$/i.test(env.QA_REDIS_PREFIX ?? "")) {
        errors.push("QA_REDIS_PREFIX must use a unique arclivo-qa prefix.");
      }
    } catch {
      errors.push("QA_REDIS_URL is missing or invalid.");
    }
  }

  if (options.requireApplication || nonEmpty(env.QA_APP_ORIGIN)) {
    try {
      const appUrl = new URL(env.QA_APP_ORIGIN ?? "");
      const allowedOrigins = parseList(env.QA_APP_ALLOWED_ORIGINS);
      if (
        appUrl.protocol !== "http:" ||
        !["127.0.0.1", "localhost"].includes(appUrl.hostname.toLowerCase()) ||
        appUrl.port !== "3001" ||
        !allowedOrigins.includes(appUrl.origin.toLowerCase())
      ) {
        errors.push(
          "QA_APP_ORIGIN must be an explicitly allowlisted loopback origin on port 3001.",
        );
      }
    } catch {
      errors.push("QA_APP_ORIGIN is missing or invalid.");
    }
    if (
      !nonEmpty(env.QA_AUTH_SECRET) ||
      env.QA_AUTH_SECRET.length < 32 ||
      /generate|change[_-]?me|placeholder|example/i.test(env.QA_AUTH_SECRET)
    ) {
      errors.push("QA_AUTH_SECRET must be a unique local secret with at least 32 characters.");
    }
    if (env.QA_BROWSER_CHANNEL && !["chrome", "chromium"].includes(env.QA_BROWSER_CHANNEL)) {
      errors.push("QA_BROWSER_CHANNEL must be chrome or chromium.");
    }
  }

  if (options.requireStorage || nonEmpty(env.QA_STORAGE_ROOT)) {
    checkStoragePath(env.QA_STORAGE_ROOT, cwd, errors);
  }

  if (nonEmpty(env.QA_RUN_ID) && !/^qa-[a-z0-9-]{8,80}$/i.test(env.QA_RUN_ID)) {
    errors.push("QA_RUN_ID has an invalid format.");
  }

  return { safe: errors.length === 0, errors };
}

export async function verifyPostgresIsolation(env = process.env) {
  const validation = validateQaEnvironment(env, { requireDatabase: true });
  if (!validation.safe) return { safe: false, errors: validation.errors };

  const runtime = parseDatabaseUrl(env.QA_DATABASE_URL, "QA_DATABASE_URL", env, []);
  if (!runtime) return { safe: false, errors: ["The QA runtime database URL is invalid."] };
  const requireFromDatabasePackage = createRequire(
    resolve(root, "packages", "database", "package.json"),
  );
  const { Client } = requireFromDatabasePackage("pg");
  const client = new Client({
    connectionString: env.QA_DATABASE_URL,
    connectionTimeoutMillis: 5000,
    application_name: "arclivo-qa-safety-check",
  });

  try {
    await client.connect();
    const result = await client.query(
      "SELECT current_database() AS database_name, current_user AS login_name, " +
        "host(inet_server_addr()) AS server_address, roles.rolsuper AS is_superuser, " +
        "roles.rolbypassrls AS bypasses_rls, marker.marker AS environment_marker, " +
        "marker.instance_id AS instance_id " +
        "FROM pg_roles AS roles " +
        "LEFT JOIN qa_control.environment_marker AS marker ON marker.marker_name = 'environment' " +
        "WHERE roles.rolname = current_user",
    );
    const row = result.rows[0];
    if (!row || row.database_name !== env.QA_DATABASE_NAME) {
      return {
        safe: false,
        errors: ["The connected database identity does not match QA_DATABASE_NAME."],
      };
    }
    if (row.login_name !== runtime.username || row.is_superuser || row.bypasses_rls) {
      return {
        safe: false,
        errors: ["The QA runtime login is missing, mismatched, or privileged."],
      };
    }
    if (
      !parseList(env.QA_DATABASE_ALLOWED_SERVER_ADDRESSES).includes(
        String(row.server_address ?? "").toLowerCase(),
      )
    ) {
      return {
        safe: false,
        errors: ["The connected PostgreSQL server address is not explicitly allowlisted."],
      };
    }
    if (row.environment_marker !== QA_DATABASE_MARKER) {
      return {
        safe: false,
        errors: ["The connected database does not contain the required QA-only marker."],
      };
    }
    if (row.instance_id !== env.QA_DATABASE_INSTANCE_ID) {
      return {
        safe: false,
        errors: ["The connected database instance ID does not match QA_DATABASE_INSTANCE_ID."],
      };
    }
    return {
      safe: true,
      databaseName: row.database_name,
      loginName: row.login_name,
      serverAddress: row.server_address,
      marker: row.environment_marker,
    };
  } catch (error) {
    const code = typeof error?.code === "string" ? " (" + error.code + ")" : "";
    return { safe: false, errors: ["QA database identity could not be verified" + code + "."] };
  } finally {
    await client.end().catch(() => undefined);
  }
}

export async function ensureQaStorageRoot(env = process.env, cwd = root) {
  const validation = validateQaEnvironment(env, { cwd, requireStorage: true });
  if (!validation.safe) return { safe: false, errors: validation.errors };
  const allowedRoot = resolve(cwd, "storage", "qa");
  const configuredRoot = resolve(cwd, env.QA_STORAGE_ROOT);
  await mkdir(configuredRoot, { recursive: true });
  const realWorkspace = await realpath(cwd);
  const realAllowedRoot = await realpath(allowedRoot);
  const realConfiguredRoot = await realpath(configuredRoot);
  const allowedRelative = relative(resolve(realWorkspace, "storage", "qa"), realAllowedRoot);
  const configuredRelative = relative(realAllowedRoot, realConfiguredRoot);
  if (
    allowedRelative === ".." ||
    allowedRelative.startsWith(".." + sep) ||
    configuredRelative === ".." ||
    configuredRelative.startsWith(".." + sep)
  ) {
    return {
      safe: false,
      errors: ["QA storage resolves outside the dedicated storage/qa directory."],
    };
  }
  for (const directory of [
    "uploads",
    "generated-documents",
    "website-assets",
    "temporary",
    "artifacts",
  ]) {
    await mkdir(resolve(realConfiguredRoot, directory), { recursive: true });
  }
  return { safe: true, path: "storage/qa" };
}

function normalizeRouteSegments(parts) {
  return parts
    .filter((part) => !/^\([^)]*\)$/.test(part) && !part.startsWith("@"))
    .map((part) => part.replace(/^\(\.{1,3}\)/, ""))
    .map((part) => {
      const optionalCatchAll = part.match(/^\[\[\.\.\.(.+)\]\]$/);
      if (optionalCatchAll) return "*" + optionalCatchAll[1] + "?";
      const catchAll = part.match(/^\[\.\.\.(.+)\]$/);
      if (catchAll) return "*" + catchAll[1];
      const dynamic = part.match(/^\[(.+)\]$/);
      if (dynamic) return ":" + dynamic[1];
      return part;
    })
    .filter(Boolean);
}

export function routeFromAppFile(filePath, appRoot) {
  const fileName = basename(filePath);
  const match = fileName.match(/^(page|route)\.(?:tsx?|jsx?)$/);
  if (!match) return null;
  const rel = relative(appRoot, filePath).split(/[\\/]/);
  const segments = normalizeRouteSegments(rel.slice(0, -1));
  const route = "/" + segments.join("/");
  return {
    route: route === "" ? "/" : route,
    kind: match[1] === "route" ? "API" : "PAGE",
    sourceFile: relative(root, filePath).split("\\").join("/"),
    routeGroups: rel.slice(0, -1).filter((part) => /^\([^)]*\)$/.test(part)),
  };
}

export function routePatternMatches(routePattern, pathname) {
  const patternSegments = routePattern.split("/").filter(Boolean);
  const pathSegments = pathname.split("/").filter(Boolean);
  let pathIndex = 0;

  for (const segment of patternSegments) {
    if (segment.startsWith("*")) {
      const optional = segment.endsWith("?");
      return optional || pathIndex < pathSegments.length;
    }
    const pathSegment = pathSegments[pathIndex];
    if (pathSegment === undefined) return false;
    if (!segment.startsWith(":") && segment !== pathSegment) return false;
    pathIndex += 1;
  }

  return pathIndex === pathSegments.length;
}

async function collectFiles(directory) {
  let entries;
  try {
    entries = await readdir(directory, { withFileTypes: true });
  } catch {
    return [];
  }
  const results = [];
  for (const entry of entries) {
    if (entry.name.startsWith(".") || entry.name === "node_modules") continue;
    const fullPath = resolve(directory, entry.name);
    if (entry.isDirectory()) results.push(...(await collectFiles(fullPath)));
    else results.push(fullPath);
  }
  return results;
}

export async function discoverRoutes(cwd = root) {
  const appRoot = resolve(cwd, "apps", "web", "src", "app");
  const files = await collectFiles(appRoot);
  const routeFiles = files
    .map((file) => routeFromAppFile(file, appRoot))
    .filter(Boolean)
    .sort((a, b) => a.route.localeCompare(b.route) || a.kind.localeCompare(b.kind));
  for (const route of routeFiles) {
    if (route.kind !== "API") {
      route.methods = ["GET"];
      continue;
    }
    const source = await readFile(resolve(cwd, route.sourceFile), "utf8");
    route.methods = [
      ...new Set(
        [
          ...source.matchAll(
            /export\s+(?:async\s+)?function\s+(GET|POST|PUT|PATCH|DELETE|OPTIONS|HEAD)\b|export\s+const\s+(GET|POST|PUT|PATCH|DELETE|OPTIONS|HEAD)\s*=/g,
          ),
        ].map((result) => result[1] ?? result[2]),
      ),
    ].sort();
    if (!route.methods.length) route.methods = ["UNRESOLVED"];
  }
  return routeFiles;
}

export async function discoverRoleRegistry(cwd = root) {
  const sourcePath = resolve(cwd, "packages", "permissions", "src", "registry", "role-registry.ts");
  const source = await readFile(sourcePath, "utf8");
  const roleAliases = new Map(
    [...source.matchAll(/(?:export\s+)?const\s+([A-Za-z_$][\w$]*)\s*=\s*"([^"]+)"/g)].map((match) => [match[1], match[2]]),
  );
  const roles = [];
  const rolePattern = /role\(\s*(?:"([^"]+)"|([A-Za-z_$][\w$]*))\s*,\s*"([^"]+)"\s*,\s*"(PLATFORM|SCHOOL)"\s*,\s*\[/g;
  for (const match of source.matchAll(rolePattern)) {
    const key = match[1] ?? roleAliases.get(match[2]);
    if (!key) continue;
    const start = match.index + match[0].length;
    let cursor = start;
    let depth = 1;
    let inString = false;
    let escaped = false;
    for (; cursor < source.length && depth > 0; cursor += 1) {
      const char = source[cursor];
      if (inString) {
        if (escaped) escaped = false;
        else if (char === "\\") escaped = true;
        else if (char === '"') inString = false;
        continue;
      }
      if (char === '"') inString = true;
      else if (char === "[") depth += 1;
      else if (char === "]") depth -= 1;
    }
    const body = source.slice(start, cursor - 1);
    const grants = [...body.matchAll(/grant\("([^"]+)"(?:,\s*([A-Z_]+))?/g)].map((grant) => ({
      permission: grant[1],
      scope: grant[2] ?? "DEFAULT",
    }));
    roles.push({ key, displayName: match[3], context: match[4], grants });
  }
  return roles;
}

function classifyTest(path, contents) {
  if (contents.includes("@playwright/test") || contents.includes('from "playwright/test"'))
    return "Playwright";
  if (contents.includes('from "vitest"') || contents.includes("from 'vitest'")) return "Vitest";
  if (path.includes("/e2e/") && contents.includes("cdp-harness")) return "CDP custom harness";
  if (path.endsWith(".e2e.ts")) return "Custom E2E harness";
  return "Unresolved";
}

export async function discoverTests(cwd = root) {
  const candidateDirectories = [
    resolve(cwd, "tests"),
    resolve(cwd, "packages"),
    resolve(cwd, "apps"),
  ];
  const files = (await Promise.all(candidateDirectories.map(collectFiles))).flat();
  const testFiles = [...new Set(files)]
    .filter((file) => /\.(?:test|spec)\.[cm]?[jt]sx?$|\.e2e\.[cm]?[jt]sx?$/.test(file))
    .sort();
  const results = [];
  for (const file of testFiles) {
    const contents = await readFile(file, "utf8");
    const relativePath = relative(cwd, file).split("\\").join("/");
    const framework = classifyTest("/" + relativePath, contents);
    let testType = "UNIT";
    if (relativePath.includes("/e2e/")) testType = framework === "Playwright" ? "E2E" : "E2E";
    else if (relativePath.includes("/security/") || /permission|rbac/i.test(relativePath))
      testType = "PERMISSION";
    else if (/isolation/i.test(relativePath)) testType = "TENANT_ISOLATION";
    else if (relativePath.includes("/integration/") || /\.integration\.test\./.test(relativePath))
      testType = "INTEGRATION";
    else if (relativePath.includes("/api/")) testType = "API";
    const requiredEnvironmentVariables = [
      ...new Set(
        [...contents.matchAll(/process\.env\.([A-Z][A-Z0-9_]+)/g)].map((match) => match[1]),
      ),
    ].sort();
    results.push({
      file: relativePath,
      framework,
      testType,
      requiredEnvironmentVariables,
      latestResult: "NOT_RUN_IN_BASELINE",
      skippedTests: /skipIf|describe\.skip|it\.skip|test\.skip/.test(contents),
    });
  }
  return results;
}

export function stableRouteFeatureId(route) {
  const canonical =
    route.route === "/"
      ? "ROOT"
      : route.route
          .split("/")
          .filter(Boolean)
          .map((segment) => {
            const dynamic = segment.startsWith(":") ? "PARAM_" : "";
            const catchAll = segment.startsWith("*") ? "CATCH_ALL_" : "";
            const name = dynamic || catchAll ? segment.slice(1) : segment;
            return (dynamic + catchAll + name)
              .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
              .replace(/[^a-z0-9]+/gi, "_")
              .replace(/^_|_$/g, "")
              .toUpperCase();
          })
          .join("__");
  return (route.kind === "API" ? "API_" : "WEB_") + canonical;
}

export async function writeJsonFile(filePath, value) {
  await mkdir(dirname(filePath), { recursive: true });
  await writeFile(filePath, JSON.stringify(value, null, 2) + "\n", "utf8");
}

export async function readQaConfigFiles(cwd = root) {
  const config = {};
  for (const file of [".env.test.local", ".env.test"]) {
    const fullPath = resolve(cwd, file);
    let content;
    try {
      content = await readFile(fullPath, "utf8");
    } catch {
      continue;
    }
    for (const line of content.split(/\r?\n/)) {
      const match = line.match(/^\s*(?:export\s+)?([A-Z][A-Z0-9_]*)\s*=\s*(.*)\s*$/);
      if (!match || match[2].trim().startsWith("#")) continue;
      let value = match[2].trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      if (!nonEmpty(process.env[match[1]])) config[match[1]] = value;
    }
  }
  return config;
}

export const workspaceRoot = root;
