// @vitest-environment node
import sharp from "sharp";
import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  approveBaselineCandidate,
  createBaselineCandidate,
  listBaselineCandidates,
} from "./baseline-store";
import { comparePngScreenshots } from "./comparison";
import { analyzeLayoutSnapshot } from "./layout-inspector";
import { REQUIRED_VIEWPORT_WIDTHS } from "./types";
import { buildVisualTestRegistry } from "./registry";
import { discoverAppPageRoutes } from "./route-discovery";
import { runVisualScenario } from "./scenario-runner";
import { requireFreshQaIsolationAttestation } from "./isolation-guard";
import type { LayoutElementSnapshot, LayoutSnapshot } from "./types";
import { defaultRoleTemplates } from "../../../../../../packages/permissions/src/registry/role-registry";
import { erpModuleRegistry } from "../../../features/navigation/erp-module-registry";
import {
  websiteComponentRegistry,
  headerRegistry,
  footerRegistry,
} from "../../../../../../packages/website-builder/src/registry/index";
import { websiteTemplateRegistry } from "../../../../../../packages/website-builder/src/templates/index";

function element(overrides: Partial<LayoutElementSnapshot> = {}): LayoutElementSnapshot {
  return {
    id: "control-a",
    tagName: "BUTTON",
    component: "ActionBar",
    text: "Save",
    role: "button",
    visible: true,
    interactive: true,
    rect: { x: 20, y: 20, width: 100, height: 40 },
    parentId: "actions",
    parentRect: { x: 0, y: 0, width: 300, height: 100 },
    parentOverflowX: "visible",
    parentOverflowY: "visible",
    clientWidth: 100,
    clientHeight: 40,
    scrollWidth: 100,
    scrollHeight: 40,
    overflowX: "visible",
    overflowY: "visible",
    position: "static",
    intentionallyScrollable: false,
    intentionallyOverlaid: false,
    inOverlay: false,
    hasAccessibleAlternative: false,
    ...overrides,
  };
}

function snapshot(elements: LayoutElementSnapshot[], width = 390): LayoutSnapshot {
  return {
    viewport: { width, height: 844 },
    document: { scrollWidth: width, scrollHeight: 1200 },
    elements,
  };
}

