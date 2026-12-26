import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BlogIndexPage } from "../blog/BlogIndexPage";
import { BlogArticlePage } from "../blog/BlogArticlePage";
import { blogArticlesCatalog } from "../blog/blog-catalog";
import { ResourcesJournalPage } from "../resources/ResourcesJournalPage";
import { resourceCategories } from "../resources/resource-catalog";
import { HelpCenterPage } from "../help-center/HelpCenterPage";
import { helpDocumentationCatalog } from "../help-center/help-catalog";
import { DocsPortalClient, listPublishedDocs } from "../documentation";
import { FaqDirectoryPage } from "../legal/FaqDirectoryPage";
import { LegalDocumentView } from "../legal/LegalDocumentView";
import { legalDocumentsCatalog } from "../legal/legal-documents-data";
import { buildMarketingSitemapPaths } from "../content/sitemap-paths";
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
function search(value: string) {
  fireEvent.change(screen.getByRole("searchbox"), { target: { value } });
}
describe("Public reading and support", () => {
  it("filters and restores the blog without hiding the featured article", () => {
    render(<BlogIndexPage />);
    const first = blogArticlesCatalog[0]!;
    search("unmatched-query-1234");
    expect(screen.getByText(/no matches/i)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Clear all filters/i }));
    search(first.title);
    expect(screen.getByRole("status").textContent).toMatch(/^1 result$/);
    expect(screen.getByRole("link", { name: "Read article" }).getAttribute("href")).toBe(
      "/blog/" + first.slug,
    );
  });
  it("connects every article section to the contents list", () => {
    for (const article of blogArticlesCatalog) {
      const { container } = render(<BlogArticlePage article={article} />);
      const nav = within(screen.getByRole("navigation", { name: "In this article" }));
      for (const link of nav.getAllByRole("link"))
        expect(container.querySelector(link.getAttribute("href")!)).toBeTruthy();
      cleanup();
    }
  });
  it("shows CMS resources even without a cover photo", () => {
    const { container } = render(
      <ResourcesJournalPage
        articles={[
          {
            slug: "new-guide",
            title: "Admissions at your school",
            categorySlug: resourceCategories[0]!.slug,
            summary: "Planning a term",
            subtitle: "",
            readingMinutes: 4,
            publishedAt: "2026-01-01",
            featured: false,
            byline: "School team",
          },
        ]}
      />,
    );
    search("planning");
    expect(container.querySelector('a[href="/resources/new-guide"]')).toBeTruthy();
    search("unknown-topic");
    expect(container.querySelector('a[href="/resources/new-guide"]')).toBeNull();
  });
  it("filters help by category and recovers from empty search", () => {
    const first = helpDocumentationCatalog[0]!;
    const { container } = render(
      <HelpCenterPage articles={helpDocumentationCatalog} initialCategory={first.categorySlug} />,
    );
    expect(container.querySelector('a[href="/help/' + first.slug + '"]')).toBeTruthy();
    search("unknown-topic");
    fireEvent.click(screen.getByRole("button", { name: "Clear all filters" }));
    expect(screen.getByRole("status").textContent).toContain(
      String(helpDocumentationCatalog.length),
    );
  });
  it("opens the documentation menu and filters published pages", () => {
    const docs = listPublishedDocs();
    const first = docs[0]!;
    render(<DocsPortalClient articles={docs} activeDoc={first} next={docs[1]!} previous={null} />);
    const toggle = screen.getByRole("button", { name: /browse & search docs/i });
    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    search(first.title);
    const nav = within(screen.getByRole("navigation", { name: /Documentation tree/ }));
    expect(nav.getByRole("link", { name: first.title }).getAttribute("aria-current")).toBe("page");
    search("Academic Sessions");
    expect(nav.getAllByRole("link")[0]?.textContent).toBe("Academic Sessions");
    search("unmatched-query-1234");
    expect(nav.queryAllByRole("link")).toHaveLength(0);
  });
  it("opens and closes individual FAQ answers", () => {
    render(<FaqDirectoryPage />);
    const button = screen.getAllByRole("button", { expanded: false })[0]!;
    fireEvent.click(button);
    const answer = document.getElementById(button.getAttribute("aria-controls")!)!;
    expect(answer.hidden).toBe(false);
    fireEvent.click(button);
    expect(answer.hidden).toBe(true);
  });
  it("retains policy text, approval status, anchors and a print action", () => {
    const print = vi.spyOn(window, "print").mockImplementation(() => {});
    for (const policy of Object.values(legalDocumentsCatalog)) {
      render(<LegalDocumentView document={policy} />);
      expect(screen.getByRole("note").textContent).toContain(policy.reviewNotice);
      for (const section of policy.sections)
        for (const paragraph of section.body)
          expect(document.getElementById(section.id)?.textContent).toContain(paragraph);
      fireEvent.click(screen.getByRole("button", { name: /Print policy/i }));
      cleanup();
    }
    expect(print).toHaveBeenCalledTimes(Object.keys(legalDocumentsCatalog).length);
  });
  it("includes both public directories in the sitemap", () => {
    const paths = buildMarketingSitemapPaths();
    expect(paths).toContain("/products");
    expect(paths).toContain("/solutions");
  });
});
