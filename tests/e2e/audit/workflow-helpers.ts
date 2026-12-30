import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import type { APIResponse, Browser, BrowserContext, Page } from "@playwright/test";
import {
  ACTIVE_ROLE_TARGETS,
  assertSafeQaOrigin,
  attachDiagnostics,
  loadEnvMap,
  loginRoleViaUI,
  resolveCredsForPrefix,
  saveAuditScreenshot,
  type RoleTestTarget,
} from "./audit-helpers";

const repoRoot = path.resolve(__dirname, "../../..");
const authRequire = createRequire(path.resolve(repoRoot, "packages/auth/package.json"));
const { TOTP } = authRequire("otpauth") as {
  TOTP: new (opts: { secret: string; digits?: number; period?: number; algorithm?: string }) => { generate: () => string };
};

export const AUDIT_AUTH_DIR = path.join(os.tmpdir(), "arclivo-qa-auth-v1");

export function getAuditEnvMap(): Record<string, string> {
  return loadEnvMap([".env.test.mobile-accounts", ".env.test.platform-accounts", ".env.test.qa-accounts"]);
}

export function getRoleTarget(roleKey: string): RoleTestTarget {
  const found = ACTIVE_ROLE_TARGETS.find((r) => r.roleKey === roleKey);
  if (!found) {
    throw new Error(`Unknown active roleKey: ${roleKey}`);
  }
  return found;
}

export async function loginDirectViaApi(
  context: BrowserContext,
  baseURL: string,
  roleKey: string,
  envMap: Record<string, string>,
): Promise<void> {
  assertSafeQaOrigin(baseURL);
  const target = getRoleTarget(roleKey);
  const creds = resolveCredsForPrefix(envMap, target);
  if (!creds.email || !creds.password) {
    throw new Error(`Missing QA credentials for role ${roleKey}`);
  }

  const payload =
    target.context === "PLATFORM"
      ? {
          context: "platform",
          identifier: creds.email,
          password: creds.password,
          deviceType: "WEB",
        }
      : {
          context: "school",
          schoolCode: creds.schoolCode || "SPS-DEMO-001",
          identifier: creds.email,
          password: creds.password,
          deviceType: "WEB",
        };

  const res = await context.request.post(`${baseURL}/api/auth/login`, { data: payload, timeout: 35_000 });
  const body = (await res.json().catch(() => ({}))) as {
    data?: { requiresTwoFactor?: boolean; challengeToken?: string };
    requiresTwoFactor?: boolean;
    challengeToken?: string;
  };
  const requires2fa = body.data?.requiresTwoFactor ?? body.requiresTwoFactor;
  const challengeToken = body.data?.challengeToken ?? body.challengeToken;
  if (!res.ok() && !(res.status() === 401 && requires2fa)) {
    throw new Error(`API login failed for ${roleKey} (${res.status()}): ${JSON.stringify(body)}`);
  }

  if (requires2fa) {
    if (!creds.totpSecret || !challengeToken) {
      throw new Error(`2FA challenge returned for ${roleKey} without TOTP secret or challengeToken`);
    }
    const totp = new TOTP({ secret: creds.totpSecret, algorithm: "SHA1", digits: 6, period: 30 });
    const twoFaRes = await context.request.post(`${baseURL}/api/auth/two-factor`, {
      data: { challengeToken, code: totp.generate() },
      timeout: 35_000,
    });
    if (!twoFaRes.ok()) {
      throw new Error(`API 2FA verification failed for ${roleKey} (${twoFaRes.status()}): ${await twoFaRes.text()}`);
    }
  }

  const meRes = await context.request.get(`${baseURL}/api/auth/me`);
  if (!meRes.ok()) {
    throw new Error(`/api/auth/me check failed after login for ${roleKey} (${meRes.status()})`);
  }
}

export async function getCachedRoleContext(
  browser: Browser,
  baseURL: string,
  roleKey: string,
  envMap: Record<string, string>,
  viewport: { width: number; height: number } = { width: 1366, height: 768 },
): Promise<BrowserContext> {
  assertSafeQaOrigin(baseURL);
  fs.mkdirSync(AUDIT_AUTH_DIR, { recursive: true });
  const statePath = path.join(AUDIT_AUTH_DIR, `${roleKey}.json`);

  if (fs.existsSync(statePath)) {
    const cachedCtx = await browser.newContext({ storageState: statePath, viewport });
    const me = await cachedCtx.request.get(`${baseURL}/api/auth/me`).catch(() => null);
    if (me && me.ok()) {
      const json = (await me.json().catch(() => ({}))) as { authenticated?: boolean };
      if (json.authenticated) {
        return cachedCtx;
      }
    }
    await cachedCtx.close();
  }

  const freshCtx = await browser.newContext({ viewport });
  await loginDirectViaApi(freshCtx, baseURL, roleKey, envMap);
  await freshCtx.storageState({ path: statePath });
  return freshCtx;
}

