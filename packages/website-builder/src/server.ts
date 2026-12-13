import "server-only";
import { collectSnapshotMediaAssetIds } from "./media/media-resolver";
import { migrateSectionEnvelope } from "./migrations/component-migrations";
import { getWebsiteComponentDefinition } from "./registry/component-registry";
import { cmsDataSourceSchema, releaseSnapshotSchema, type ReleaseSnapshot } from "./schemas/page.schema";
import type { WebsiteDiagnostic, WebsiteSectionConfig } from "./types";

export function validatePageSections(
  sections: readonly WebsiteSectionConfig[],
  options: { allowUnsupportedComponents?: boolean } = {},
): {
  valid: boolean;
  diagnostics: WebsiteDiagnostic[];
  normalizedSections: WebsiteSectionConfig[];
} {
  const diagnostics: WebsiteDiagnostic[] = [];
  const normalizedSections: WebsiteSectionConfig[] = [];

  for (const section of sections) {
    const normalized = migrateSectionEnvelope(section);
    const definition = getWebsiteComponentDefinition(normalized.componentKey);
    if (!definition) {
      diagnostics.push({
        code: "UNREGISTERED_COMPONENT",
        message: `Component "${normalized.componentKey}" is not registered.`,
        severity: options.allowUnsupportedComponents ? "warning" : "error",
        sectionId: section.id,
        componentKey: normalized.componentKey,
      });
      continue;
    }

    const parsed = definition.configSchema.safeParse(normalized.props);
    if (!parsed.success) {
      diagnostics.push({
        code: "INVALID_SECTION_CONFIG",
        message: `Configuration for "${definition.displayName}" failed schema validation.`,
        severity: "error",
        sectionId: section.id,
        componentKey: normalized.componentKey,
      });
      continue;
    }

    if (section.dataSource !== undefined) {
      const dsParsed = cmsDataSourceSchema.safeParse(section.dataSource);
      if (!dsParsed.success) {
        diagnostics.push({
          code: "INVALID_CMS_DATASOURCE",
          message: `CMS collection binding for "${definition.displayName}" is invalid or disallowed.`,
          severity: "error",
          sectionId: section.id,
          componentKey: normalized.componentKey,
        });
        continue;
      }
    }

    normalizedSections.push({
      id: normalized.id,
      componentId: normalized.componentKey as WebsiteSectionConfig["componentId"],
      component: normalized.componentKey as WebsiteSectionConfig["component"],
      version: normalized.version,
      enabled: normalized.enabled,
      order: normalized.order,
      config: parsed.data as Record<string, unknown>,
      props: parsed.data as Record<string, unknown>,
      ...(section.style ? { style: section.style } : {}),
      ...(section.mediaReferences ? { mediaReferences: section.mediaReferences } : {}),
      ...(section.dataSource ? { dataSource: section.dataSource } : {}),
    });
  }

  return {
    valid: diagnostics.every((item) => item.severity !== "error"),
    diagnostics,
    normalizedSections,
  };
}

export function validateAndNormalizeReleaseSnapshot(rawSnapshot: unknown): ReleaseSnapshot {
  return releaseSnapshotSchema.parse(rawSnapshot);
}

export { collectSnapshotMediaAssetIds };
