import assert from "node:assert/strict";
import { createHmac, randomBytes } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "@playwright/test";
import { readQaConfigFiles, validateQaEnvironment, verifyPostgresIsolation, workspaceRoot } from "./core.mjs";

const env = { ...process.env, ...await readQaConfigFiles(workspaceRoot) };
const validation = validateQaEnvironment(env, { requireDatabase: true, requireApplication: true, requireStorage: true });
assert(validation.safe, validation.errors.join(" "));
const isolation = await verifyPostgresIsolation(env);
assert(isolation.safe, isolation.errors?.join(" "));
const origin = new URL(env.QA_APP_ORIGIN).origin;
const challenge = randomBytes(32).toString("hex");
const ready = await fetch(origin + "/api/qa/mobile-ready?challenge=" + challenge, { redirect: "error" });
assert(ready.ok);
assert.equal((await ready.json()).proof, createHmac("sha256", env.QA_AUTH_SECRET).update("mobile-qa:" + challenge).digest("hex"));

process.loadEnvFile(resolve(workspaceRoot, ".env.test.mobile-accounts"));
const identifier = process.env.SUNRISE_LIBRARIAN_EMAIL;
const password = process.env.SUNRISE_LIBRARIAN_PASSWORD;
const schoolCode = process.env.SUNRISE_LIBRARIAN_CODE;
assert(identifier?.endsWith("@sunrise-demo.local") && password && schoolCode === "SPS-DEMO-001");
const evidence = resolve(workspaceRoot, "artifacts/qa/librarian-phase4");
await mkdir(evidence, { recursive: true });
const focused = process.argv.includes("--catalog-retest");

const browser = await chromium.launch({ channel: "msedge", headless: true });
try {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const auth = await context.request.post(origin + "/api/auth/login", {
    data: { identifier, password, schoolCode, context: "school", deviceType: "WEB" },
    timeout: 180_000,
    maxRedirects: 0,
  });
  assert.equal(auth.status(), 200, "Fictional web sign-in failed");
  const page = await context.newPage();
  const routes = [
    ["home", "/portal/library"], ["catalog", "/portal/library/catalog"], ["circulation", "/portal/library/issue"],
    ["overdue", "/portal/library/overdue"], ["reservations", "/portal/library/reservations"],
    ["fines", "/portal/library/fines"], ["stock", "/portal/library/stock-verification"],
    ["copies", "/portal/library/copies"], ["categories", "/portal/library/categories"],
    ["locations", "/portal/library/locations"], ["barcode-labels", "/portal/library/barcodes"],
    ["acquisition", "/portal/library/acquisition"], ["members", "/portal/library/members"],
    ["policies", "/portal/library/policies"], ["lost-damaged", "/portal/library/lost-damaged"],
    ["reports", "/portal/library/reports"],
  ];
  const fixtures = await context.request.get(origin + "/api/v1/school/library/books?search=QA+Library+Book&limit=1");
  if (fixtures.ok()) {
    const title = (await fixtures.json()).data?.books?.[0];
    if (title?.id) routes.push(["book-detail", "/portal/library/catalog/" + encodeURIComponent(title.id)]);
  }
  const observations = [];
  const observationsFile = focused ? "browser-catalog-retest.json" : "browser-observations.json";
  let clientFailures = [];
  page.on("response", (response) => {
    const pathname = new URL(response.url()).pathname;
    if (pathname.startsWith("/api/v1/school/library/") && response.status() >= 400) {
      clientFailures.push({ path: pathname, status: response.status() });
    }
  });
  for (const [name, path] of focused ? routes.filter(([name]) => ["home", "catalog", "circulation", "overdue"].includes(name)) : routes) {
    clientFailures = [];
    try {
      const response = await page.goto(origin + path, { waitUntil: "domcontentloaded", timeout: 180_000 });
      assert.equal(response?.status(), 200, path);
      assert.equal(new URL(page.url()).pathname, path, "Browser was redirected");
      await page.locator("h1").first().waitFor({ timeout: 45_000 });
      await page.waitForLoadState("networkidle", { timeout: 150_000 });
      await page.locator('[role="status"][aria-busy="true"], .animate-pulse').first().waitFor({
        state: "hidden", timeout: 45_000,
      });
      const metrics = await page.evaluate(() => {
        const navigation = performance.getEntriesByType("navigation")[0];
        const controls = Array.from(document.querySelectorAll("button, input:not([type=hidden]), select, textarea"))
          .filter((node) => node.getClientRects().length);
        const unnamedControls = controls.filter((node) => !(
          node.getAttribute("aria-label") || node.getAttribute("aria-labelledby") || node.getAttribute("title") ||
          node.labels?.length || node.getAttribute("placeholder") || node.textContent?.trim()
        ));
        return {
          viewportWidth: innerWidth,
          scrollWidth: document.documentElement.scrollWidth,
          interactiveControls: controls.length,
          unnamedControlCandidates: unnamedControls.map((node) => node.tagName),
          domContentLoadedMs: Math.round(navigation?.domContentLoadedEventEnd ?? 0),
          ttfbMs: Math.round(navigation?.responseStart ?? 0),
        };
      });
      const screenshot = (focused ? "mobile-web-retest-" : "mobile-web-") + name + ".png";
      await page.screenshot({ path: resolve(evidence, screenshot), animations: "disabled" });
      assert.equal(clientFailures.length, 0, "A Library Desk data request failed");
      if (focused) assert(metrics.viewportWidth <= 390 && metrics.scrollWidth <= 390, "Page overflows the phone viewport");
      if (focused && name === "catalog") {
        const bookLink = page.getByRole("link", { name: /^QA Library Book/ }).first();
        await bookLink.waitFor();
        await bookLink.focus();
        await page.keyboard.press("Enter");
        await page.waitForURL(/\/portal\/library\/catalog\/[0-9a-f-]+$/i);
        await page.locator("h1").first().waitFor();
        await page.screenshot({ path: resolve(evidence, "mobile-web-retest-book-detail.png"), animations: "disabled" });
        console.log("PASS catalog keyboard entry to title detail");
      }
      observations.push({ path, status: "PASS", screenshot, ...metrics });
      console.log("PASS browser " + path);
    } catch (error) {
      observations.push({ path, status: "FAIL", message: error.message.split("\n")[0], clientFailures });
      console.log("FAIL browser " + path + " " + error.message.split("\n")[0]);
    }
    await writeFile(resolve(evidence, observationsFile), JSON.stringify(observations, null, 2));
  }
  await page.setViewportSize({ width: 320, height: 700 });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto(origin + "/portal/library", { waitUntil: "domcontentloaded" });
  await page.locator("h1").first().waitFor();
  await page.waitForLoadState("networkidle", { timeout: 150_000 });
  await page.screenshot({ path: resolve(evidence, "mobile-web-home-320-dark-preference.png"), animations: "disabled" });

  const manifest = await context.request.get(origin + "/app/sunrise-demo/manifest.webmanifest", { maxRedirects: 0 });
  if (manifest.ok()) {
    const metadata = await manifest.json();
    assert.equal(metadata.display, "standalone");
    assert(metadata.scope?.includes("sunrise-demo") && metadata.start_url?.startsWith(metadata.scope));
    assert(metadata.icons?.length >= 2);
    console.log("PASS school PWA manifest " + metadata.scope);
  } else {
    console.log("School PWA manifest HTTP " + manifest.status());
  }
} finally {
  await browser.close();
}
