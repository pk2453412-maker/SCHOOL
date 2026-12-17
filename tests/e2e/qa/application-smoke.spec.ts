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
