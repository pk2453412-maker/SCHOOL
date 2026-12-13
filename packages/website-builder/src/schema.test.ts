import { describe, expect, it } from "vitest";
import {
  websiteThemeSchema,
  websiteNavigationSchema,
  websitePageContentSchema,
} from "./schema";
import { websiteComponentRegistry } from "./registry";
import { websiteTemplateRegistry } from "./templates";

describe("school website configuration validation", () => {
  it("accepts known reusable section identifiers and plain text config", () => {
    expect(
      websitePageContentSchema.parse({
        version: 1,
        sections: [
          {
            id: "62b5f211-2177-4e84-9d99-a138a4d94c82",
            componentId: "hero",
            config: { title: "Welcome", ctaLabel: "Learn more" },
          },
        ],
      }).sections,
    ).toHaveLength(1);
  });

  it("rejects unknown components, executable markup, and script URLs", () => {
    const section = {
      id: "62b5f211-2177-4e84-9d99-a138a4d94c82",
      componentId: "hero",
      config: { title: "<script>alert(1)</script>" },
    };
    expect(() => websitePageContentSchema.parse({ version: 1, sections: [section] })).toThrow();
    expect(() =>
      websitePageContentSchema.parse({
        version: 1,
        sections: [{ ...section, componentId: "custom-script" }],
      }),
    ).toThrow();
  });

  it("rejects unsafe navigation targets", () => {
    expect(() =>
      websiteNavigationSchema.parse([{ label: "Open", href: "javascript:alert(1)" }]),
    ).toThrow();
    expect(() => websiteNavigationSchema.parse([{ label: "Open", href: "//example.org" }])).toThrow();
  });

  it("provides safe theme defaults and at least twenty reusable templates", () => {
    expect(websiteTemplateRegistry.length).toBeGreaterThanOrEqual(20);
    expect(websiteComponentRegistry.length).toBeGreaterThanOrEqual(110);
    expect(websiteThemeSchema.parse({
      colors: { primary: "#172554", background: "#FFFFFF" },
      fonts: { heading: "system-serif", body: "inter" },
    }).colors.primary).toBe("#172554");
  });
});