export async function loginCustomSchoolUserViaApi(
  browser: Browser,
  baseURL: string,
  opts: { schoolCode: string; identifier: string; password: string; cacheKey?: string },
): Promise<BrowserContext> {
  assertSafeQaOrigin(baseURL);
  fs.mkdirSync(AUDIT_AUTH_DIR, { recursive: true });
  const statePath = opts.cacheKey ? path.join(AUDIT_AUTH_DIR, `${opts.cacheKey}.json`) : null;
  if (statePath && fs.existsSync(statePath)) {
    const cached = await browser.newContext({ storageState: statePath, viewport: { width: 1366, height: 768 } });
    const me = await cached.request.get(`${baseURL}/api/auth/me`).catch(() => null);
    if (me && me.ok()) {
      const json = (await me.json().catch(() => ({}))) as { authenticated?: boolean };
      if (json.authenticated) return cached;
    }
    await cached.close();
  }

  const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } });
  const res = await ctx.request.post(`${baseURL}/api/auth/login`, {
    data: {
      context: "school",
      schoolCode: opts.schoolCode,
      identifier: opts.identifier,
      password: opts.password,
      deviceType: "WEB",
    },
  });
  if (!res.ok()) {
    await ctx.close();
    throw new Error(`Custom login failed for ${opts.schoolCode}/${opts.identifier}: ${res.status()} ${await res.text()}`);
  }
  if (statePath) {
    await ctx.storageState({ path: statePath });
  }
  return ctx;
}

export async function apiJson<T = Record<string, unknown>>(
  context: BrowserContext,
  method: "GET" | "POST" | "PATCH" | "PUT" | "DELETE",
  urlPath: string,
  data?: unknown,
): Promise<{ status: number; ok: boolean; json: T; text: string; response: APIResponse }> {
  const opts = data !== undefined ? { data, timeout: 35_000 } : { timeout: 35_000 };
  let response: APIResponse;
  if (method === "GET") response = await context.request.get(urlPath, { timeout: 35_000 });
  else if (method === "POST") response = await context.request.post(urlPath, opts);
  else if (method === "PATCH") response = await context.request.patch(urlPath, opts);
  else if (method === "PUT") response = await context.request.put(urlPath, opts);
  else response = await context.request.delete(urlPath, opts);

  const text = await response.text();
  let json = {} as T;
  try {
    json = JSON.parse(text) as T;
  } catch {
    // Non-JSON payload (HTML / PDF / text)
  }
  return { status: response.status(), ok: response.ok(), json, text, response };
}

export async function visitPortalRouteAndVerify(
  page: Page,
  routePath: string,
  screenshotBucket: string,
  screenshotName: string,
): Promise<{
  status: number;
  finalUrl: string;
  bodyLen: number;
  heading: string;
  blockedBySub: boolean;
  hasRuntimeError: boolean;
  screenshotPath: string;
}> {
  const diag = attachDiagnostics(page);
  const res = await page.goto(routePath, { waitUntil: "domcontentloaded", timeout: 45_000 });
  await page.waitForLoadState("networkidle").catch(() => undefined);
  await page.waitForTimeout(300);

  const status = res?.status() ?? 0;
  const finalUrl = page.url();
  const bodyText = ((await page.locator("body").innerText().catch(() => "")) || "").trim();
  const heading = ((await page.locator("h1, h2").first().textContent().catch(() => "")) || "").trim();
  const blockedBySub =
    /not included in the active subscription plan|SUBSCRIPTION_RESTRICTED|Upgrade your plan/i.test(bodyText);
  const hasRuntimeError =
    status >= 500 ||
    diag.pageErrors.length > 0 ||
    /Application error:|Unhandled Runtime Error|Internal Server Error/i.test(bodyText);
  const screenshotPath = await saveAuditScreenshot(page, `${screenshotBucket}/${screenshotName}.png`);

  return {
    status,
    finalUrl,
    bodyLen: bodyText.length,
    heading,
    blockedBySub,
    hasRuntimeError,
    screenshotPath,
  };
}

export { loginRoleViaUI, saveAuditScreenshot, attachDiagnostics, assertSafeQaOrigin };
