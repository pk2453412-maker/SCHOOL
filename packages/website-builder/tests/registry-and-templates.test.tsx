import { describe, expect, it } from "vitest";
import {
  buildDemoSchoolSnapshot,
  demoSchoolConfigs,
  footerRegistry,
  getWebsiteComponentDefinition,
  headerRegistry,
  pageLayoutDefinitions,
  releaseSnapshotSchema,
  websiteComponentRegistry,
  websitePageTypeRegistry,
  websiteTemplateRegistry,
} from "../src";
import { validatePageSections } from "../src/server";
import type { EditorFieldDefinition } from "../src/types";

const expectedEditorTypes = [
  "text",
  "long-text",
  "rich-text",
  "number",
  "boolean",
  "select",
  "color",
  "image",
  "media-reference",
  "link",
  "icon",
  "repeater",
  "layout-preset",
  "spacing-preset",
  "alignment",
] as const;

describe("website-builder registry, templates & demo schools", () => {
  it("registers all Phase 13 section components, headers, and footers with valid Zod schemas", () => {
    expect(websiteComponentRegistry.length).toBeGreaterThanOrEqual(110);
    const seenKeys = new Set<string>();

    for (const def of websiteComponentRegistry) {
      expect(seenKeys.has(def.key)).toBe(false);
      seenKeys.add(def.key);
      expect(def.version).toBeGreaterThanOrEqual(1);
      expect(def.editorFields.length).toBeGreaterThan(0);
      expect(() => def.configSchema.parse(def.defaultConfig)).not.toThrow();
      expect(getWebsiteComponentDefinition(def.key)).toBeDefined();
    }
  });

  it("exposes all 15 Phase 12 editor field metadata types across registries", () => {
    const discoveredTypes = new Set<string>();
    const collectFields = (fields: readonly EditorFieldDefinition[]) => {
      for (const field of fields) {
        discoveredTypes.add(field.type);
        if (field.itemFields) collectFields(field.itemFields);
      }
    };

    for (const def of websiteComponentRegistry) collectFields(def.editorFields);
    for (const hdr of headerRegistry) collectFields(hdr.editorFields);
    for (const ftr of footerRegistry) collectFields(ftr.editorFields);

    for (const fieldType of expectedEditorTypes) {
      expect(discoveredTypes.has(fieldType)).toBe(true);
    }
  });

  it("registers 10 headers, 10 footers, 7 layouts, and extensible page type catalog", () => {
    expect(headerRegistry).toHaveLength(10);
    expect(footerRegistry).toHaveLength(10);
    expect(headerRegistry.map((h) => h.key)).toEqual(
      expect.arrayContaining([
        "classic",
        "modern",
        "academic",
        "minimal",
        "transparent",
        "mega-menu",
      ]),
    );
    expect(footerRegistry.map((f) => f.key)).toEqual(
      expect.arrayContaining([
        "classic",
        "modern",
        "academic",
        "contact",
        "large-premium",
        "newsletter-ready",
      ]),
    );
    expect(Object.keys(pageLayoutDefinitions)).toEqual([
      "standard",
      "narrow",
      "landing",
      "sidebar",
      "hero-first",
      "grid",
      "editorial",
    ]);
    expect(websitePageTypeRegistry.length).toBeGreaterThanOrEqual(20);
    expect(
      websitePageTypeRegistry.find((page) => page.type === "online-application")?.phase11Supported,
    ).toBe(true);
  });

  it("validates all 20+ complete 7-page templates and 6+ fictional demo school snapshots", () => {
    expect(websiteTemplateRegistry.length).toBeGreaterThanOrEqual(20);
    expect(demoSchoolConfigs.length).toBeGreaterThanOrEqual(6);

    for (const tpl of websiteTemplateRegistry) {
      expect(tpl.pages).toHaveLength(7);
      for (const page of tpl.pages) {
        const result = validatePageSections(page.sections);
        expect(result.diagnostics, `${tpl.key}/${page.slug}`).toEqual([]);
        expect(result.valid).toBe(true);
      }
    }

    const renderedThemes = new Set<string>();
    for (const school of demoSchoolConfigs) {
      const built = buildDemoSchoolSnapshot(school.slug ?? "");
      expect(releaseSnapshotSchema.parse(built.snapshot)).toBeTruthy();
      expect(built.snapshot.pages).toHaveLength(7);
      if (built.snapshot.theme.colors.primary) {
        renderedThemes.add(built.snapshot.theme.colors.primary);
      }
    }
    expect(renderedThemes.size).toBeGreaterThanOrEqual(6);
  });

  it("includes the documented Sunrise school code used by mobile discovery", () => {
    expect(demoSchoolConfigs.find((school) => school.schoolCode === "SPS-DEMO-001")).toMatchObject({
      name: "Sunrise Public School",
      slug: "sunrise-demo",
      isDemoFixture: true,
    });
  });
});
