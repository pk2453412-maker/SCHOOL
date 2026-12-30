import { expect, test } from "@playwright/test";

for (const viewport of [
  { width: 1366, height: 768 },
  { width: 375, height: 667 },
]) {
  test(
    "Support guide roles, multilingual follow-ups and citations at " + viewport.width,
    async ({ page }) => {
      test.setTimeout(75000);
      await page.setViewportSize(viewport);
      const errors: string[] = [];
      const submissions: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      page.on("request", (request) => {
        if (
          request.url().includes("/visitor-tickets") ||
          request.url().includes("/dev/product-assistant/preview")
        )
          submissions.push(request.url());
      });
      await page.goto("/faq", { timeout: 45000 });
      const dialog = page.getByRole("dialog", { name: "Arclivo Product Guide" });
      await expect(async () => {
        if (!(await dialog.isVisible()))
          await page.getByRole("button", { name: "Product Guide" }).click();
        await expect(dialog).toBeVisible({ timeout: 1200 });
      }).toPass({ timeout: 12000 });
      const picker = dialog.getByRole("combobox");
      await expect(picker.locator("option")).toHaveCount(29);
      const ask = async (question: string) => {
        const field = dialog.getByRole("textbox");
        await field.fill(question);
        await field.press("Enter");
        await expect(dialog.getByRole("log").getByText(question, { exact: true })).toBeVisible();
      };
      await picker.selectOption("TEACHER");
      await dialog.getByRole("button", { name: "Mark attendance" }).click();
      await expect(dialog.getByText(/Open Attendance, choose today/)).toBeVisible();
      await ask("Teacher aur Class Teacher mein kya farak hai");
      await expect(dialog.getByText(/Class Teacher · Assigned/)).toBeVisible();
      await picker.selectOption("INVENTORY_CLERK");
      await ask("Stock transfer kar sakta hu?");
      await expect(dialog.getByText(/Default role mein ye action/)).toBeVisible();
      await dialog.getByRole("button", { name: "Clear chat" }).click();
      await expect(picker).toHaveValue("");
      await dialog.getByRole("button", { name: "हिन्दी" }).click();
      await picker.selectOption("LIBRARIAN");
      await dialog.getByRole("button", { name: "किताब जारी करें" }).click();
      await expect(dialog.getByText(/आईडी से सदस्य/)).toBeVisible();
      await expect(dialog).toBeInViewport({ ratio: 0.99 });
      expect(submissions).toEqual([]);
      await dialog
        .getByRole("link", { name: /Librarian/ })
        .last()
        .click();
      await expect(page).toHaveURL(/\/help\/role-guide#librarian$/, { timeout: 15000 });
      const role = page.locator("#librarian");
      await expect(role).toBeInViewport({ timeout: 15000 });
      await expect(
        page.getByRole("navigation", { name: "Roles", exact: true }).getByRole("link"),
      ).toHaveCount(28);
      const missing = await page
        .locator("main a[href^='#']")
        .evaluateAll(
          (links) =>
            links.filter((link) => !document.getElementById(link.getAttribute("href")!.slice(1)))
              .length,
        );
      expect(missing).toBe(0);
      expect(errors).toEqual([]);
    },
  );
}
