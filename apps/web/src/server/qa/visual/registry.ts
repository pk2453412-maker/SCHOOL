import type { VisualTestScenario, VisualViewport } from "./types";

export interface VisualModuleDefinition {
  key: string;
  route: string;
  group: string;
  implementationStatus: string;
  requiredPermissions: readonly string[];
  supportedRoles?: readonly string[];
}

export interface VisualRoleDefinition {
  key: string;
  context: "PLATFORM" | "SCHOOL";
  permissions: readonly { permissionKey: string }[];
}

export interface VisualRegistryOptions {
  modules: readonly VisualModuleDefinition[];
  roles: readonly VisualRoleDefinition[];
  viewports: readonly VisualViewport[];
  themes?: readonly ("light" | "dark")[];
  languages?: readonly string[];
  resultState?: VisualTestScenario["latestResult"];
}

function slug(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function buildVisualTestRegistry(options: VisualRegistryOptions): VisualTestScenario[] {
  const themes = options.themes ?? ["light", "dark"];
  const languages = options.languages ?? ["en", "hi"];
  const resultState = options.resultState ?? "BLOCKED";
  const scenarios: VisualTestScenario[] = [];

  for (const feature of options.modules) {
    if (
      !feature.route.startsWith("/") ||
      !["AVAILABLE", "PARTIAL"].includes(feature.implementationStatus)
    )
      continue;
    const relevantRoles = options.roles.filter((role) => {
      if (feature.supportedRoles?.length) return feature.supportedRoles.includes(role.key);
      return (
        feature.requiredPermissions.length === 0 ||
        feature.requiredPermissions.some((permission) =>
          role.permissions.some((grant) => grant.permissionKey === permission),
        )
      );
    });

    for (const role of relevantRoles) {
      for (const theme of themes) {
        for (const language of languages) {
          for (const viewport of options.viewports) {
            const visualTestId = `visual.${slug(feature.key)}.${slug(role.key)}.${theme}.${language}.${viewport.width}x${viewport.height}`;
            scenarios.push({
              schemaVersion: 1,
              visualTestId,
              featureId: feature.key,
              module: feature.group,
              route: feature.route,
              role: role.key,
              requiredFixture:
                role.context === "PLATFORM"
                  ? "isolated-platform-fixtures"
                  : "fictional-school-fixtures",
              theme,
              language,
              timezone: "Asia/Kolkata",
              fixedDateTime: "2026-12-18T09:00:00+05:30",
              fixtureVersion: "fictional-v1",
              viewport,
              browser: "chromium",
              interactionState: "default",
              category: "RESPONSIVE",
              screenshotType: "full-page",
              approvedBaselineReference: null,
              comparison: { maxChannelDelta: 18, maxDifferentPixelRatio: 0.001 },
              latestResult: resultState,
              evidenceReferences: [],
            });
          }
        }
      }
    }
  }

  return scenarios;
}
