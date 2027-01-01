import { test, expect } from "@playwright/test";
import { initial } from "../../../apps/web/src/features/marketing/product-assistant/character/settings";

test.use({
  trace: "off",
  video: "off",
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
  launchOptions: { args: ["--enable-unsafe-swiftshader"] },
});
const settings = { ...initial, rotation: "smart-funny", outfit: 40, stunts: true };
test.beforeEach(async ({ page, baseURL }) => {
  test.skip(process.env.QA_CHARACTER !== "1", "Opt-in local character checks");
  expect(new URL(baseURL!).hostname).toMatch(/^(localhost|127\.0\.0\.1)$/);
  test.setTimeout(100000);
  await page.route("**/api/v1/public/support-character", (route) =>
    route.fulfill({ json: settings }),
  );
});

test("launcher and conversation reuse public model bytes and preserve a draft", async ({
  page,
}) => {
  const files: string[] = [];
  await page.route("**/piku-v1/*.glb", (r) => {
    files.push(r.request().url().split("/").pop()!);
    return r.continue();
  });
  await page.goto("/", { timeout: 60000, waitUntil: "domcontentloaded" });
  const launcher = page.locator("button:has([data-piku])").first();
  const panel = page.getByRole("dialog", { name: "Arclivo Product Guide" });
  await expect(launcher.locator("[data-piku=animated]")).toBeVisible({ timeout: 30000 });
  for (let i = 0; i < 3; i++) {
    await launcher.click();
    await expect(panel.locator("[data-piku=animated]")).toBeVisible({ timeout: 15000 });
    const input = panel.getByRole("textbox").first();
    if (i === 0) await input.fill("Arclivo help");
    await expect(input).toHaveValue("Arclivo help");
    await expect(panel.locator("[data-action=listen]")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(launcher.locator("[data-piku=animated]")).toBeVisible({ timeout: 15000 });
  }
  expect(files.sort()).toEqual(["crabby.glb", "outfit-fx.glb", "piku.glb"]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("a missing accessory falls back to Classic and retries on open", async ({ page }) => {
  await page.route("**/crabby.glb", (r) => r.abort(), { times: 1 });
  await page.goto("/", { timeout: 60000, waitUntil: "domcontentloaded" });
  const launcher = page.locator("button:has([data-piku])").first();
  await expect(launcher.locator('canvas[data-shown="1"]')).toBeVisible({ timeout: 30000 });
  await launcher.click();
  await expect(page.getByRole("dialog").locator('canvas[data-shown="40"]')).toBeVisible({
    timeout: 15000,
  });
});

for (const mode of ["pause", "hide", "reduce", "low-memory", "save-data"]) {
  test(mode + " avoids initial 3D downloads and keeps chat usable", async ({ page }) => {
    const files: string[] = [];
    page.on("request", (r) => {
      if (r.url().endsWith(".glb")) files.push(r.url());
    });
    if (mode === "reduce") await page.emulateMedia({ reducedMotion: "reduce" });
    await page.addInitScript((mode) => {
      if (mode === "pause" || mode === "hide") localStorage.setItem("support.motion", mode);
      if (mode === "low-memory") Object.defineProperty(navigator, "deviceMemory", { value: 1 });
      if (mode === "save-data")
        Object.defineProperty(navigator, "connection", { value: { saveData: true } });
    }, mode);
    const hydrated = page.waitForResponse("**/api/v1/public/support-character");
    await page.goto("/", { timeout: 60000, waitUntil: "domcontentloaded" });
    await hydrated;
    await page.getByRole("button", { name: "Product Guide", exact: true }).click();
    const panel = page.getByRole("dialog", { name: "Arclivo Product Guide" });
    await expect(
      panel.getByRole("button", {
        name: mode === "hide" ? "Show mascot" : mode === "pause" ? "Resume mascot" : "Pause mascot",
      }),
    ).toBeVisible({ timeout: 20000 });
    const field = panel.getByRole("textbox").first();
    await field.fill("What does Arclivo do?");
    await field.press("Enter");
    await expect(panel.getByRole("button", { name: "Helpful", exact: true })).toBeVisible();
    await expect(panel.locator("canvas")).toHaveCount(0);
    expect(files).toEqual([]);
  });
}

test("a failed base model still allows keyboard support", async ({ page }) => {
  await page.route("**/piku.glb", (r) => r.abort());
  const failed = page.waitForEvent("requestfailed", {
    predicate: (r) => r.url().endsWith("piku.glb"),
    timeout: 30000,
  });
  await page.goto("/", { timeout: 60000, waitUntil: "domcontentloaded" });
  await failed;
  const button = page.getByRole("button", { name: "Product Guide", exact: true });
  await expect(button.locator("canvas")).toHaveCount(0);
  await expect(button.locator("[data-piku=still] img")).toBeVisible();
  await button.press("Enter");
  const panel = page.getByRole("dialog", { name: "Arclivo Product Guide" });
  await expect(panel.getByRole("textbox").first()).toBeVisible();
});

test("drawing stops off screen and resumes when the launcher is visible", async ({ page }) => {
  await page.addInitScript(() => {
    const original = WebGL2RenderingContext.prototype.clear;
    WebGL2RenderingContext.prototype.clear = function (mask) {
      if (this.canvas instanceof HTMLCanvasElement && this.canvas.closest("[data-piku]")) {
        this.canvas.dataset.draws = String(Number(this.canvas.dataset.draws ?? 0) + 1);
      }
      original.call(this, mask);
    };
  });
  await page.goto("/", { timeout: 60000, waitUntil: "domcontentloaded" });
  const actor = page.locator("button [data-piku=animated]").first();
  await expect(actor).toBeVisible({ timeout: 30000 });
  const draws = async () => Number(await actor.locator("canvas").getAttribute("data-draws"));
  await expect.poll(draws).toBeGreaterThan(2);
  await actor.evaluate((el) => {
    el.style.transform = "translateX(-200vw)";
  });
  await expect(actor).not.toBeInViewport();
  await page.waitForTimeout(180);
  const stopped = await draws();
  await page.waitForTimeout(450);
  expect(await draws()).toEqual(stopped);
  await actor.evaluate((el) => {
    el.style.removeProperty("transform");
  });
  await expect.poll(draws).toBeGreaterThan(stopped);
});
