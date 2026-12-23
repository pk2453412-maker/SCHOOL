import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash, createHmac, randomBytes } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { parseEnv } from "node:util";
import { chromium, expect } from "@playwright/test";
import { validateQaEnvironment, verifyPostgresIsolation, workspaceRoot } from "./core.mjs";

const schools = [
  {
    name: "Green Valley Public School",
    code: "GVPS001",
    slug: "green-valley-public-school",
    primary: "#166534",
    secondary: "#15803D",
  },
  {
    name: "Sunrise International School",
    code: "SIS002",
    slug: "sunrise-international-school",
    primary: "#1E40AF",
    secondary: "#2563EB",
  },
  {
    name: "Royal Academy School",
    code: "RAS003",
    slug: "royal-academy-school",
    primary: "#6B21A8",
    secondary: "#7E22CE",
  },
];

const env = process.env;
const config = validateQaEnvironment(env, { requireDatabase: true, requireApplication: true });
assert(config.safe, config.errors.join(" "));
const database = await verifyPostgresIsolation(env);
assert(database.safe, database.errors?.join(" "));
const administrator = {
  email: env.PLATFORM_SUPER_ADMIN_DEMO_EMAIL,
  password: env.PLATFORM_SUPER_ADMIN_DEMO_PASSWORD,
  totpSecret: env.PLATFORM_SUPER_ADMIN_DEMO_TOTP_SECRET,
};
assert(administrator.email?.endsWith("@arclivo.invalid"));
assert(
  administrator.password && administrator.totpSecret,
  "Fictional Super Admin credentials are required.",
);

const origin = new URL(env.QA_APP_ORIGIN).origin;
const challenge = randomBytes(32).toString("hex");
const ready = await fetch(`${origin}/api/qa/mobile-ready?challenge=${challenge}`, {
  redirect: "error",
});
assert.equal(ready.status, 200);
assert.equal(
  (await ready.json()).proof,
  createHmac("sha256", env.QA_AUTH_SECRET).update(`mobile-qa:${challenge}`).digest("hex"),
);

const out = resolve(workspaceRoot, "artifacts/qa/phase-15/onboarding");
await mkdir(out, { recursive: true });
const authRequire = createRequire(resolve(workspaceRoot, "packages/auth/package.json"));
const { TOTP } = authRequire("otpauth");
const databaseRequire = createRequire(resolve(workspaceRoot, "packages/database/package.json"));
const { Client } = databaseRequire("pg");
const bootstrap = new URL(env.QA_DATABASE_URL);
assert.equal(bootstrap.hostname, "127.0.0.1");
assert.equal(bootstrap.pathname, "/arclivo_qa");
assert(env.QA_POSTGRES_BOOTSTRAP_PASSWORD);
bootstrap.username = "arclivo_qa_bootstrap";
bootstrap.password = env.QA_POSTGRES_BOOTSTRAP_PASSWORD;
const db = new Client({ connectionString: bootstrap.href, connectionTimeoutMillis: 5000 });
db.on("error", (error) =>
  console.error(`QA database connection interrupted (${error.code ?? "unknown"}).`),
);
await db.connect();
const browser = await chromium.launch(
  env.QA_BROWSER_CHANNEL === "chrome" ? { channel: "chrome" } : {},
);
const scenarios = [];

