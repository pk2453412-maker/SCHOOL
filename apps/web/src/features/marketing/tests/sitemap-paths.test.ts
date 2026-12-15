import { describe, expect, it } from "vitest";
import { buildMarketingSitemapPaths } from "../content/sitemap-paths";

describe("marketing sitemap paths", () => {
  it("includes available pages and templates, and omits drafts and aliases", () => {
    const paths = buildMarketingSitemapPaths();

    expect(paths).toContain("/");
    expect(paths).toContain("/studio");
    expect(paths).toContain("/studio/website");
    expect(paths).toContain("/studio/mobile-app");
    expect(paths).toContain("/demo/school");
    expect(paths).toContain("/tour");
    expect(paths).toContain("/tools");
    expect(paths).toContain("/tools/readiness");
    expect(paths).toContain("/tools/software-cost");
    expect(paths).toContain("/tools/fee-calculator");
    expect(paths).toContain("/tools/erp-selector");
    expect(paths).toContain("/tools/website-audit");
    expect(paths).toContain("/compare");
    expect(paths).toContain("/templates/modern-premium");
    expect(paths).toContain("/about");
    expect(paths).toContain("/company/vision");
    expect(paths).toContain("/technology");
    expect(paths).toContain("/brand");
    expect(paths).toContain("/changelog");
    expect(paths).toContain("/changelog/personalized-school-studio-demo-and-free-tools");
    expect(paths).toContain("/roadmap");
    expect(paths).toContain("/implementation");
    expect(paths).toContain("/docs");
    expect(paths).toContain("/docs/getting-started/platform-overview");
    expect(paths).toContain("/getting-started");
    expect(paths).toContain("/academy");
    expect(paths).toContain("/academy/introduction-to-arclivo-school-cloud");
    expect(paths).toContain("/customers");
    expect(paths).toContain("/status");
    expect(paths).toContain("/status/incidents");
    expect(paths).toContain("/resources/practical-guide-to-digital-school-management");
    expect(paths).toContain("/help/school-login-and-workspace-switching");
    expect(paths).not.toContain("/resources/organizing-school-admission-workflows");
    expect(paths).not.toContain("/docs/internal/unreleased-draft-guide");
    expect(paths).not.toContain("/changelog/internal-unapproved-draft-release-note");
    expect(paths).not.toContain("/privacy-policy");
    expect(new Set(paths).size).toBe(paths.length);
  });

  it("adds only explicit published CMS paths supplied by the public query", () => {
    const paths = buildMarketingSitemapPaths({
      cmsResources: [{ slug: "published-board-guide" }],
      cmsHelp: [{ slug: "published-login-guide" }],
      cmsDocs: [{ slug: "getting-started/cms-published-doc" }],
      cmsChangelog: [{ slug: "cms-published-release" }],
    });

    expect(paths).toContain("/resources/published-board-guide");
    expect(paths).toContain("/help/published-login-guide");
    expect(paths).toContain("/docs/getting-started/cms-published-doc");
    expect(paths).toContain("/changelog/cms-published-release");
  });
});
