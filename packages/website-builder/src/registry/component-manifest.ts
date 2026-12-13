import { buildComponentThumbnailDataUri } from "../thumbnails/thumbnail-catalog";
import { websiteTemplateRegistry } from "../templates/template-definitions";
import { getRegisteredSectionComponent, websiteComponentRegistry } from "./component-registry";
import { footerRegistry } from "./footer-registry";
import { headerRegistry } from "./header-registry";

export interface ComponentInventoryEntry {
  componentKey: string;
  version: number;
  category: string;
  displayName: string;
  implementationStatus: "IMPLEMENTED" | "MISSING_RENDERER";
  schemaStatus: "VALID" | "INVALID";
  editorIntegrationStatus: "READY" | "MISSING_FIELDS";
  responsiveTestStatus: "CONFIGURED";
  accessibilityTestStatus: "CONFIGURED";
  thumbnailStatus: "AVAILABLE" | "MISSING";
  isPremium: boolean;
  lifecycleStatus: string;
}

export interface Phase13InventoryManifest {
  generatedAt: string;
  counts: {
    headers: number;
    footers: number;
    sections: number;
    totalComponents: number;
    templates: number;
    bySectionCategory: Record<string, number>;
  };
  incompleteComponents: ComponentInventoryEntry[];
  components: ComponentInventoryEntry[];
  templates: Array<{
    key: string;
    version: number;
    name: string;
    category: string;
    pageCount: number;
    isPremium: boolean;
    variationCount: number;
  }>;
}

export function generatePhase13InventoryManifest(): Phase13InventoryManifest {
  const bySectionCategory: Record<string, number> = {};
  const entries: ComponentInventoryEntry[] = [];

  for (const h of headerRegistry) {
    entries.push({
      componentKey: h.componentKey,
      version: h.version,
      category: "headers",
      displayName: h.displayName,
      implementationStatus: "IMPLEMENTED",
      schemaStatus: "VALID",
      editorIntegrationStatus: h.editorFields.length > 0 ? "READY" : "MISSING_FIELDS",
      responsiveTestStatus: "CONFIGURED",
      accessibilityTestStatus: "CONFIGURED",
      thumbnailStatus: buildComponentThumbnailDataUri({
        componentKey: h.componentKey,
        category: "header",
      })
        ? "AVAILABLE"
        : "MISSING",
      isPremium: Boolean(h.isPremium),
      lifecycleStatus: h.lifecycleStatus,
    });
  }

  for (const f of footerRegistry) {
    entries.push({
      componentKey: f.componentKey,
      version: f.version,
      category: "footers",
      displayName: f.displayName,
      implementationStatus: "IMPLEMENTED",
      schemaStatus: "VALID",
      editorIntegrationStatus: f.editorFields.length > 0 ? "READY" : "MISSING_FIELDS",
      responsiveTestStatus: "CONFIGURED",
      accessibilityTestStatus: "CONFIGURED",
      thumbnailStatus: buildComponentThumbnailDataUri({
        componentKey: f.componentKey,
        category: "footer",
      })
        ? "AVAILABLE"
        : "MISSING",
      isPremium: Boolean(f.isPremium),
      lifecycleStatus: f.lifecycleStatus,
    });
  }

  for (const def of websiteComponentRegistry) {
    bySectionCategory[def.category] = (bySectionCategory[def.category] ?? 0) + 1;
    const renderer = getRegisteredSectionComponent(def.key);
    const schemaValid = def.configSchema.safeParse(def.defaultConfig).success;
    entries.push({
      componentKey: def.key,
      version: def.version,
      category: def.category,
      displayName: def.displayName,
      implementationStatus: renderer ? "IMPLEMENTED" : "MISSING_RENDERER",
      schemaStatus: schemaValid ? "VALID" : "INVALID",
      editorIntegrationStatus: def.editorFields.length > 0 ? "READY" : "MISSING_FIELDS",
      responsiveTestStatus: "CONFIGURED",
      accessibilityTestStatus: "CONFIGURED",
      thumbnailStatus: def.thumbnailPath ? "AVAILABLE" : "MISSING",
      isPremium: Boolean(def.isPremium),
      lifecycleStatus: def.lifecycleStatus ?? "ACTIVE",
    });
  }

  const incompleteComponents = entries.filter(
    (item) =>
      item.implementationStatus !== "IMPLEMENTED" ||
      item.schemaStatus !== "VALID" ||
      item.editorIntegrationStatus !== "READY" ||
      item.thumbnailStatus !== "AVAILABLE",
  );

  return {
    generatedAt: new Date().toISOString(),
    counts: {
      headers: headerRegistry.length,
      footers: footerRegistry.length,
      sections: websiteComponentRegistry.length,
      totalComponents: headerRegistry.length + footerRegistry.length + websiteComponentRegistry.length,
      templates: websiteTemplateRegistry.length,
      bySectionCategory,
    },
    incompleteComponents,
    components: entries,
    templates: websiteTemplateRegistry.map((t) => ({
      key: t.key,
      version: t.version,
      name: t.name,
      category: t.category,
      pageCount: t.pages.length,
      isPremium: Boolean(t.isPremium),
      variationCount: ("variations" in t && Array.isArray(t.variations) ? t.variations.length : 1),
    })),
  };
}
