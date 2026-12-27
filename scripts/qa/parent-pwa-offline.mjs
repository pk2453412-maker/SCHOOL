// Run with node scripts/qa/parent-pwa-offline.mjs. Only public assets and synthetic records are served.
import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
const types = {
  "/sw.js": "application/javascript",
  "/offline.html": "text/html",
  "/offline-retry.js": "application/javascript",
  "/arclivo.svg": "image/svg+xml",
};
const server = createServer(async (req, res) => {
  const path = new URL(req.url, "http://localhost").pathname;
  if (Object.hasOwn(types, path)) {
    res.setHeader("content-type", types[path] + "; charset=utf-8");
    res.end(await readFile(new URL("../../apps/web/public" + path, import.meta.url)));
    return;
  }
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("Content-Type", "text/html");
  res.end("<!doctype html><h1>Online dashboard</h1>");
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
let browser;
try {
  browser = await chromium.launch();
  const origin = "http://127.0.0.1:" + server.address().port;
  for (const [lang, theme, width] of [
    ["en", "light", 1280],
    ["hi", "dark", 320],
  ]) {
    const context = await browser.newContext({
      viewport: { width, height: 740 },
      colorScheme: theme === "dark" ? "light" : "dark",
    });
    const page = await context.newPage();
    const url = origin + "/portal/parent/attendance?month=2026-06";
    await page.goto(url);
    await page.evaluate(
      async ({ lang, theme }) => {
        localStorage.setItem("arclivo.portal.language", lang);
        localStorage.setItem("theme", theme);
        await navigator.serviceWorker.register("/sw.js", { scope: "/portal/" });
        await navigator.serviceWorker.ready;
      },
      { lang, theme },
    );
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    await page.evaluate(async () => {
      await fetch("/api/v1/school/self-service/parent/documents?studentId=fake");
      await fetch("/portal/parent/fees");
    });
    const cached = await page.evaluate(async () => {
      const keys = await caches.keys();
      return (
        await Promise.all(
          keys.map(async (k) =>
            (await (await caches.open(k)).keys()).map((r) => new URL(r.url).pathname),
          ),
        )
      ).flat();
    });
    assert.deepEqual(cached.sort(), ["/arclivo.svg", "/offline-retry.js", "/offline.html"]);
    await context.setOffline(true);
    await page.reload({ waitUntil: "domcontentloaded" });
    assert.equal(await page.locator("html").getAttribute("lang"), lang);
    assert.equal(await page.locator("html").getAttribute("data-theme"), theme);
    assert.equal(
      await page.locator("h1").innerText(),
      lang === "hi" ? "आप ऑफ़लाइन हैं" : "You’re offline",
    );
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await context.setOffline(false);
    await Promise.all([page.waitForNavigation(), page.getByRole("button").click()]);
    assert.equal(page.url(), url);
    assert.equal(await page.locator("h1").innerText(), "Online dashboard");
    console.log(lang, theme, width, "offline fallback, cache isolation and retry passed");
    await context.close();
  }
} finally {
  await browser?.close();
  server.close();
}
