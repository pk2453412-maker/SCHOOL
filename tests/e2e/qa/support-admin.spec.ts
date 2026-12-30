import { expect, test } from "@playwright/test";
import { createRequire } from "node:module";
import path from "node:path";

test("local Super Admin can review queues, grants, articles, reports and daily limits", async ({
  page,
  context,
  baseURL,
}) => {
  test.skip(process.env.QA_ADMIN_GUIDE !== "1", "Requires local demo data");
  test.setTimeout(160000);
  const origin = new URL(baseURL!).origin;
  expect(origin).toBe("http://127.0.0.1:3001");
  const {
    PLATFORM_SUPER_ADMIN_DEMO_EMAIL: identifier,
    PLATFORM_SUPER_ADMIN_DEMO_PASSWORD: password,
    PLATFORM_SUPER_ADMIN_DEMO_TOTP_SECRET: secret,
  } = process.env;
  if (!identifier?.endsWith("@arclivo.invalid") || !password || !secret)
    throw new Error("Provide the isolated Super Admin fixture");
  const { TOTP } = createRequire(path.resolve("packages/auth/package.json"))("otpauth");
  const login = await context.request.post("/api/auth/login", {
    data: { context: "platform", identifier, password, deviceType: "WEB" },
    timeout: 60000,
  });
  expect(login.status()).toBe(401);
  const { challengeToken } = await login.json();
  if (!challengeToken) throw new Error("Expected two-factor verification");
  const auth = await context.request.post("/api/auth/two-factor", {
    data: { challengeToken, code: new TOTP({ secret }).generate() },
    timeout: 30000,
  });
  expect(auth.status()).toBe(200);
  const actions: string[] = [];
  try {
    await page.route("**/platform/support/assistant", (route) => {
      const action = route.request().postDataJSON().action;
      actions.push(action);
      return action === "confirm" ? route.abort() : route.continue();
    });
    await page.setViewportSize({ width: 375, height: 700 });
    await page.goto("/admin/support/inbox", { timeout: 65000 });
    await page
      .getByRole("button", { name: "Arclivo support", exact: true })
      .first()
      .click({ timeout: 30000 });
    const panel = page.getByRole("dialog", { name: "Arclivo support" });
    const click = (name: string) =>
      panel.getByRole("button", { name, exact: true }).click({ timeout: 15000 });
    await expect(panel.getByRole("textbox")).toBeVisible({ timeout: 15000 });
    await panel.getByRole("textbox").fill("Show support queue");
    await panel.getByRole("textbox").press("Enter");
    await expect(panel.getByText("Open school tickets")).toBeVisible({ timeout: 30000 });
    for (const topic of [
      "School questions",
      "Visitor questions",
      "Investigation access",
      "Review articles",
      "Quality report",
      "Daily limits",
    ]) {
      await click("Admin tools");
      const [response] = await Promise.all([
        page.waitForResponse((r) => r.url().endsWith("/platform/support/assistant")),
        click(topic),
      ]);
      expect(response.status(), topic).toBe(200);
      await expect(panel.getByText(/Checked ·/)).toBeVisible();
      expect(await panel.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    }
    await click("Review");
    await expect(panel.getByText("Confirm change")).toBeVisible();
    await click("Edit");
    await page.keyboard.press("Escape");
    await expect(panel).toHaveCount(0);
    expect(actions).toContain("review");
    expect(actions).not.toContain("confirm");
  } finally {
    await context.request.post("/api/auth/logout");
  }
});
