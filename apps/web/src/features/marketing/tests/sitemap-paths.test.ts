import { describe, expect, it } from "vitest";
import { buildMarketingSitemapPaths } from "../content/sitemap-paths";

describe("marketing sitemap paths", () => {
  it("includes available pages and templates, and omits drafts and aliases", () => {
    const paths = buildMarketingSitemapPaths();

    expect(paths).toContain("/");
    expect(paths).toContain("/templates/modern-premium");
    expect(paths).toContain("/resources/practical-guide-to-digital-school-management");
    expect(paths).toContain("/help/school-login-and-workspace-switching");
    expect(paths).not.toContain("/resources/organizing-school-admission-workflows");
    expect(paths).not.toContain("/privacy-policy");
    expect(new Set(paths).size).toBe(paths.length);
  });

  it("adds only explicit published CMS paths supplied by the public query", () => {
    const paths = buildMarketingSitemapPaths({
      cmsResources: [{ slug: "published-board-guide" }],
      cmsHelp: [{ slug: "published-login-guide" }],
    });

    expect(paths).toContain("/resources/published-board-guide");
    expect(paths).toContain("/help/published-login-guide");
  });
});
