import { expect, test, type Page } from "@playwright/test";

test.use({ serviceWorkers: "block" });

const workEmail = "person@example.invalid";
const password = "example-only-passphrase";
const challenge = "a".repeat(40);

function button(page: Page, name: string) {
  return page.getByRole("button", { name, exact: true });
}

test("school code is required and switching accounts clears credentials", async ({ page }) => {
  await page.route("**/api/auth/**", (route) => route.abort());
  await page.goto("/login");
  const code = page.getByLabel("School code");
  const secret = page.getByLabel("Password", { exact: true });
  await page.getByLabel("Username or email").fill("sample");
  await secret.fill(password);
  await button(page, "Sign in").click();
  await expect(code).toBeFocused();
  await code.fill("EXAMPLE");
  await button(page, "Show password").click();
  await expect(secret).toHaveAttribute("type", "text");
  await page.getByRole("radio", { name: "School" }).press("ArrowRight");
  await expect(page.getByLabel("Platform email")).toHaveValue("");
  await expect(secret).toHaveValue("");
  await expect(secret).toHaveAttribute("type", "password");
  await page.getByRole("radio", { name: "Platform" }).press("ArrowLeft");
  await expect(code).toHaveValue("EXAMPLE");
  await button(page, "Forgot password?").click();
  await expect(page.getByRole("link", { name: "School account help" })).toHaveAttribute(
    "href",
    "/help/account-invitation-and-password-recovery",
  );
  await button(page, "Back to sign in").click();
  await expect(code).toHaveValue("EXAMPLE");
});

test("school sign-in preserves the selected mobile module through verification", async ({
  page,
}) => {
  await page.route("**/api/auth/login", async (route) => {
    expect(route.request().postDataJSON()).toEqual({
      identifier: "sample",
      schoolCode: "EXAMPLE",
      password,
      context: "school",
      deviceType: "WEB",
    });
    await route.fulfill({
      status: 401,
      json: { requiresTwoFactor: true, challengeToken: challenge, emailCodeSent: true },
    });
  });
  await page.route("**/api/auth/two-factor", async (route) => {
    expect(route.request().postDataJSON()).toEqual({ challengeToken: challenge, code: "123456" });
    await route.fulfill({ json: { authenticated: true, session: { schoolId: "example" } } });
  });
  await page.route("**/school-portal?**", (route) =>
    route.fulfill({ contentType: "text/html", body: "<p>Destination</p>" }),
  );
  await page.goto("/login?schoolCode=EXAMPLE&portalModule=attendance");
  await page.getByLabel("Username or email").fill("sample");
  await page.getByLabel("Password", { exact: true }).fill(password);
  await button(page, "Sign in").click();
  await expect(page.getByText(/code from your email/)).toBeVisible();
  await page.getByLabel("Verification code").fill("123456");
  await button(page, "Verify").click();
  await expect(page).toHaveURL(/\/school-portal\?schoolCode=EXAMPLE&portalModule=attendance$/);
});

test("admin recovery uses the platform email and returns to the login form", async ({ page }) => {
  await page.route("**/api/auth/recovery/request", async (route) => {
    expect(route.request().postDataJSON()).toEqual({ context: "platform", email: workEmail });
    await route.fulfill({ json: { accepted: true } });
  });
  await page.route("**/api/auth/recovery/confirm", async (route) => {
    expect(route.request().postDataJSON()).toEqual({ token: challenge, newPassword: password });
    await route.fulfill({ json: { updated: true } });
  });
  await page.goto("/admin-login");
  await page.getByLabel("Work email").fill(workEmail);
  await button(page, "Forgot password?").click();
  await button(page, "Request recovery").click();
  await page.getByLabel("Recovery code", { exact: true }).fill(challenge);
  await page.getByLabel("New password", { exact: true }).fill(password);
  await button(page, "Update password").click();
  await expect(page.getByRole("status").filter({ hasText: "Password updated" })).toBeVisible();
  await expect(page.getByLabel("Password", { exact: true })).toHaveValue("");
});

test("partner can retry a sign-in error and return to the requested page", async ({ page }) => {
  let first = true;
  await page.route("**/api/auth/login", async (route) => {
    expect(route.request().postDataJSON()).toEqual({
      context: "platform",
      identifier: workEmail,
      password,
      deviceType: "WEB",
    });
    if (first) {
      first = false;
      return route.fulfill({ status: 401, json: { error: "Invalid authentication details" } });
    }
    return route.fulfill({ json: { authenticated: true } });
  });
  await page.route(
    (url) => url.pathname === "/partner/leads",
    (route) => route.fulfill({ contentType: "text/html", body: "<p>Destination</p>" }),
  );
  await page.goto("/partner/sign-in?next=/partner/leads");
  await page.getByLabel("Work email").fill(workEmail);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await button(page, "Sign in").click();
  await expect(page.locator("form").getByRole("alert")).toContainText("Check your email");
  await button(page, "Sign in").click();
  await expect(page).toHaveURL(/\/partner\/leads$/);
});

test("platform verification can be cancelled without keeping the password", async ({ page }) => {
  await page.route("**/api/auth/login", async (route) => {
    expect(route.request().postDataJSON()).toEqual({
      identifier: workEmail,
      password,
      context: "platform",
      deviceType: "WEB",
    });
    await route.fulfill({
      status: 401,
      json: { requiresTwoFactor: true, challengeToken: challenge, emailCodeSent: false },
    });
  });
  await page.goto("/login?schoolCode=EXAMPLE");
  await page.getByRole("radio", { name: "Platform" }).check();
  await page.getByLabel("Platform email").fill(workEmail);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await button(page, "Sign in").click();
  await expect(page.getByLabel("Verification code")).toBeFocused();
  await button(page, "Back to sign in").click();
  await expect(page.getByLabel("Platform email")).toHaveValue(workEmail);
  await expect(page.getByLabel("Password", { exact: true })).toHaveValue("");
});
