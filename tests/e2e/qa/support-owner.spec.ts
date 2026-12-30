import { expect, test } from "@playwright/test";

test("school owner summaries, public controls and editable ticket previews", async ({
  page,
  context,
  baseURL,
}) => {
  test.skip(process.env.QA_OWNER_DEMO !== "1", "Requires the isolated Sunrise owner fixture");
  test.setTimeout(120000);
  expect(new URL(baseURL!).origin).toBe("http://127.0.0.1:3001");
  const {
    SUNRISE_SCHOOL_OWNER_CODE: schoolCode,
    SUNRISE_SCHOOL_OWNER_EMAIL: identifier,
    SUNRISE_SCHOOL_OWNER_PASSWORD: password,
  } = process.env;
  if (!schoolCode || !identifier || !password)
    throw new Error("Provide the QA school owner fixture");
  await page.setViewportSize({ width: 360, height: 695 });
  const login = await context.request.post("/api/auth/login", {
    data: { context: "school", schoolCode, identifier, password, deviceType: "WEB" },
  });
  expect(login.ok()).toBeTruthy();
  const actions: string[] = [];
  await page.route("**/owner-assistant", (route) => {
    const action = route.request().postDataJSON().action;
    actions.push(action);
    return action === "confirm" ? route.abort() : route.continue();
  });
  try {
    await page.goto("/portal/support");
    const panel = page.getByRole("dialog", { name: "Arclivo support" });
    const click = (name: string) => panel.getByRole("button", { name, exact: true }).click();
    await page.getByRole("button", { name: "Arclivo support", exact: true }).first().click();
    await expect(panel).toBeVisible();
    await panel.getByRole("textbox").fill("Aaj kitni fees collect hui?");
    await panel.getByRole("textbox").press("Enter");
    await expect(panel.getByText("Verified payments")).toBeVisible({ timeout: 30000 });
    await click("← Chat par lautein");
    await click("English");
    for (const [label, result] of [
      ["Today’s attendance", "Final daily marks"],
      ["Active staff", "Teachers"],
      ["School subscription", "Whole school"],
      ["Storage usage", "Available"],
    ] as const) {
      await click("Owner tools");
      await click(label);
      await expect(panel.getByText(result, { exact: true })).toBeVisible({ timeout: 15000 });
      await expect(panel.getByText(/Checked ·/)).toBeVisible();
      expect(await panel.evaluate((node) => node.scrollWidth <= node.clientWidth)).toBeTruthy();
    }
    await click("Draft a ticket");
    await expect(panel.getByLabel("Subject")).toHaveValue("Storage usage");
    await panel.getByRole("combobox").selectOption({ index: 1 });
    await panel.getByLabel("Subject").fill("QA preview only");
    await click("Review changes");
    await expect(panel.getByText("Confirm and send")).toBeVisible();
    await click("Edit");
    await expect(panel.getByLabel("Subject")).toHaveValue("QA preview only");
    await click("Owner tools");
    await click("Public bot settings");
    await panel.getByRole("checkbox").first().click();
    await click("Review changes");
    await expect(panel.getByText("Confirm and save")).toBeVisible();
    await page.evaluate(() => window.dispatchEvent(new Event("pagehide")));
    await expect(panel.getByRole("textbox")).toBeVisible();
    await panel.getByRole("textbox").fill("HTTP 403");
    await panel.getByRole("textbox").press("Enter");
    await panel.getByLabel("I checked my school and role").check();
    await click("Get support");
    await click("Use issue summary");
    await expect(panel.getByLabel("Subject")).toHaveValue(/403/);
    await expect(panel.locator("textarea")).toHaveValue(/I checked my school and role/);
    expect(actions.filter((a) => a === "review")).toHaveLength(2);
    expect(actions).not.toContain("confirm");
  } finally {
    await context.request.post("/api/auth/logout");
  }
});