try {
  const {
    rows: [identity],
  } = await db.query(
    "SELECT marker, instance_id FROM qa_control.environment_marker WHERE marker_name = 'environment'",
  );
  assert.equal(identity?.marker, database.marker);
  assert.equal(identity?.instance_id, env.QA_DATABASE_INSTANCE_ID);

  const page = await browser.newPage({ baseURL: origin, viewport: { width: 1280, height: 900 } });
  page.setDefaultTimeout(120_000);
  await page.route("**/*", (route) =>
    new URL(route.request().url()).origin === origin ? route.continue() : route.abort(),
  );
  await page.goto("/login");
  await page.waitForLoadState("networkidle");
  await expect(async () => {
    await page.getByRole("radio", { name: "Platform" }).click();
    await expect(page.getByLabel("Platform email")).toBeVisible({ timeout: 1_000 });
  }).toPass({ timeout: 30_000 });
  await page.getByLabel("Platform email").fill(administrator.email);
  await page.getByLabel("Password", { exact: true }).fill(administrator.password);
  const loginResponse = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === "/api/auth/login" &&
      response.request().method() === "POST",
  );
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  const login = await loginResponse;
  if ((await login.json()).requiresTwoFactor) {
    await page
      .getByLabel("Verification code")
      .fill(new TOTP({ secret: administrator.totpSecret }).generate());
    await page.getByRole("button", { name: "Verify", exact: true }).click();
  } else {
    assert.fail(
      `Super Admin sign-in did not request two-factor verification (HTTP ${login.status()}).`,
    );
  }
  await page.waitForURL((url) => url.pathname.startsWith("/admin"));

  for (const school of schools) {
    const existing = await db.query("SELECT id FROM schools WHERE school_code = $1", [school.code]);
    if (existing.rowCount) {
      await page.goto(`/admin/schools/${existing.rows[0].id}`, { waitUntil: "domcontentloaded" });
      await expect(
        page.getByRole("heading", { name: school.name, exact: true }).first(),
      ).toBeVisible();
      scenarios.push({
        ...school,
        schoolId: existing.rows[0].id,
        status: "EXISTING_RECORD_VERIFIED",
      });
      continue;
    }

    await page.goto("/admin/schools/new", { waitUntil: "domcontentloaded" });
    const identityField = page.locator('input[name="name"]');
    try {
      await identityField.waitFor({ state: "visible", timeout: 25_000 });
    } catch (error) {
      await page.screenshot({
        path: resolve(out, `${school.code}-wizard-blocked.png`),
        fullPage: true,
      });
      console.error(
        `Wizard heading for ${school.code}: ${(await page.getByRole("heading").allTextContents()).join(" / ")}`,
      );
      throw error;
    }
    const fill = (name, value) => page.locator(`input[name="${name}"]`).fill(value);
    const next = async (step) => {
      await page.getByRole("button", { name: "Continue", exact: true }).click();
      await expect(page.getByText(`Step ${step} of 6`, { exact: true })).toBeVisible({
        timeout: 15_000,
      });
    };
    await page.waitForLoadState("networkidle");
    await fill("name", school.name);
    await fill("legalName", school.name);
    await fill("schoolCode", school.code);
    await fill("slug", school.slug);
    await next(2);
    await fill("email", `office@${school.slug}.invalid`);
    await fill("addressLine1", "10 Fictional Campus Lane");
    await fill("city", "Patna");
    await fill("stateProvince", "Bihar");
    await fill("postalCode", "800001");
    await next(3);
    await fill("tagline", "Learn and grow");
    await fill("primaryColor", school.primary);
    await fill("secondaryColor", school.secondary);
    await next(4);
    await fill("branchName", "Main Campus");
    await fill("branchCode", "MAIN");
    await fill("additionalBranchName", "East Campus");
    await fill("additionalBranchCode", "EAST");
    await next(5);
    await fill("sessionName", "2026–2027");
    await fill("sessionCode", "2026-27");
    await fill("startDate", "2026-04-01");
    await fill("endDate", "2027-03-31");
    await next(6);

    const creation = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === "/api/platform/schools" &&
        response.request().method() === "POST",
    );
    await page.getByRole("button", { name: "Create school", exact: true }).click();
    const created = await creation;
    assert.equal(
      created.status(),
      201,
      `School creation returned HTTP ${created.status()} for ${school.code}`,
    );
    const { data } = await created.json();
    assert.equal(data.schoolCode, school.code);
    await expect(page.getByRole("heading", { name: "School created" })).toBeVisible();
    await page.screenshot({ path: resolve(out, `${school.code}-created.png`), fullPage: true });
    const {
      rows: [persisted],
    } = await db.query(
      `SELECT s.id, s.name, s.slug, s.status, (SELECT COUNT(*) FROM branches WHERE school_id = s.id)::int AS branches,
         (SELECT COUNT(*) FROM academic_sessions WHERE school_id = s.id AND is_current)::int AS sessions
       FROM schools s WHERE s.school_code = $1`,
      [school.code],
    );
    assert.deepEqual(persisted, {
      id: data.schoolId,
      name: school.name,
      slug: school.slug,
      status: "PENDING",
      branches: 2,
      sessions: 1,
    });
    scenarios.push({
      ...school,
      schoolId: data.schoolId,
      status: "CREATED_VIA_UI",
      branches: persisted.branches,
      currentSessions: persisted.sessions,
    });
    console.log(`Created and verified ${school.code}`);
  }

  if (process.argv.includes("--white-label-fixtures")) {
    await writeFile(
      resolve(out, "school-identities.json"),
      JSON.stringify(scenarios, null, 2) + "\n",
    );
    const platformCookies = await page.context().cookies();
    const widths = [
      320, 360, 375, 390, 393, 412, 414, 428, 480, 600, 768, 820, 1024, 1280, 1366, 1440, 1920,
    ];
    const apps = [];
    const failures = [];
    for (const school of scenarios) {
      try {
        const owner = spawnSync(
          process.execPath,
          ["--conditions=react-server", "--import", "tsx", "scripts/create-demo-school-admin.ts"],
          {
            cwd: resolve(workspaceRoot, "packages/auth"),
            env: {
              ...env,
              NODE_ENV: "development",
              ALLOW_DEVELOPMENT_SEED: "true",
              DATABASE_URL: env.QA_DATABASE_URL,
              POSTGRES_USER: "arclivo_qa_bootstrap",
              POSTGRES_PASSWORD: env.QA_POSTGRES_BOOTSTRAP_PASSWORD,
              DEMO_SCHOOL_CODE: school.code,
              DEMO_SCHOOL_ADMIN_EMAIL: `owner@${school.slug}.invalid`,
              DEMO_SCHOOL_ADMIN_USERNAME: `owner-${school.code.toLowerCase()}`,
            },
            windowsHide: true,
          },
        );
        assert.equal(owner.status, 0, `Could not create QA-only school owner for ${school.code}`);
        // Activate isolated distribution fixtures independently of the UI creation check.
        await db.query(
          "UPDATE schools SET status = 'ACTIVE', updated_at = now() WHERE id = $1 AND school_code = $2",
          [school.schoolId, school.code],
        );
        await db.query(
          `INSERT INTO school_feature_overrides (id, school_id, feature_id, enabled, reason, updated_at)
        SELECT gen_random_uuid(), $1, id, true, 'Phase 15 QA fixture', now() FROM feature_definitions WHERE key = 'mobile-app'
        ON CONFLICT (school_id, feature_id) DO UPDATE SET enabled = true, updated_at = now()`,
          [school.schoolId],
        );

        const {
          rows: [existing],
        } = await db.query("SELECT id FROM school_applications WHERE school_id = $1", [
          school.schoolId,
        ]);
        let applicationId = existing?.id;
        if (!applicationId) {
          const create = await page.request.post("/api/v1/platform/mobile-apps", {
            data: {
              schoolId: school.schoolId,
              applicationName: school.name,
              shortName: school.code,
              applicationVersion: "1.0.0",
              primaryColor: school.primary,
              secondaryColor: school.secondary,
              backgroundColor: "#FFFFFF",
              darkThemeEnabled: true,
              features: [],
            },
          });
          const payload = await create.json();
          assert.equal(
            create.status(),
            201,
            `Create app ${school.code}: ${payload.error?.message ?? create.status()}`,
          );
          applicationId = payload.data.id;
        }
        const {
          rows: [identifier],
        } = await db.query(
          "SELECT android_package FROM application_identifiers WHERE application_id = $1",
          [applicationId],
        );
        assert(
          identifier?.android_package,
          `Android application identifier is unavailable for ${school.code}`,
        );
        await writeFile(
          resolve(out, `${school.code}-android-configuration.json`),
          JSON.stringify(
            {
              code: school.code,
              schoolId: school.schoolId,
              applicationId,
              androidPackage: identifier.android_package,
            },
            null,
            2,
          ) + "\n",
        );
        const generated = await page.request.post(
          `/api/v1/platform/mobile-apps/${applicationId}/generate-pwa`,
        );
        const generationPayload = await generated.json();
        assert.equal(
          generated.status(),
          200,
          `Manifest generation failed for ${school.code} (${generationPayload.error?.code ?? "unknown"})`,
        );

        const scope = `/app/${school.slug}/`;
        const manifestResponse = await page.request.get(`${scope}manifest.webmanifest`);
        assert.equal(manifestResponse.status(), 200);
        const manifest = await manifestResponse.json();
        assert.equal(manifest.id, scope);
        assert.equal(manifest.scope, scope);
        assert.equal(manifest.start_url, `${scope}launch`);
        assert.equal(manifest.name, school.name);
        assert.equal(manifest.theme_color.toLowerCase(), school.primary.toLowerCase());
        assert.equal(manifest.display, "standalone");
        const iconPaths = [
          ...manifest.icons.map(({ src }) => src),
          `${scope}icons/apple-touch-icon.png`,
        ];
        const iconHashes = [];
        for (const path of iconPaths) {
          assert(path.startsWith(`${scope}icons/`));
          const icon = await page.request.get(path);
          assert.equal(icon.status(), 200);
          assert.equal(icon.headers()["content-type"], "image/png");
          const bytes = await icon.body();
          assert.equal(bytes.toString("hex", 0, 8), "89504e470d0a1a0a");
          iconHashes.push(createHash("sha256").update(bytes).digest("hex"));
        }

        await page.goto(manifest.start_url, { waitUntil: "domcontentloaded" });
        await expect(page.getByRole("heading", { name: school.name })).toBeVisible();
        await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute(
          "href",
          `${scope}icons/apple-touch-icon.png`,
        );
        await expect.poll(() => page.evaluate(async (path) => {
          const registered = await navigator.serviceWorker.getRegistration(path);
          return {
            scope: registered?.scope,
            state: registered?.active?.state,
            script: registered?.active?.scriptURL,
          };
        }, scope), { timeout: 20_000 }).toEqual({
          scope: new URL(scope, origin).href,
          state: "activated",
          script: new URL(`${scope}service-worker`, origin).href,
        });
        const cache = await page.evaluate(
          async ({ slug, iconPath }) => {
            const prefix = `arclivo-pwa-${slug}-v`;
            const names = (await caches.keys()).filter((name) => name.startsWith(prefix));
            return Promise.all(
              names.map(async (name) => {
                const store = await caches.open(name);
                const paths = (await store.keys()).map(({ url }) => new URL(url).pathname);
                return { name, paths, iconCached: Boolean(await store.match(iconPath)) };
              }),
            );
          },
          { slug: school.slug, iconPath: `${scope}icons/icon-192.png` },
        );
        assert.equal(cache.length, 1, `${school.code} must use a single versioned cache`);
        assert(cache[0].iconCached, `${school.code} did not cache its own icon`);
        assert(
          cache[0].paths.every((path) => !path.startsWith("/app/") || path.startsWith(scope)),
          `${school.code} cached an asset from a different school`,
        );
        const layout = [];
        for (const width of widths) {
          await page.setViewportSize({ width, height: 844 });
          const overflow = await page.evaluate(
            () => document.documentElement.scrollWidth - innerWidth,
          );
          assert(overflow <= 1, `${school.code} overflows ${width}px by ${overflow}px`);
          layout.push({ width, overflow });
        }
        await page.setViewportSize({ width: 390, height: 844 });
        await page.screenshot({ path: resolve(out, `${school.code}-pwa.png`), fullPage: true });
        await page.context().clearCookies();
        await page.getByRole("link", { name: `Sign in to ${school.code}` }).click();
        await expect(page.getByLabel("School code")).toHaveValue(school.code);
        await page.waitForLoadState("networkidle");
        await page.getByLabel("Username or email").fill(`owner@${school.slug}.invalid`);
        const accounts = parseEnv(
          await readFile(resolve(workspaceRoot, ".env.test.mobile-accounts"), "utf8"),
        );
        await page
          .getByLabel("Password", { exact: true })
          .fill(accounts[`QA_${school.code}_ADMIN_PASSWORD`]);
        const ownerLogin = page.waitForResponse(
          (response) =>
            new URL(response.url()).pathname === "/api/auth/login" &&
            response.request().method() === "POST",
        );
        await page.getByRole("button", { name: "Sign in", exact: true }).click();
        assert.equal(
          (await ownerLogin).status(),
          200,
          `QA owner sign-in failed for ${school.code}`,
        );
        await page.waitForURL((url) => url.pathname.startsWith("/portal"));
        await page.context().clearCookies();

        apps.push({
          code: school.code,
          schoolId: school.schoolId,
          applicationId,
          androidPackage: identifier?.android_package,
          manifest,
          iconHashes,
          cache,
          layout,
          ownerLogin: "PASS",
        });
        console.log(`Verified QA PWA and owner sign-in for ${school.code}`);
      } catch (error) {
        const detail =
          error instanceof Error ? error.message : "Unknown white-label verification failure";
        failures.push({ code: school.code, detail });
        console.error(`FAIL ${school.code}: ${detail}`);
      } finally {
        await page.context().clearCookies();
        await page.context().addCookies(platformCookies);
        await writeFile(
          resolve(out, "white-label-results.json"),
          JSON.stringify({ apps, failures }, null, 2) + "\n",
        );
      }
    }
    assert.equal(failures.length, 0, "One or more school apps failed verification.");
    assert.equal(new Set(apps.map((app) => app.androidPackage)).size, schools.length);
    assert.equal(new Set(apps.map((app) => app.iconHashes[0])).size, schools.length);
  }
} finally {
  await Promise.all([browser.close(), db.end()]);
  if (scenarios.length === schools.length) {
    await writeFile(resolve(out, "results.json"), JSON.stringify(scenarios, null, 2) + "\n");
    if (scenarios.every(({ status }) => status === "CREATED_VIA_UI")) {
      await writeFile(
        resolve(out, "creation-results.json"),
        JSON.stringify(scenarios, null, 2) + "\n",
      );
    }
  }
}
