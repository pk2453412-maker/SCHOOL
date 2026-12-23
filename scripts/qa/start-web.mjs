import { spawn } from "node:child_process";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import {
  ensureQaStorageRoot,
  readQaConfigFiles,
  validateQaEnvironment,
  verifyPostgresIsolation,
  workspaceRoot,
} from "./core.mjs";

const env = {
  ...process.env,
  ...(await readQaConfigFiles(workspaceRoot)),
};
const validation = validateQaEnvironment(env, {
  requireDatabase: true,
  requireApplication: true,
  requireStorage: true,
});
if (!validation.safe) {
  for (const error of validation.errors) console.error("QA web server refused to start: " + error);
  process.exit(2);
}

const database = await verifyPostgresIsolation(env);
if (!database.safe) {
  for (const error of database.errors ?? [])
    console.error("QA web server refused to start: " + error);
  process.exit(2);
}

const storage = await ensureQaStorageRoot(env, workspaceRoot);
if (!storage.safe) {
  for (const error of storage.errors ?? [])
    console.error("QA web server refused to start: " + error);
  process.exit(2);
}

const providerKeyPattern =
  /^(?:RESEND_.+|SENDGRID_.+|SMTP_.+|MAILGUN_.+|TWILIO_.+|WHATSAPP_.+|SMS_.+|PUSH_.+|EMAIL_.+(?:KEY|TOKEN|SECRET|PASSWORD)|RAZORPAY_.+|STRIPE_.+|CASHFREE_.+|PAYMENT_.+SECRET|ACME_DNS_.+)$/i;
const localEnvFiles = [
  resolve(workspaceRoot, ".env"),
  resolve(workspaceRoot, ".env.local"),
  resolve(workspaceRoot, ".env.development"),
  resolve(workspaceRoot, ".env.development.local"),
  resolve(workspaceRoot, "apps", "web", ".env"),
  resolve(workspaceRoot, "apps", "web", ".env.local"),
  resolve(workspaceRoot, "apps", "web", ".env.development"),
  resolve(workspaceRoot, "apps", "web", ".env.development.local"),
];
const localProviderKeys = new Set();
for (const file of localEnvFiles) {
  let contents;
  try {
    contents = await readFile(file, "utf8");
  } catch {
    continue;
  }
  for (const line of contents.split(/\r?\n/)) {
    const match = line.match(/^\s*(?:export\s+)?([A-Z][A-Z0-9_]*)\s*=\s*(.*)\s*$/);
    if (!match || !providerKeyPattern.test(match[1])) continue;
    const value = match[2].trim().replace(/^["']|["']$/g, "");
    if (value && !value.startsWith("#")) localProviderKeys.add(match[1]);
  }
}

const qaHostname = new URL(env.QA_APP_ORIGIN).hostname;
const serveAndroidEmulator = process.argv.includes("--android-emulator") || env.QA_ANDROID_EMULATOR === "1";
const appEnvironment = {
  ...env,
  DATABASE_URL: env.QA_DATABASE_URL,
  DIRECT_URL: env.QA_DATABASE_URL,
  DATABASE_MIGRATION_URL: "",
  DATABASE_SHADOW_URL: "",
  PLATFORM_ADMIN_DATABASE_URL: "",
  AUTH_RESOLVER_DATABASE_URL: env.QA_AUTH_DATABASE_URL,
  REDIS_URL: env.QA_REDIS_URL,
  APP_URL: env.QA_APP_ORIGIN,
  PLATFORM_MARKETING_DOMAIN: qaHostname,
  ...(serveAndroidEmulator ? { API_DOMAIN: "10.0.2.2" } : {}),
  EXPO_PUBLIC_API_BASE_URL: env.QA_APP_ORIGIN,
  STORAGE_ROOT: resolve(workspaceRoot, env.QA_STORAGE_ROOT),
  MOBILE_ASSET_ROOT: resolve(workspaceRoot, env.QA_STORAGE_ROOT, "app-assets"),
  MOBILE_BUILD_ROOT: resolve(workspaceRoot, env.QA_STORAGE_ROOT, "app-builds"),
  MOBILE_ARTIFACT_ROOT: resolve(workspaceRoot, env.QA_STORAGE_ROOT, "app-artifacts"),
  MOBILE_TEMP_BUILD_ROOT: resolve(workspaceRoot, env.QA_STORAGE_ROOT, "temporary-builds"),
  SIGNING_KEYSTORE_ROOT: resolve(workspaceRoot, env.QA_STORAGE_ROOT, "signing-keys"),
  AUTH_SECRET: env.QA_AUTH_SECRET,
  BILLING_MODE: "test",
  BILLING_GATEWAY_ENABLED: "false",
  BILLING_RECURRING_ENABLED: "false",
  DOMAIN_PROVISIONING_ENABLED: "false",
  WEBSITE_PUBLISHING_ENABLED: "false",
  WEBSITE_SCHEDULED_PUBLISHING_ENABLED: "false",
  COMMUNICATION_LIVE_DELIVERY_ENABLED: "false",
  PAYROLL_BANK_EXECUTION_ENABLED: "false",
  FINANCE_GATEWAY_MODE: "disabled",
  NEXT_TELEMETRY_DISABLED: "1",
  HOSTNAME: "127.0.0.1",
  PORT: "3001",
};
for (const key of localProviderKeys) appEnvironment[key] = "";
// Keep the optional email field valid while the provider key remains disabled.
appEnvironment.RESEND_FROM_EMAIL = "qa@arclivo.invalid";

if (localProviderKeys.size) {
  console.log(
    "Disabled provider credentials read from local env files: " +
      [...localProviderKeys].sort().join(", "),
  );
}

const nextCli = resolve(
  workspaceRoot,
  "apps",
  "web",
  "node_modules",
  "next",
  "dist",
  "bin",
  "next",
);
const build = process.argv.includes("--build");
const serve = process.argv.includes("--serve");
const child = spawn(
  process.execPath,
  build
    ? [nextCli, "build", "--webpack"]
    : [nextCli, serve ? "start" : "dev", ...(!serve ? ["--webpack"] : []), "--hostname", "127.0.0.1", "--port", "3001"],
  {
    cwd: resolve(workspaceRoot, "apps", "web"),
    env: {
      ...appEnvironment,
      NEXT_DIST_DIR: build || serve ? ".next-qa-build" : appEnvironment.NEXT_DIST_DIR,
    },
    stdio: "inherit",
    windowsHide: true,
  },
);
child.once("error", (error) => {
  console.error("QA Next.js server could not start: " + (error.code ?? "unknown error"));
  process.exitCode = 1;
});
child.once("close", (code) => {
  process.exitCode = code ?? 1;
});
