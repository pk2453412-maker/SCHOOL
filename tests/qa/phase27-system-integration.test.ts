// @vitest-environment node
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { MOBILE_ENDPOINTS } from "../../packages/api-client/src/index";
import {
  generatePwaManifest,
  generateSchoolServiceWorkerScript,
} from "../../packages/app-generator/src/pwa/manifest";
import { GET as getGlobalPortalManifest } from "../../apps/web/src/app/manifest.webmanifest/route";
import {
  defaultRoleTemplates,
  platformAdminRoleKey,
  salesPartnerRoleKey,
} from "../../packages/permissions/src/registry/role-registry";

const repoRoot = fs.existsSync(path.resolve(process.cwd(), "apps/web/src/app"))
  ? process.cwd()
  : path.resolve(process.cwd(), "../..");

function routeExistsInNextApi(apiPath: string): boolean {
  const rel = apiPath.replace(/^\/+/, "");
  const segments = rel.split("/");
  const apiRoot = path.join(repoRoot, "apps/web/src/app");

  function walk(dir: string, idx: number): boolean {
    if (idx === segments.length) {
      return fs.existsSync(path.join(dir, "route.ts"));
    }
    const seg = segments[idx]!;
    const exact = path.join(dir, seg);
    if (fs.existsSync(exact) && fs.statSync(exact).isDirectory() && walk(exact, idx + 1)) {
      return true;
    }
    if (!fs.existsSync(dir)) return false;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory() && entry.name.startsWith("[") && entry.name.endsWith("]")) {
        if (walk(path.join(dir, entry.name), idx + 1)) return true;
      }
    }
    return false;
  }

  return walk(apiRoot, 0);
}

describe("Phase 27 — End-to-End System Integration, API Contracts & Parity", () => {
  it("verifies all 28 system roles maintain strict Platform vs School tenant and privilege boundaries", () => {
    expect(defaultRoleTemplates.length).toBe(28);
    const platformRoles = defaultRoleTemplates.filter((r) => r.context === "PLATFORM");
    const schoolRoles = defaultRoleTemplates.filter((r) => r.context === "SCHOOL");

    expect(platformRoles.map((r) => r.key)).toEqual([platformAdminRoleKey, salesPartnerRoleKey]);
    expect(schoolRoles.length).toBe(26);

    for (const sr of schoolRoles) {
      const hasPlatformPerm = sr.permissions.some((g) => g.permissionKey.startsWith("platform."));
      expect(hasPlatformPerm, `${sr.key} must not have platform.* grants`).toBe(false);
    }

    const adminTemplate = platformRoles.find((r) => r.key === platformAdminRoleKey)!;
    expect(adminTemplate.requiresTwoFactor).toBe(true);
    expect(adminTemplate.delegationRestricted).toBe(true);
  });

  it("verifies every static and parametric MOBILE_ENDPOINTS contract resolves to an actual Next.js API route handler", () => {
    const missing: string[] = [];
    for (const [key, entry] of Object.entries(MOBILE_ENDPOINTS)) {
      const resolvedPath =
        typeof entry === "function"
          ? (entry as (...args: string[]) => string)("id-1", "id-2", "id-3")
          : entry;
      if (!routeExistsInNextApi(resolvedPath)) {
        missing.push(`${key} -> ${resolvedPath}`);
      }
    }
    expect(missing).toEqual([]);
  });

  it("verifies Website PWA and White-Label iPhone PWA manifests and service-worker privacy boundaries", async () => {
    const portalManifest = await getGlobalPortalManifest().json();
    expect(portalManifest.id).toBe("/portal/");
    expect(portalManifest.start_url).toBe("/portal/");
    expect(portalManifest.display).toBe("standalone");

    const swGlobal = fs.readFileSync(path.join(repoRoot, "apps/web/public/sw.js"), "utf8");
    expect(swGlobal).toContain("/offline.html");
    expect(swGlobal).toContain("arclivo-static-");

    const schoolManifest = generatePwaManifest(
      {
        appName: "Sunrise Academy",
        shortName: "Sunrise",
        primaryColor: "#1d4ed8",
        backgroundColor: "#ffffff",
      } as Parameters<typeof generatePwaManifest>[0],
      "com.arclivo.pwa.sunrise",
      "sunrise",
    );
    expect(schoolManifest.scope).toBe("/app/sunrise/");
    expect(schoolManifest.start_url).toBe("/app/sunrise/launch");

    const schoolSw = generateSchoolServiceWorkerScript({
      schoolSlug: "sunrise",
      assetVersion: 3,
      offlineFallbackUrl: "/offline.html",
    });
    expect(schoolSw).toContain("arclivo-pwa-sunrise-v3");
    expect(schoolSw).toContain("ACTIVATE_APPROVED_UPDATE");
    expect(schoolSw).toContain('"/api/"');
    expect(schoolSw).toContain('"/portal/"');
    expect(schoolSw).toContain('"/admin/"');
  });

  it("verifies Android signing enforcement policy and database migration continuity", () => {
    const buildGradle = fs.readFileSync(path.join(repoRoot, "apps/mobile/android/app/build.gradle"), "utf8");
    expect(buildGradle).toContain("ARCLIVO_REQUIRE_RELEASE_SIGNING");
    expect(buildGradle).toContain("signingConfigs.release");

    const migrationsDir = path.join(repoRoot, "packages/database/prisma/migrations");
    const dirs = fs.readdirSync(migrationsDir, { withFileTypes: true }).filter((d) => d.isDirectory());
    expect(dirs.length).toBeGreaterThanOrEqual(103);
    for (const dir of dirs) {
      expect(fs.existsSync(path.join(migrationsDir, dir.name, "migration.sql"))).toBe(true);
    }
  });
});
