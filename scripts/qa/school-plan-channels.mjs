// Read-only school plan checks against the isolated QA web server.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { parseEnv } from "node:util";
import { chromium } from "@playwright/test";
import { readQaConfigFiles, validateQaEnvironment, verifyPostgresIsolation } from "./core.mjs";

const env = await readQaConfigFiles();
const config = validateQaEnvironment(env, { requireDatabase: true, requireApplication: true });
assert(config.safe, config.errors.join(" "));
assert((await verifyPostgresIsolation(env)).safe, "Requires isolated QA PostgreSQL");
const baseURL = env.QA_APP_ORIGIN;
const mobile = parseEnv(await readFile(".env.test.mobile-accounts", "utf8"));
const account = {
  context: "school",
  schoolCode: mobile.SUNRISE_TEACHER_CODE,
  identifier: mobile.SUNRISE_TEACHER_EMAIL,
  password: mobile.SUNRISE_TEACHER_PASSWORD,
};
assert.equal(account.schoolCode, "SPS-DEMO-001");
assert(
  account.identifier?.endsWith(".invalid") || account.identifier?.endsWith(".local"),
  "Expected a local fictional teacher",
);
const browser = await chromium.launch({ headless: true });
try {
  const web = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 } });
  const app = await browser.newContext({ baseURL });
  const headers = { Origin: baseURL };
  const login = async (client, path, device) => {
    const response = await client.request.post(path, {
      headers,
      data: { ...account, ...device },
      maxRedirects: 0,
    });
    assert.equal(response.status(), 200, "Use an active QA teacher fixture");
    const body = await response.json();
    const data = body.data ?? body;
    assert(data.authenticated);
    return data;
  };
  await login(web, "/api/auth/login", { deviceType: "WEB" });
  const native = await login(app, "/api/v1/mobile/auth/login", {
    deviceType: "ANDROID",
    deviceKeyId: randomUUID(),
    deviceName: "School plan QA",
  });
  const api = { Authorization: "Bearer " + native.tokens.accessToken };
  const bootstrap = await app.request.get("/api/v1/mobile/me", { headers: api });
  assert.equal(bootstrap.status(), 200, "Enable Mobile app and Teacher on the current QA plan");
  assert.match(bootstrap.headers()["cache-control"], /no-store/);
  const { data: me } = await bootstrap.json();
  assert.equal(me.school.code, account.schoolCode);
  assert(me.workspaces.availableRoles.includes("TEACHER"));
  assert(me.capabilities.planVersion > 0, "Save a custom plan on the QA school first");
  const page = await web.newPage();
  await web.route("**/*", (route) =>
    new URL(route.request().url()).origin === baseURL ? route.continue() : route.abort(),
  );
  await page.goto("/portal/teacher", { waitUntil: "domcontentloaded" });
  assert(new URL(page.url()).pathname.startsWith("/portal/teacher"));
  await page.evaluate(async () => {
    await navigator.serviceWorker.register("/sw.js", { scope: "/" });
    await navigator.serviceWorker.ready;
  });
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
  const revision = await page.evaluate(async () => {
    const response = await fetch("/api/v1/school/access-revision");
    if (!response.ok || !response.headers.get("cache-control")?.includes("no-store"))
      throw Error("Unexpected access response");
    return JSON.parse((await response.json()).revision);
  });
  assert.equal(revision[1], me.capabilities.policyVersion);
  assert.equal(revision[2], me.capabilities.planVersion);
  assert.deepEqual(revision[4], [...me.capabilities.enabledFeatures].sort());
  const library = "/api/v1/school/library/libraries";
  const expected = me.capabilities.permissions.includes("library.view") ? 200 : 403;
  assert.equal((await app.request.get(library, { headers: api })).status(), expected);
  assert.equal(await page.evaluate(async (url) => (await fetch(url)).status, library), expected);
  const privateEntries = await page.evaluate(async () => {
    const requests = await Promise.all(
      (await caches.keys()).map(async (key) => (await caches.open(key)).keys()),
    );
    return requests.flat().filter((req) => /^\/(api|portal)\//.test(new URL(req.url).pathname))
      .length;
  });
  assert.equal(privateEntries, 0);
  await web.setOffline(true);
  await page.goto("/portal/teacher?offline=1", { waitUntil: "domcontentloaded" });
  assert.match(await page.locator("body").innerText(), /offline/i);
  console.log("PASS school plan parity, library authorization and offline privacy");
} finally {
  await browser.close();
}
