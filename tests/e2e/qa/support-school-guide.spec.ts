import { expect, test } from "@playwright/test";

for (const width of [1366, 375]) {
  test("Public school and campus selection at " + width, async ({ page }) => {
    test.setTimeout(85000);
    // Allow the first Next.js development request to compile the route within the widget's 12s deadline.
    const lookup = expect.configure({ timeout: 12000 });
    await page.setViewportSize({ width, height: width === 375 ? 667 : 768 });
    const requests: string[] = [];
    const schools = ["Delhi", "Noida"].map((address, i) => ({
      name: "Lotus Academy",
      address,
      hostname: address.toLowerCase() + ".arclivo.test",
      ref: String(i).repeat(24),
      branches: [{ key: "a".repeat(24), name: "East", address: address + " East" }],
    }));
    if (process.env.QA_SCHOOL_GUIDE_PILOT !== "1") {
      await page.route("**/api/v1/public/school-guide?*", async (route) => {
        const q = new URL(route.request().url()).searchParams;
        if (q.has("q")) return route.fulfill({ json: schools });
        const school = schools.find((s) => s.hostname === q.get("site") && s.ref === q.get("ref"));
        if (!school) return route.fulfill({ status: 404 });
        const branch = q.has("branch");
        if (q.get("topic") === "fees")
          return route.fulfill({
            json: {
              school,
              path: "/fee-structure",
              fees: [
                {
                  session: "2027-28",
                  grade: "Class 1",
                  category: "Tuition",
                  amount: branch ? "INR 2500.50" : "INR 2000.00",
                  frequency: "Monthly",
                },
              ],
            },
          });
        return route.fulfill({
          json: {
            school,
            path: "/",
            contact: {
              email: (branch ? "east-" : "") + school.address.toLowerCase() + "@example.test",
            },
          },
        });
      });
    }
    page.on("request", (r) => {
      if (r.url().includes("/api/v1/public/school-guide")) requests.push(r.url());
    });
    await page.goto("/faq", { timeout: 45000 });
    const chat = page.getByRole("dialog", { name: "Arclivo Product Guide" });
    await expect(async () => {
      if (!(await chat.isVisible()))
        await page.getByRole("button", { name: "Product Guide" }).click();
      await expect(chat).toBeVisible({ timeout: 1200 });
    }).toPass({ timeout: 12000 });
    const choose = async (city: string, branch: boolean) => {
      await chat.getByRole("button", { name: "Find school" }).click();
      await chat.getByRole("textbox").fill("Lotus");
      await chat.getByRole("button", { name: "Search", exact: true }).click();
      await lookup(chat.getByRole("button", { name: /Lotus Academy/ })).toHaveCount(2);
      await chat.getByRole("button", { name: new RegExp(city, "i") }).click();
      await chat.getByRole("button", { name: branch ? /East/ : /School-wide information/ }).click();
    };
    await choose("Delhi", true);
    await chat.getByRole("button", { name: "School contact" }).click();
    await lookup(chat.getByRole("log")).toContainText("east-delhi@example.test");
    const input = chat.getByRole("textbox");
    await input.fill("Class 1 ki fees kitni hai?");
    await input.press("Enter");
    await lookup(chat.getByRole("log")).toContainText("INR 2500.50");
    await expect(chat.locator('a[href="https://delhi.arclivo.test/fee-structure"]')).toBeVisible();
    await chat.getByRole("button", { name: /Lotus Academy/ }).click();
    await choose("Noida", false);
    await expect(chat.getByRole("log")).toBeEmpty();
    await chat.getByRole("button", { name: "School contact" }).click();
    await lookup(chat.getByRole("log")).toContainText("noida@example.test");
    await expect(chat.getByRole("log")).not.toContainText("delhi");
    await expect(chat).toBeInViewport({ ratio: 0.99 });
    await chat.getByRole("button", { name: "Clear chat" }).click();
    await expect(chat.getByRole("button", { name: "Find school" })).toBeVisible();
    expect(requests).toHaveLength(5);
    for (const url of requests)
      expect(
        [...new URL(url).searchParams.keys()].every((k) =>
          ["site", "ref", "branch", "q", "topic"].includes(k),
        ),
      ).toBe(true);
  });
}
