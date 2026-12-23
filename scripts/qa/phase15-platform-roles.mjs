import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { parseEnv } from "node:util";
import { resolve } from "node:path";
import { chromium } from "@playwright/test";
import { validateQaEnvironment, verifyPostgresIsolation } from "./core.mjs";

const root = process.cwd();
const env = {
  ...parseEnv(await readFile(resolve(root, "artifacts/qa/phase-15/native.env"), "utf8")),
  ...process.env,
};
Object.assign(process.env, env);
const platform = parseEnv(await readFile(resolve(root, ".env.test.platform-accounts"), "utf8"));
const config = validateQaEnvironment(env, { requireDatabase: true, requireApplication: true });
assert(config.safe, config.errors.join(" "));
const database = await verifyPostgresIsolation(env);
assert(database.safe, database.errors?.join(" "));

const cases = [
  ["PLATFORM_ADMIN", "PLATFORM_ADMIN", "/admin", "Platform Dashboard"],
  ["SALES_EXECUTIVE", "SALES_EXECUTIVE", "/admin/sales", "Sales Dashboard"],
  ["SUPPORT_EXECUTIVE", "SUPPORT_EXECUTIVE", "/admin/support/tickets", "Support"],
  ["BILLING_MANAGER", "BILLING_MANAGER", "/admin/billing", "Billing"],
  ["WEBSITE_DESIGNER", "WEBSITE_DESIGNER", "/admin/websites/components", "Website"],
];
const browser = await chromium.launch({
  channel: env.QA_BROWSER_CHANNEL || "chrome",
  headless: true,
});
const results = [];
try {
  for (const [role, key, path, heading] of cases) {
    const email = platform[`PLATFORM_${key}_DEMO_EMAIL`];
    const password = platform[`PLATFORM_${key}_DEMO_PASSWORD`];
    assert(
      email?.endsWith("@arclivo.invalid") && password,
      `Missing fictional ${role} credentials.`,
    );
    const page = await browser.newPage();
    const response = await page.request.post(new URL("/api/auth/login", env.QA_APP_ORIGIN).href, {
      data: { identifier: email, password, context: "platform", deviceType: "WEB" },
    });
    assert.equal(response.status(), 200, `${role} login failed.`);
    const identity = await (
      await page.request.get(new URL("/api/auth/me", env.QA_APP_ORIGIN).href)
    ).json();
    assert.equal(identity.user?.email, email, `${role} session identity mismatch.`);
    await page.goto(new URL(path, env.QA_APP_ORIGIN).href);
    await page
      .getByRole("heading", { name: new RegExp(heading, "i") })
      .first()
      .waitFor({ timeout: 15000 });
    results.push({ role, route: path, status: "PASS" });
    await page.context().clearCookies();
    await page.close();
  }
} finally {
  await browser.close();
}

const output = resolve(root, "artifacts/qa/phase-15/platform-roles-results.json");
await mkdir(resolve(root, "artifacts/qa/phase-15"), { recursive: true });
await writeFile(
  output,
  `${JSON.stringify({ generatedAt: new Date().toISOString(), results }, null, 2)}\n`,
);
console.log(`${results.length}/${cases.length} fictional platform role routes verified.`);