describe("Phase 3 visual QA primitives", () => {
  it("exports the browser scenario runner used by real page adapters", () => {
    expect(typeof runVisualScenario).toBe("function");
  });
  it("declares each required responsive breakpoint and keeps the quick matrix representative", () => {
    expect(REQUIRED_VIEWPORT_WIDTHS.map((entry) => entry.width)).toEqual([
      320, 360, 390, 430, 600, 768, 1024, 1280, 1440, 1920, 2560,
    ]);
  });

  it("detects page overflow, clipped text, and overlap between actionable siblings", () => {
    const base = element();
    const clipped = element({
      id: "label-a",
      tagName: "LABEL",
      interactive: false,
      text: "Very long translated label",
      rect: { x: 10, y: 20, width: 70, height: 30 },
      clientWidth: 70,
      scrollWidth: 190,
      overflowX: "hidden",
    });
    const second = element({ id: "control-b", rect: { x: 90, y: 25, width: 80, height: 36 } });
    const findings = analyzeLayoutSnapshot(
      { ...snapshot([base, clipped, second]), document: { scrollWidth: 412, scrollHeight: 1200 } },
      { featureId: "platform.dashboard", route: "/admin" },
    );
    expect(findings.map((finding) => finding.detectionRule)).toContain(
      "DOCUMENT_HORIZONTAL_OVERFLOW",
    );
    expect(findings.map((finding) => finding.detectionRule)).toContain("TEXT_CLIPPED");
    expect(findings.map((finding) => finding.detectionRule)).toContain(
      "INTERACTIVE_ELEMENTS_OVERLAP",
    );
    expect(
      findings.every((finding) => finding.schemaVersion === 1 && finding.reviewStatus === "OPEN"),
    ).toBe(true);
  });

  it("does not treat a declared scroll region or intentional overlay as an automatic defect", () => {
    const table = element({
      id: "table-scroll",
      interactive: false,
      text: "Student list",
      clientWidth: 320,
      scrollWidth: 760,
      overflowX: "auto",
      intentionallyScrollable: true,
    });
    const menu = element({
      id: "menu",
      intentionallyOverlaid: true,
      rect: { x: 20, y: 20, width: 220, height: 280 },
    });
    const findings = analyzeLayoutSnapshot(snapshot([table, menu]), {
      featureId: "school.students",
      route: "/portal/students",
    });
    expect(findings).toHaveLength(0);
  });

  it("does not flag ordinary below-the-fold content as unreachable", () => {
    const belowFold = element({
      rect: { x: 20, y: 900, width: 100, height: 40 },
      position: "static",
    });
    expect(
      analyzeLayoutSnapshot(snapshot([belowFold]), {
        featureId: "school.students",
        route: "/portal/students",
      }),
    ).toHaveLength(0);
  });

  it("compares screenshots, produces a diff image, and reports missing baselines as candidates", async () => {
    const baseline = await sharp({
      create: { width: 8, height: 8, channels: 4, background: "white" },
    })
      .png()
      .toBuffer();
    const changed = await sharp({
      create: { width: 8, height: 8, channels: 4, background: "white" },
    })
      .composite([
        {
          input: await sharp({ create: { width: 2, height: 2, channels: 4, background: "red" } })
            .png()
            .toBuffer(),
          left: 3,
          top: 4,
        },
      ])
      .png()
      .toBuffer();
    const result = await comparePngScreenshots(baseline, changed, { maxDifferentPixelRatio: 0.01 });
    expect(result.state).toBe("VISUAL_REGRESSION");
    expect(result.changedPixelCount).toBeGreaterThan(0);
    expect(result.differencePng?.subarray(1, 4).toString()).toBe("PNG");

    const missing = await comparePngScreenshots(null, baseline);
    expect(missing.state).toBe("BASELINE_MISSING");
    expect(missing.differencePng).toBeNull();
  });

  it("builds role and feature coverage from the actual application registries", () => {
    const scenarios = buildVisualTestRegistry({
      modules: erpModuleRegistry,
      roles: defaultRoleTemplates,
      viewports: [{ width: 390, height: 844, deviceScaleFactor: 1 }],
    });
    expect(scenarios.length).toBeGreaterThan(0);
    expect(new Set(scenarios.map((scenario) => scenario.featureId)).size).toBeGreaterThan(0);
    expect(new Set(scenarios.map((scenario) => scenario.role))).toContain("SCHOOL_OWNER");
    expect(new Set(scenarios.map((scenario) => scenario.role))).toContain("SUPER_ADMIN");
    expect(scenarios.every((scenario) => scenario.latestResult === "BLOCKED")).toBe(true);
    expect(scenarios.every((scenario) => scenario.approvedBaselineReference === null)).toBe(true);
  });

  it("discovers app page routes and writes an honest coverage inventory", async () => {
    const repoRoot = path.resolve(
      path.dirname(fileURLToPath(import.meta.url)),
      "../../../../../../",
    );
    const routes = discoverAppPageRoutes(
      path.join(repoRoot, "apps/web/src/app"),
      erpModuleRegistry,
    );
    const featureScenarios = buildVisualTestRegistry({
      modules: erpModuleRegistry,
      roles: defaultRoleTemplates,
      viewports: REQUIRED_VIEWPORT_WIDTHS.map((entry) => ({
        width: entry.width,
        height: entry.height,
        deviceScaleFactor: 1,
      })),
    });
    const outputDir = path.join(repoRoot, "artifacts/qa/visual-runs", "inventory");
    await fs.mkdir(outputDir, { recursive: true });
    const pageInventory = {
      schemaVersion: 1,
      generatedAt: new Date().toISOString(),
      sourceRevision: "working-tree",
      discoveredRoutes: routes.length,
      linkedRoutes: routes.filter((route) => route.featureId).length,
      routesWithoutFeatureLink: routes.filter((route) => !route.featureId).length,
      platformRoles: defaultRoleTemplates
        .filter((role) => role.context === "PLATFORM")
        .map((role) => role.key),
      schoolRoles: defaultRoleTemplates
        .filter((role) => role.context === "SCHOOL")
        .map((role) => role.key),
      erpModuleCount: erpModuleRegistry.length,
      implementedErpModuleCount: erpModuleRegistry.filter((module) =>
        ["AVAILABLE", "PARTIAL"].includes(module.implementationStatus),
      ).length,
      visualScenarioCombinations: featureScenarios.length,
      blockedScenarioCombinations: featureScenarios.filter(
        (scenario) => scenario.latestResult === "BLOCKED",
      ).length,
      websiteTemplates: websiteTemplateRegistry.map((template) => ({
        id: template.key,
        name: template.name,
      })),
      websiteTemplateCount: websiteTemplateRegistry.length,
      sectionVariantCount: websiteComponentRegistry.length,
      headerVariantCount: headerRegistry.length,
      footerVariantCount: footerRegistry.length,
      coverageNote:
        "Route discovery is complete for page.tsx files. Visual browser execution is BLOCKED until the isolated QA environment and role fixtures are verified.",
      routes,
      scenarios: featureScenarios,
    };
    await fs.writeFile(
      path.join(outputDir, "phase3-visual-coverage.json"),
      `${JSON.stringify(pageInventory, null, 2)}\n`,
      "utf8",
    );
    expect(routes.length).toBeGreaterThan(0);
    expect(
      routes.every(
        (route) =>
          route.coverageState.startsWith("BLOCKED_") ||
          route.coverageState === "BLOCKED_ENVIRONMENT",
      ),
    ).toBe(true);
    expect(websiteTemplateRegistry.length).toBeGreaterThan(0);
    expect(websiteComponentRegistry.length).toBeGreaterThan(0);
  });

  it("keeps candidate baselines pending until explicit review and approval", async () => {
    const baselineRoot = await fs.mkdtemp(path.join(os.tmpdir(), "arclivo-visual-baseline-"));
    try {
      const screenshot = await sharp({
        create: { width: 4, height: 4, channels: 4, background: "white" },
      })
        .png()
        .toBuffer();
      const candidate = await createBaselineCandidate({
        baselineRoot,
        visualTestId: "visual.home.anon.light.en.390x844",
        runId: "run-001",
        screenshot,
      });
      expect(candidate.state).toBe("BASELINE_CANDIDATE");
      expect((await listBaselineCandidates(baselineRoot)).map((entry) => entry.state)).toEqual([
        "BASELINE_CANDIDATE",
      ]);
      const approved = await approveBaselineCandidate({
        baselineRoot,
        candidateId: candidate.candidateId,
        approvedBy: "visual-reviewer",
        reason: "Reviewed the intended responsive design change.",
      });
      expect(approved.state).toBe("BASELINE_APPROVED");
      expect(
        await fs.readFile(path.join(baselineRoot, "approved", `${candidate.visualTestId}.png`)),
      ).toEqual(screenshot);
    } finally {
      await fs.rm(baselineRoot, { recursive: true, force: true });
    }
  });

  it("requires a fresh isolated-environment attestation matching the browser origin and database", async () => {
    const directory = await fs.mkdtemp(path.join(os.tmpdir(), "arclivo-qa-attestation-"));
    try {
      const databaseUrl = "postgresql://qa_runtime:secret@127.0.0.1:55432/arclivo_qa?schema=public";
      const manifest = {
        schemaVersion: 1,
        status: "PASS",
        verifiedAt: new Date().toISOString(),
        baseOrigin: "http://127.0.0.1:3000",
        databaseUrlSha256: createHash("sha256").update(databaseUrl).digest("hex"),
        databaseName: "arclivo_qa",
        runtimeRole: "qa_runtime",
        roleIsSuperuser: false,
        roleBypassesRls: false,
        roleInheritsPrivilegedMembership: false,
        storageRoot: path.resolve("storage/qa"),
        redisDbIndex: 4,
      };
      const attestationPath = path.join(directory, "isolation.json");
      await fs.writeFile(attestationPath, JSON.stringify(manifest), "utf8");
      await expect(
        requireFreshQaIsolationAttestation({
          attestationPath,
          baseUrl: "http://127.0.0.1:3000",
          databaseUrl,
        }),
      ).resolves.toMatchObject({ status: "PASS", databaseName: "arclivo_qa" });
      await expect(
        requireFreshQaIsolationAttestation({
          attestationPath,
          baseUrl: "https://school.example.com",
          databaseUrl,
        }),
      ).rejects.toThrow("loopback QA application");
      await expect(
        requireFreshQaIsolationAttestation({
          attestationPath,
          baseUrl: "http://127.0.0.1:3000",
          databaseUrl: "postgresql://other:secret@127.0.0.1:55432/other_qa",
        }),
      ).rejects.toThrow("does not match");
    } finally {
      await fs.rm(directory, { recursive: true, force: true });
    }
  });
});
