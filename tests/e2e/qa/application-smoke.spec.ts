import { expect, test } from "@playwright/test";

test("[SMOKE-HOME-001] public homepage returns a document and renders its shell", async ({ page }) => {
  const pageErrors: string[] = [];
  const unexpectedRequests: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  page.on("requestfailed", (request) => {
    if (request.failure()?.errorText !== "net::ERR_ABORTED") {
      unexpectedRequests.push(request.url());
    }
  });

  const response = await page.goto("/");
  expect(response?.status()).toBe(200);
  await expect(page.locator("body")).not.toBeEmpty();
  expect(await page.title()).not.toBe("");
  expect(pageErrors).toEqual([]);
  expect(unexpectedRequests).toEqual([]);
});

test("[SMOKE-LOGIN-001] PWA sign-in preserves only the school code", async ({ page }) => {
  await page.goto("/login?schoolCode=GVPS001&unrelated=discarded");
  await expect(page).toHaveURL(/\/login\?schoolCode=GVPS001$/);
  await expect(page.getByLabel("School code")).toHaveValue("GVPS001");

  await page.goto("/login?schoolCode=GVPS001&schoolCode=SIS002");
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByLabel("School code")).toHaveValue("");
});
