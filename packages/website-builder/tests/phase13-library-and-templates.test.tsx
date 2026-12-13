import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import {
  SectionRenderer,
  WebsiteFooter,
  WebsiteHeader,
  WebsiteRenderer,
  applyVariationToTheme,
  buildComponentThumbnailDataUri,
  buildDemoSchoolSnapshot,
  demoSchoolConfigs,
  footerRegistry,
  generatePhase13InventoryManifest,
  headerRegistry,
  isSafeApprovedMapEmbedUrl,
  isSafePosterOrMediaUrl,
  migrateSectionEnvelope,
  normalizeWebsiteTheme,
  releaseSnapshotSchema,
  resolvePublicNavigation,
  websiteComponentRegistry,
  websiteTemplateRegistry,
} from "../src";
import { validatePageSections } from "../src/server";

describe("Phase 13 Component Library, 20 Templates, Security & Manifest Verification", () => {
  it("meets or exceeds all Phase 13 component and template inventory targets with zero incomplete entries", () => {
    const manifest = generatePhase13InventoryManifest();

    expect(manifest.incompleteComponents).toEqual([]);
    expect(manifest.counts.headers).toBe(10);
    expect(manifest.counts.footers).toBe(10);
    expect(manifest.counts.bySectionCategory.hero ?? 0).toBeGreaterThanOrEqual(20);
    expect(manifest.counts.bySectionCategory.about ?? 0).toBeGreaterThanOrEqual(10);
    expect(manifest.counts.bySectionCategory.academics ?? 0).toBeGreaterThanOrEqual(10);
    expect(manifest.counts.bySectionCategory.facilities ?? 0).toBeGreaterThanOrEqual(10);
    expect(manifest.counts.bySectionCategory.gallery ?? 0).toBeGreaterThanOrEqual(10);
    expect(manifest.counts.bySectionCategory.testimonials ?? 0).toBeGreaterThanOrEqual(5);
    expect(manifest.counts.bySectionCategory.admissions ?? 0).toBeGreaterThanOrEqual(10);
    expect(manifest.counts.bySectionCategory.contact ?? 0).toBeGreaterThanOrEqual(10);
    expect(manifest.counts.bySectionCategory.statistics ?? 0).toBeGreaterThanOrEqual(5);
    expect(manifest.counts.bySectionCategory.announcements ?? 0).toBeGreaterThanOrEqual(5);
    expect(manifest.counts.bySectionCategory.additional ?? 0).toBeGreaterThanOrEqual(15);
    expect(manifest.counts.totalComponents).toBeGreaterThanOrEqual(130);
    expect(manifest.counts.templates).toBeGreaterThanOrEqual(20);
  });

  it("renders all 10 headers and all 10 footers cleanly without throwing", () => {
    const demo = buildDemoSchoolSnapshot("sunrise-public-school");
    const school = demo.snapshot.school!;
    const navigation = resolvePublicNavigation(demo.snapshot.navigation, { currentPageSlug: "" });

    for (const h of headerRegistry) {
      const markup = renderToStaticMarkup(
        <WebsiteHeader
          variant={h.key}
          config={{
            variant: h.key,
            sticky: h.supportsSticky,
            showLogo: true,
            showSchoolName: true,
            showLoginLink: true,
            announcement: "Notice bar test",
            topBarPhone: "+1-555-0100",
            topBarEmail: "info@school.example.org",
            topBarHours: "Mon-Fri 8am-4pm",
            callToAction: { label: "Admissions", href: "/admissions" },
          }}
          school={school}
          navigation={navigation}
        />,
      );
      expect(markup).toContain(school.schoolName);
      expect(markup).toContain("<header");
      expect(buildComponentThumbnailDataUri({ componentKey: h.componentKey, category: "header" })).toContain(
        "data:image/svg+xml",
      );
    }

    for (const f of footerRegistry) {
      const markup = renderToStaticMarkup(
        <WebsiteFooter
          variant={f.key}
          config={{
            variant: f.key,
            description: "Campus public description.",
            address: "100 Campus Way",
            phone: "+1-555-0100",
            email: "office@school.example.org",
            officeHours: "Mon-Fri",
            showAddress: true,
            showContactDetails: true,
            showPlatformBranding: true,
          }}
          school={school}
          navigation={navigation}
        />,
      );
      expect(markup).toContain(school.schoolName);
      expect(markup).toContain("<footer");
      expect(buildComponentThumbnailDataUri({ componentKey: f.componentKey, category: "footer" })).toContain(
        "data:image/svg+xml",
      );
    }
  });

  it("validates, generates SVG thumbnails, and renders every single registered section component across mobile & desktop", () => {
    const demo = buildDemoSchoolSnapshot("sunrise-public-school");
    const theme = normalizeWebsiteTheme(demo.snapshot.theme);
    const school = demo.snapshot.school!;

    for (const def of websiteComponentRegistry) {
      const parsed = def.configSchema.safeParse(def.defaultConfig);
      expect(parsed.success, `Schema failed for ${def.key}`).toBe(true);
      expect(def.editorFields.length, `Missing editorFields for ${def.key}`).toBeGreaterThan(0);

      const thumb = buildComponentThumbnailDataUri({
        componentKey: def.key,
        category: def.category,
      });
      expect(thumb.startsWith("data:image/svg+xml")).toBe(true);

      for (const breakpoint of ["mobile", "desktop"] as const) {
        const html = renderToStaticMarkup(
          <SectionRenderer
            section={{
              id: "11111111-1111-4111-8111-111111111999",
              component: def.key,
              componentId: def.key,
              version: def.version,
              enabled: true,
              order: 0,
              config: def.defaultConfig as Record<string, unknown>,
            }}
            index={0}
            theme={theme}
            media={{}}
            school={school}
            mode="published"
            activeBreakpoint={breakpoint}
          />,
        );
        expect(html.length, `Empty markup for ${def.key} at ${breakpoint}`).toBeGreaterThan(20);
        expect(html).not.toContain("<script");
      }
    }
  });

  it("validates all 20 templates across all 7 pages, verifies distinct variations, and renders all 7 demo schools", () => {
    expect(websiteTemplateRegistry).toHaveLength(20);
    expect(demoSchoolConfigs.length).toBeGreaterThanOrEqual(6);

    const renderedHeaders = new Set<string>();
    const renderedFooters = new Set<string>();
    const renderedThemes = new Set<string>();

    for (const tpl of websiteTemplateRegistry) {
      expect(tpl.pages).toHaveLength(7);
      expect(tpl.thumbnailDataUri).toContain("data:image/svg+xml");

      renderedHeaders.add(tpl.headerVariant);
      renderedFooters.add(tpl.footerVariant);
      if (tpl.theme.colors?.primary) renderedThemes.add(tpl.theme.colors.primary);

      for (const page of tpl.pages) {
        const check = validatePageSections(page.sections);
        const errs = check.diagnostics.filter((d) => d.severity === "error");
        expect(errs, `Validation errors in template ${tpl.key} page "${page.slug}"`).toEqual([]);
        expect(check.valid).toBe(true);
      }

      if (tpl.variations && tpl.variations.length > 0) {
        const varied = applyVariationToTheme(tpl.theme, tpl.variations[0]!);
        expect(varied.colors.primary).toBe(tpl.variations[0]!.primary);
      }
    }

    expect(renderedHeaders.size).toBe(10);
    expect(renderedFooters.size).toBe(10);
    expect(renderedThemes.size).toBeGreaterThanOrEqual(12);

    for (const demoCfg of demoSchoolConfigs) {
      const built = buildDemoSchoolSnapshot(demoCfg.slug);
      expect(releaseSnapshotSchema.parse(built.snapshot)).toBeTruthy();
      const pageHtml = renderToStaticMarkup(
        <WebsiteRenderer
          snapshot={built.snapshot}
          schoolName={built.config.name}
          pageSlug=""
          mode="published"
        />,
      );
      expect(pageHtml).toContain(built.config.name);
      expect(pageHtml).toContain("<header");
      expect(pageHtml).toContain("<footer");
    }
  });

  it("blocks unsafe map embeds, script tags, javascript links, and unknown components while supporting safe migrations", () => {
    expect(isSafeApprovedMapEmbedUrl("https://www.openstreetmap.org/export/embed.html?bbox=0,0,1,1")).toBe(true);
    expect(isSafeApprovedMapEmbedUrl("https://www.google.com/maps/embed?pb=!1m18")).toBe(true);
    expect(isSafeApprovedMapEmbedUrl("https://evil.example.com/embed")).toBe(false);
    expect(isSafeApprovedMapEmbedUrl("javascript:alert(1)")).toBe(false);

    expect(isSafePosterOrMediaUrl("/api/public/website-media/school/asset")).toBe(true);
    expect(isSafePosterOrMediaUrl("javascript:alert(1)")).toBe(false);
    expect(isSafePosterOrMediaUrl("data:text/html,<script>alert(1)</script>")).toBe(false);

    const maliciousValidation = validatePageSections([
      {
        id: "22222222-2222-4222-8222-222222222222",
        component: "hero.split-image",
        componentId: "hero.split-image",
        version: 1,
        enabled: true,
        order: 0,
        config: {
          heading: "<script>alert(1)</script>",
          primaryLabel: "Click",
          primaryHref: "javascript:alert(1)",
        },
      },
      {
        id: "33333333-3333-4333-8333-333333333333",
        component: "evil.arbitrary-component",
        componentId: "evil.arbitrary-component",
        version: 1,
        enabled: true,
        order: 1,
        config: {},
      },
    ]);
    const errorDiagnostics = maliciousValidation.diagnostics.filter((d) => d.severity === "error");
    expect(maliciousValidation.valid).toBe(false);
    expect(errorDiagnostics.length).toBeGreaterThanOrEqual(2);

    const migrated = migrateSectionEnvelope({
      id: "44444444-4444-4444-8444-444444444444",
      component: "hero",
      version: 1,
      enabled: true,
      order: 0,
      props: { heading: "Legacy migrated heading" },
    });
    expect(migrated.componentKey).toBe("hero.full-width");
    expect(migrated.migratedFrom).toBe("hero@1");
  });
});
