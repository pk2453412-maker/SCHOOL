import { test, expect } from "@playwright/test";
import { createRequire } from "node:module";
import path from "node:path";

test.use({ trace: "off", video: "off", launchOptions: { args: ["--enable-unsafe-swiftshader"] } });
const api = "/api/v1/platform/support/character";
const read = "/api/v1/public/support-character";
const studio = "/admin/support/character-studio";
const origin = "http://127.0.0.1:3001";
test.beforeEach(({ baseURL }) => {
  test.skip(process.env.QA_CHARACTER !== "1", "Local demo integration");
  expect(baseURL).toBe(origin);
  test.setTimeout(180000);
});

test("visitor can pause and hide Piku without losing support", async ({ page, context }) => {
  const data = await (await context.request.get(read)).json();
  expect(data).not.toHaveProperty("history");
  expect(
    (
      await context.request.post(api, {
        headers: { origin },
        data: { version: 0, action: "publish", settings: data },
      })
    ).status(),
  ).toBe(401);
  await page.setViewportSize({ width: 375, height: 810 });
  await page.goto("/", { timeout: 85000 });
  await page.locator("button:has([data-piku=animated])").first().click({ timeout: 35000 });
  const dialog = page.getByRole("dialog", { name: "Arclivo Product Guide" });
  await expect(dialog.locator("[data-piku=animated]")).toBeVisible({ timeout: 15000 });
  await dialog.getByRole("textbox").first().fill("my school");
  await expect(dialog.locator("[data-reaction=typing]")).toBeVisible();
  await dialog.getByRole("button", { name: "Pause mascot" }).click();
  await dialog.getByRole("button", { name: "Resume mascot" }).click();
  await dialog.getByRole("button", { name: "Hide mascot" }).click();
  await page.getByRole("button", { name: "Show mascot" }).click();
  await expect(dialog.getByRole("textbox").first()).toHaveValue("my school");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(dialog.locator("[data-piku=still]")).toBeVisible();
  await page.reload();
  await expect(page.locator("[data-piku=still]").first()).toBeVisible({ timeout: 15000 });
  await page.route("**/piku-v1/*.glb", (route) => route.abort());
  const failed = page.waitForEvent("requestfailed", {
    predicate: (r) => r.url().endsWith("piku.glb"),
    timeout: 15000,
  });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await failed;
  await expect(page.locator("[data-piku] canvas")).toHaveCount(0);
  await expect(page.locator("[data-piku=still] img").first()).toBeVisible({ timeout: 15000 });
  await page.addInitScript(() => Object.defineProperty(navigator, "deviceMemory", { value: 1 }));
  await page.unroute("**/piku-v1/*.glb");
  await page.reload();
  await expect(page.locator("[data-piku=still] img").first()).toBeVisible({ timeout: 15000 });
  await page.locator("button:has([data-piku])").first().focus();
  await page.keyboard.press("Enter");
  await expect(dialog.getByRole("textbox").first()).toBeVisible();
  expect(
    await page.evaluate(() =>
      performance.getEntriesByType("resource").some((r) => r.name.endsWith(".glb")),
    ),
  ).toBe(false);
});

