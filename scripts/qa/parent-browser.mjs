// Run against a local seeded server with node --env-file=.env.local-demo-accounts scripts/qa/parent-browser.mjs [port].
import assert from "node:assert/strict";
import { chromium } from "@playwright/test";

const port = Number(process.argv[2] ?? 3001);
assert.ok(Number.isInteger(port) && port > 0 && port <= 65535);
const baseURL = "http://127.0.0.1:" + port;
const {
  SUNRISE_PARENT_PASSWORD: password,
  SUNRISE_PARENT_EMAIL: identifier,
  SUNRISE_PARENT_CODE: schoolCode,
} = process.env;
assert.ok(password && identifier && schoolCode, "Load the local Sunrise demo account first.");
const browser = await chromium.launch({ args: ["--disable-gpu"] });
try {
  const context = await browser.newContext({
    baseURL,
    viewport: { width: 360, height: 800 },
    colorScheme: "dark",
    reducedMotion: "reduce",
  });
  const login = await context.request.post("/api/auth/login", {
    data: { identifier, password, schoolCode, context: "school", deviceType: "WEB" },
    timeout: 180000,
    maxRedirects: 0,
  });
  assert.equal(login.status(), 200, "Local demo login failed");
  const page = await context.newPage();
  page.setDefaultTimeout(45000);
  page.setDefaultNavigationTimeout(180000);
  await page.addInitScript(() => {
    localStorage.setItem("arclivo.portal.language", "hi");
    localStorage.setItem("theme", "dark");
  });
  try {
    await page.goto("/portal/parent", { waitUntil: "domcontentloaded" });
    await page.locator("#parent-main-content").waitFor();
    await page.waitForFunction(
      () =>
        document.documentElement.lang === "hi" &&
        document.documentElement.classList.contains("dark"),
    );
    for (const width of [1366, 320, 390, 360]) {
      await page.setViewportSize({ width, height: 800 });
      assert.ok(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        "Horizontal overflow at " + width,
      );
      assert.equal(
        await page.getByRole("button", { name: "", exact: true }).count(),
        0,
        "Unnamed button at " + width,
      );
    }
    await page.keyboard.press("Control+k");
    await page.getByRole("dialog").first().waitFor();
    await page.keyboard.press("Escape");
    const switcher = page.getByRole("button", { name: /बच्चा बदलें/ }).first();
    await switcher.waitFor();
    const before = await switcher.getAttribute("aria-label");
    await switcher.press("Enter");
    const other = page.locator('li button[aria-pressed="false"]:visible').first();
    await other.press("Enter");
    await page.waitForFunction(
      (prev) =>
        Array.from(document.querySelectorAll("button[aria-label]")).some(
          (el) => el.offsetWidth && el.ariaLabel?.includes("बच्चा बदलें") && el.ariaLabel !== prev,
        ),
      before,
    );
    const selected = await switcher.getAttribute("aria-label");
    assert.ok(selected && selected !== before);
    const restored = async () => {
      await switcher.waitFor();
      await page.waitForFunction(
        (label) =>
          Array.from(document.querySelectorAll("button[aria-label]")).some(
            (el) => el.offsetWidth && el.ariaLabel === label,
          ),
        selected,
      );
    };
    await page.reload({ waitUntil: "domcontentloaded" });
    await restored();
    console.log(
      "Hindi, dark mode, widths, button labels, keyboard navigation and child retention passed.",
    );
    const dev = await context.newCDPSession(page);
    assert.deepEqual((await dev.send("Page.getInstallabilityErrors")).installabilityErrors, []);
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    await context.setOffline(true);
    await page
      .getByText(/आप ऑफ़लाइन/)
      .first()
      .waitFor();
    await page.getByRole("button", { name: /अभिभावक प्रोफ़ाइल मेन्यू/ }).click();
    await page.getByRole("button", { name: "साइन आउट करें" }).click();
    await page.getByRole("alert").filter({ hasText: "साइन आउट नहीं हुआ" }).waitFor();
    assert.equal(new URL(page.url()).pathname, "/portal/parent");
    await page.reload({ waitUntil: "domcontentloaded" });
    const retry = page.getByRole("button", { name: "फिर कोशिश करें" });
    await retry.waitFor();
    await context.setOffline(false);
    await retry.click();
    await restored();
    console.log(
      "Installability, offline sign-out warning, fallback, retry and child restoration passed.",
    );
  } finally {
    await context.setOffline(false);
    await context.request.post("/api/auth/logout", { timeout: 60000, maxRedirects: 0 });
  }
} finally {
  await browser.close();
}
