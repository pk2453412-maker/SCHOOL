import { expect, test } from "@playwright/test";

// Opt in only against the local fictional Sunrise fixture. Do not save login
// credentials or private responses in traces, screenshots or videos.
test.use({ trace: "off", screenshot: "off", video: "off" });
test("student attendance stays in the signed-in school view", async ({
  page,
  context,
  baseURL,
}) => {
  test.skip(process.env.QA_VERIFIED_DEMO !== "1", "Requires the local Sunrise demo");
  test.setTimeout(120000);
  const url = new URL(baseURL!);
  expect(["127.0.0.1", "localhost"]).toContain(url.hostname);
  const {
    SUNRISE_STUDENT_CODE: code,
    SUNRISE_STUDENT_EMAIL: email,
    SUNRISE_STUDENT_PASSWORD: password,
  } = process.env;
  if (!code || !email || !password)
    throw new Error("Provide the local Sunrise student demo account");
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto("/faq", { timeout: 45000 });
  const chat = page.getByRole("dialog", { name: "Arclivo Product Guide" });
  await expect(async () => {
    if (!(await chat.isVisible()))
      await page.getByRole("button", { name: "Product Guide" }).click();
    await expect(chat).toBeVisible({ timeout: 1200 });
  }).toPass({ timeout: 12000 });
  const field = chat.getByRole("textbox");
  await field.fill("Show my attendance");
  await field.press("Enter");
  await chat.getByRole("button", { name: "Find school", exact: true }).click();
  await chat.getByRole("textbox").fill("sunrise-demo.example.com");
  await chat.getByRole("button", { name: "Search", exact: true }).click();
  await chat.getByText("sunrise-demo.example.com", { exact: true }).click();
  if (await chat.getByText("School-wide information").isVisible())
    await chat.getByText("School-wide information").click();
  const [tab] = await Promise.all([
    context.waitForEvent("page"),
    chat.getByRole("link", { name: /Open secure view/ }).click(),
  ]);
  await tab.waitForLoadState("domcontentloaded", { timeout: 45000 });
  const portal = new URL(tab.url());
  expect(portal.origin).toBe("http://localhost:" + url.port);
  expect(portal.pathname).toBe("/verified-support");
  expect([...portal.searchParams.keys()].sort()).toEqual(["language", "ref", "site", "topic"]);
  const school = tab.locator('input[name="schoolCode"]');
  await school.fill(code);
  await tab.locator('input[name="identifier"]').fill(email);
  await tab.locator('input[name="password"]').fill(password);
  await tab.locator('button[type="submit"]').click();
  try {
    await tab.getByText("Check my access").click({ timeout: 30000 });
    await expect(tab.getByText("Select a record to check")).toBeVisible({ timeout: 15000 });
    await tab.locator("section button").first().click();
    await expect(tab.getByText(/Finalized days/)).toBeVisible({ timeout: 15000 });
    await expect(page).toHaveURL(/\/faq$/);
    await expect(page.locator("body")).not.toContainText("Finalized days");
    expect(
      await tab.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
    await tab.evaluate(() => window.dispatchEvent(new Event("pagehide")));
    await expect(tab.getByText(/Finalized days/)).toHaveCount(0);
    await tab.getByText("Sign out", { exact: true }).click();
    await expect(school).toBeVisible({ timeout: 15000 });
  } finally {
    await context.request.post(portal.origin + "/api/auth/logout");
  }
});
