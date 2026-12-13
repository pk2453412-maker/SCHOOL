import { describe, expect, it } from "vitest";
import {
  auditThemeContrast,
  getContrastRatio,
  isReservedPageSlug,
  isSafeHref,
  migrateSectionEnvelope,
  normalizePageSlug,
  normalizeWebsiteTheme,
  parseSafeRichText,
  pickAccessibleForeground,
  sanitizeHref,
  websiteFooterConfigSchema,
  websiteHeaderConfigSchema,
  websiteNavigationSchema,
  websitePageContentSchema,
  websiteThemeSchema,
} from "../src";

describe("website-builder schemas, sanitization & migrations", () => {
  it("validates theme schema and applies safe accessible contrast defaults", () => {
    const parsed = websiteThemeSchema.parse({
      colors: { primary: "#1E3A8A", background: "#FFFFFF" },
      typography: { headingFont: "geist", bodyFont: "inter", scale: "standard" },
      layout: { maxWidth: "wide", sectionSpacing: "comfortable" },
      appearance: { buttonStyle: "solid", cardStyle: "bordered", animation: "fade" },
    });
    const normalized = normalizeWebsiteTheme(parsed);
    expect(normalized.colors.buttonText).toBe("#FFFFFF");
    expect(pickAccessibleForeground("#FEF08A")).toBe("#0F172A");
    expect(getContrastRatio("#111827", "#FFFFFF")).toBeGreaterThan(10);

    const audit = auditThemeContrast(normalized);
    expect(audit.passed).toBe(true);

    const poorContrast = normalizeWebsiteTheme({
      colors: { primary: "#CBD5E1", background: "#FFFFFF", text: "#E2E8F0" },
    });
    expect(auditThemeContrast(poorContrast).passed).toBe(false);
  });

  it("rejects unsafe scripts, css injection patterns, and malicious URLs", () => {
    expect(isSafeHref("/admissions")).toBe(true);
    expect(isSafeHref("https://school.example.org/about")).toBe(true);
    expect(isSafeHref("javascript:alert(1)")).toBe(false);
    expect(isSafeHref("//evil.example.com")).toBe(false);
    expect(isSafeHref("http://insecure.example.com")).toBe(false);
    expect(sanitizeHref("javascript:alert(1)", "/")).toBe("/");

    expect(() =>
      websiteHeaderConfigSchema.parse({
        variant: "classic",
        announcement: "<script>alert(1)</script>",
      }),
    ).toThrow();

    expect(() =>
      websiteFooterConfigSchema.parse({
        variant: "classic",
        privacyPolicyHref: "javascript:void(0)",
      }),
    ).toThrow();

    expect(() =>
      websiteNavigationSchema.parse([
        {
          label: "About",
          href: "/about",
          children: [{ label: "Bad", href: "data:text/html,<script>" }],
        },
      ]),
    ).toThrow();
  });

  it("normalizes page slugs and blocks reserved and traversal paths", () => {
    expect(normalizePageSlug("/")).toEqual({ slug: "", reserved: false, valid: true });
    expect(normalizePageSlug("home")).toEqual({ slug: "", reserved: false, valid: true });
    expect(normalizePageSlug("/About/Principal/")).toEqual({
      slug: "about/principal",
      reserved: false,
      valid: true,
    });
    expect(normalizePageSlug("admin/settings")).toEqual({
      slug: "admin/settings",
      reserved: true,
      valid: false,
    });
    expect(normalizePageSlug("../../etc/passwd").valid).toBe(false);
    expect(isReservedPageSlug("/api/v1/school")).toBe(true);
    expect(isReservedPageSlug("admissions")).toBe(false);
  });

  it("parses safe structured rich text while stripping raw HTML and dangerous links", () => {
    const blocks = parseSafeRichText(
      [
        "## Welcome <b>School</b>",
        "",
        "Read our **policy** and [apply](/admissions) or ignore [bad](javascript:alert(1)).",
        "",
        "- First *highlight*",
        "- Second point",
      ].join("\n"),
    );

    expect(blocks).toHaveLength(3);
    expect(blocks[0]).toEqual({
      type: "heading",
      level: 2,
      runs: [{ type: "text", text: "Welcome School" }],
    });
    expect(blocks[1]?.type).toBe("paragraph");
    const serialized = JSON.stringify(blocks);
    expect(serialized).not.toContain("<b>");
    expect(serialized).not.toContain("javascript:");
    expect(serialized).toContain('"/admissions"');
  });

  it("deterministically migrates legacy component keys and field aliases", () => {
    const migratedHero = migrateSectionEnvelope({
      id: "11111111-1111-4111-8111-111111111111",
      componentId: "hero",
      version: 1,
      config: { title: "Sunrise Academy", ctaLabel: "Apply", ctaHref: "/admissions" },
    });
    expect(migratedHero.componentKey).toBe("hero.full-width");
    expect(migratedHero.migratedFrom).toBe("hero@1");
    expect(migratedHero.props).toMatchObject({
      heading: "Sunrise Academy",
      primaryLabel: "Apply",
      primaryHref: "/admissions",
    });

    const migratedSplit = migrateSectionEnvelope({
      id: "11111111-1111-4111-8111-111111111112",
      component: "hero.split-image",
      version: 1,
      props: {
        heading: "Learn More",
        primaryButton: { label: "Explore Admissions", href: "/admissions" },
      },
    });
    expect(migratedSplit.props.primaryLabel).toBe("Explore Admissions");
    expect(migratedSplit.props.primaryHref).toBe("/admissions");
  });

  it("rejects unregistered components and arbitrary string injection in sections", () => {
    expect(() =>
      websitePageContentSchema.parse({
        version: 1,
        sections: [
          {
            id: "11111111-1111-4111-8111-111111111111",
            component: "custom-widget-evil",
            config: { heading: "Hello" },
          },
        ],
      }),
    ).toThrow();
  });
});
