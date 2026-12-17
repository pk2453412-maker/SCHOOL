import { expect, test } from "@playwright/test";

test("[QA-PLAYWRIGHT-001] Chromium opens an isolated in-memory page", async ({ page }) => {
  await page.goto("data:text/html,<main><h1>Arclivo QA browser check</h1></main>");
  await expect(page.getByRole("heading", { name: "Arclivo QA browser check" })).toBeVisible();
});