test("verified Super Admin can publish and restore a character release", async ({
  page,
  context,
}) => {
  const {
    PLATFORM_SUPER_ADMIN_DEMO_EMAIL: identifier,
    PLATFORM_SUPER_ADMIN_DEMO_PASSWORD: password,
    PLATFORM_SUPER_ADMIN_DEMO_TOTP_SECRET: secret,
  } = process.env;
  if (!identifier?.endsWith("@arclivo.invalid") || !password || !secret)
    throw Error("Missing isolated Super Admin fixture");
  const { TOTP } = createRequire(path.resolve("packages/auth/package.json"))("otpauth");
  const login = await context.request.post("/api/auth/login", {
    data: { context: "platform", identifier, password, deviceType: "WEB" },
    timeout: 60000,
  });
  expect(login.status()).toBe(401);
  const { challengeToken } = await login.json();
  if (!challengeToken) throw Error("Missing second factor challenge");
  const auth = await context.request.post("/api/auth/two-factor", {
    data: { challengeToken, code: new TOTP({ secret }).generate() },
    timeout: 30000,
  });
  expect(auth.status()).toBe(200);
  const original = await (await context.request.get(read)).json();
  let restore: number | undefined;
  try {
    await page.setViewportSize({ width: 1500, height: 1000 });
    await page.goto(studio, { timeout: 70000 });
    await expect(page.getByRole("heading", { name: "Character Studio" })).toBeVisible({
      timeout: 30000,
    });
    await expect(page.locator("section [data-piku=animated]").first()).toBeVisible({
      timeout: 30000,
    });
    await expect(page.locator("button [data-piku=animated]").first()).toBeVisible({
      timeout: 30000,
    });
    await page.waitForTimeout(550);
    await page.screenshot({ path: "outputs/piku5/Studio.png", fullPage: true });
    const button = (name: string) => page.getByRole("button", { name, exact: true }).first();
    const filter = page.getByLabel("Filter characters");
    await filter.selectOption("funny");
    await button("Clacky Crab").click();
    await expect(page.locator('section [data-outfit="40"][data-action="clack"]')).toBeVisible();
    await filter.selectOption("all");
    await button("Motion").click();
    await page.getByLabel("Change outfit").selectOption("15");
    await expect(page.getByLabel("Play stunts while idle")).toBeChecked();
    await button("Discard").click();
    await page.getByLabel("Preview animation").selectOption("flip");
    await button("Release").click();
    await page.getByLabel("Override the wardrobe", { exact: false }).check();
    await page.getByLabel("Override the wardrobe", { exact: false }).uncheck();
    await button("Looks").click();
    await button(original.outfit === 4 ? "Classic" : "Graduate").click();
    await button("Mobile preview").click();
    await page.setViewportSize({ width: 375, height: 812 });
    await page.screenshot({ path: "outputs/piku5/Studio375.png", fullPage: true });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.setViewportSize({ width: 1500, height: 1000 });
    const release = async () => {
      const [res] = await Promise.all([
        page.waitForResponse((r) => r.url().endsWith(api), { timeout: 30000 }),
        button("Confirm release").click(),
      ]);
      expect(res.status()).toBe(200);
      return res.json();
    };
    await button("Publish").click();
    const next = await release();
    restore = next.version - 1;
    expect((await (await context.request.get(read)).json()).outfit).toBe(next.settings.outfit);
    expect(
      (
        await context.request.post(api, {
          headers: { origin },
          data: { action: "publish", version: restore, settings: original },
        })
      ).status(),
    ).toBe(409);
    expect(
      (
        await context.request.post(api, {
          headers: { origin },
          data: {
            action: "publish",
            version: next.version,
            settings: { ...original, model: "unapproved" },
          },
        })
      ).status(),
    ).toBe(400);
    await button("History").click();
    await button(restore ? "Restore version " + restore : "Restore defaults").click();
    const prior = await release();
    restore = undefined;
    expect(prior.settings).toEqual(original);
    expect(prior.history[0].reason).toMatch(/Restored/);
    await page.getByRole("button", { name: "Arclivo support", exact: true }).first().click();
    await expect(
      page.getByRole("dialog", { name: "Arclivo support" }).locator("[data-piku]"),
    ).toBeVisible();
  } finally {
    if (restore !== undefined)
      await context.request.post(api, {
        headers: { origin },
        data: { action: "rollback", version: restore + 1, target: restore },
      });
    await context.request.post("/api/auth/logout");
  }
});

test("school owner can use the mascot but cannot edit the platform", async ({ page, context }) => {
  const {
    SUNRISE_SCHOOL_OWNER_CODE: schoolCode,
    SUNRISE_SCHOOL_OWNER_EMAIL: identifier,
    SUNRISE_SCHOOL_OWNER_PASSWORD: password,
  } = process.env;
  if (!schoolCode || !identifier || !password) throw Error("Missing local owner fixture");
  const r = await context.request.post("/api/auth/login", {
    data: { context: "school", schoolCode, identifier, password, deviceType: "WEB" },
  });
  expect(r.ok()).toBe(true);
  try {
    const settings = await (await context.request.get(read)).json();
    expect(
      (
        await context.request.post(api, {
          headers: { origin },
          data: { action: "publish", version: 0, settings },
        })
      ).status(),
    ).toBe(401);
    await page.goto("/portal/support", { timeout: 70000 });
    await page
      .getByRole("button", { name: "Arclivo support", exact: true })
      .first()
      .click({ timeout: 30000 });
    await expect(
      page.getByRole("dialog", { name: "Arclivo support" }).locator("[data-piku]"),
    ).toBeVisible({ timeout: 20000 });
  } finally {
    await context.request.post("/api/auth/logout");
  }
});
