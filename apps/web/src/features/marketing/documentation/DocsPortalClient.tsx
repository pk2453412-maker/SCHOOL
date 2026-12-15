"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Menu,
  Search,
  X,
} from "lucide-react";
import { cn } from "@arclivo/ui";
import { useMarketingLocale } from "@/features/marketing/localization";
import { MarketingBreadcrumb } from "@/features/marketing/shared/MarketingBreadcrumb";
import {
  DOC_SECTION_GROUPS,
  type DocumentationArticle,
} from "./docs-catalog";

function renderInlineCodeSegments(text: string) {
  const parts = text.split(/(`[^`]+`)/g);
  return parts.map((part, idx) =>
    part.startsWith("`") && part.endsWith("`") && part.length > 2 ? (
      <code
        key={idx}
        className="mx-0.5 rounded-[2px] border border-[#DCDCD5] bg-[#F5F3EE] px-1.5 py-0.5 font-mono text-[0.86em] text-[#161B22]"
      >
        {part.slice(1, -1)}
      </code>
    ) : (
      <span key={idx}>{part}</span>
    ),
  );
}

export function DocsPortalClient({
  articles,
  activeDoc,
  previous,
  next,
}: {
  articles: readonly DocumentationArticle[];
  activeDoc: DocumentationArticle;
  previous: DocumentationArticle | null;
  next: DocumentationArticle | null;
}) {
  const { pick } = useMarketingLocale();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedProduct, setSelectedProduct] = useState("ALL");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const products = useMemo(
    () => ["ALL", ...Array.from(new Set(articles.map((a) => a.productLabel)))],
    [articles],
  );

  const filteredArticles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return articles.filter((doc) => {
      if (selectedProduct !== "ALL" && doc.productLabel !== selectedProduct) return false;
      if (!q) return true;
      return `${doc.title} ${doc.summary} ${doc.productLabel} ${doc.groupId}`
        .toLowerCase()
        .includes(q);
    });
  }, [articles, searchQuery, selectedProduct]);

  const activeGroup = DOC_SECTION_GROUPS.find((g) => g.id === activeDoc.groupId);

  function renderSidebarNav() {
    return (
      <div className="space-y-5">
        <div className="space-y-2.5">
          <label className="relative block">
            <Search
              className="pointer-events-none absolute top-2.5 left-2.5 size-3.5 text-[#565D69]"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Search documentation articles"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search docs..."
              className="w-full rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE] py-1.5 pr-2.5 pl-8 text-xs text-[#161B22]"
            />
          </label>

          <label className="block text-[11px] font-medium text-[#565D69]">
            Product Area
            <select
              value={selectedProduct}
              onChange={(e) => setSelectedProduct(e.target.value)}
              className="mt-1 w-full rounded-[3px] border border-[#DCDCD5] bg-white px-2 py-1.5 text-xs text-[#161B22]"
            >
              {products.map((p) => (
                <option key={p} value={p}>
                  {p === "ALL" ? "All Products" : p}
                </option>
              ))}
            </select>
          </label>
        </div>

        <nav aria-label="Documentation tree navigation" className="space-y-5">
          {DOC_SECTION_GROUPS.map((group) => {
            const groupDocs = filteredArticles.filter((a) => a.groupId === group.id);
            if (groupDocs.length === 0) return null;

            return (
              <div key={group.id} className="space-y-1.5">
                <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#3156D8]">
                  {group.title}
                </p>
                <ul className="space-y-1 border-l border-[#DCDCD5] pl-3 text-xs">
                  {groupDocs.map((item) => {
                    const isActive = item.slug === activeDoc.slug;
                    return (
                      <li key={item.slug}>
                        <Link
                          href={`/docs/${item.slug}`}
                          aria-current={isActive ? "page" : undefined}
                          onClick={() => setMobileNavOpen(false)}
                          className={cn(
                            "block rounded-[2px] py-1 px-1.5 transition-colors",
                            isActive
                              ? "bg-[#E8EEFF] font-semibold text-[#161B22]"
                              : "text-[#565D69] hover:text-[#161B22]",
                          )}
                        >
                          {item.title}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}

          {filteredArticles.length === 0 ? (
            <p className="text-xs text-[#565D69]">
              No matching documentation pages. Try resetting filters or open Help Center.
            </p>
          ) : null}
        </nav>
      </div>
    );
  }

  return (
    <main id="main-content" className="min-h-screen bg-[#F5F3EE]">
      {/* Documentation Header Strip */}
      <section className="border-b border-[#DCDCD5] bg-[#FFFFFF]">
        <div className="marketing-container pt-6 pb-8 lg:pt-10 lg:pb-10">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <MarketingBreadcrumb
              items={[
                { label: "Home", href: "/" },
                { label: "Documentation", href: "/docs" },
                { label: activeGroup?.title ?? "Reference" },
              ]}
            />

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setMobileNavOpen((prev) => !prev)}
                aria-expanded={mobileNavOpen}
                className="cursor-pointer inline-flex items-center gap-1.5 rounded-[3px] border border-[#161B22] bg-white px-3 py-1.5 text-xs font-semibold text-[#161B22] lg:hidden"
              >
                {mobileNavOpen ? <X className="size-3.5" /> : <Menu className="size-3.5" />}
                <span>Docs Menu</span>
              </button>

              <Link
                href="/getting-started"
                className="inline-flex items-center gap-1.5 rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE] px-3 py-1.5 text-xs font-medium text-[#161B22] hover:border-[#3156D8]"
              >
                Role Onboarding
              </Link>
              <Link
                href="/help"
                className="inline-flex items-center gap-1.5 rounded-[3px] border border-[#DCDCD5] bg-white px-3 py-1.5 text-xs font-medium text-[#161B22] hover:border-[#3156D8]"
              >
                Help Center
              </Link>
            </div>
          </div>

          <div className="mt-4 max-w-3xl space-y-2">
            <div className="flex flex-wrap items-center gap-2.5 font-mono text-[11px] uppercase">
              <span className="font-semibold text-[#3156D8]">
                THE ARCLIVO KNOWLEDGE ARCHIVE · {activeDoc.versionLabel}
              </span>
              <span className="text-[#565D69]">· Reviewed {activeDoc.lastReviewed}</span>
            </div>
            <h1 className="marketing-section-h2 text-[#161B22]">
              {activeDoc.title}
            </h1>
            <p className="text-base leading-relaxed text-[#565D69]">
              {activeDoc.summary}
            </p>
          </div>
        </div>
      </section>

      {/* Main Three-Column Documentation Frame */}
      <section className="marketing-container py-8 lg:py-12">
        {mobileNavOpen ? (
          <div className="mb-6 rounded-[4px] border border-[#161B22] bg-[#FFFFFF] p-4 lg:hidden">
            {renderSidebarNav()}
          </div>
        ) : null}

        <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
          {/* Left Desktop Navigation Tree */}
          <aside className="hidden lg:block lg:col-span-3 rounded-[4px] border border-[#DCDCD5] bg-[#FFFFFF] p-5 sticky top-24 max-h-[calc(100vh-7.5rem)] overflow-y-auto">
            {renderSidebarNav()}
          </aside>

          {/* Center Reading Article */}
          <article className="rounded-[4px] border border-[#DCDCD5] bg-[#FFFFFF] p-6 sm:p-10 lg:col-span-6 space-y-8">
            {activeDoc.previewNotice ? (
              <div className="flex items-start gap-3 rounded-[3px] border border-[#E3B252] bg-[#FFCB70]/25 p-4 text-xs text-[#3D2800]">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <div>
                  <p className="font-semibold">Architecture Preview Disclosure</p>
                  <p className="mt-1 leading-relaxed">{activeDoc.previewNotice}</p>
                </div>
              </div>
            ) : null}

            {activeDoc.helpCanonicalSlug ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-[3px] border border-[#DCDCD5] bg-[#FAF9F5] px-4 py-2.5 text-xs">
                <span className="text-[#565D69]">
                  Looking for quick step-by-step troubleshooting instructions?
                </span>
                <Link
                  href={`/help/${activeDoc.helpCanonicalSlug}`}
                  className="font-semibold text-[#3156D8] hover:underline"
                >
                  Open Task Guide in Help Center →
                </Link>
              </div>
            ) : null}

            {activeDoc.blocks.map((block) => (
              <section
                key={block.id}
                id={block.id}
                className="scroll-mt-24 space-y-3 border-b border-[#DCDCD5] pb-7 last:border-b-0 last:pb-0"
              >
                <h2 className="marketing-h3 text-[#161B22]">{block.heading}</h2>
                {block.paragraphs.map((p, idx) => (
                  <p key={idx} className="marketing-reading-measure text-sm sm:text-base leading-relaxed text-[#3F4652]">
                    {renderInlineCodeSegments(p)}
                  </p>
                ))}
                {block.steps ? (
                  <ol className="mt-3 space-y-2">
                    {block.steps.map((step, sIdx) => (
                      <li
                        key={sIdx}
                        className="flex items-start gap-3 rounded-[3px] border border-[#DCDCD5] bg-[#FAF9F5] p-3 text-xs sm:text-sm text-[#161B22]"
                      >
                        <span className="flex size-5 shrink-0 items-center justify-center rounded-[2px] bg-[#161B22] font-mono text-[10px] font-bold text-white">
                          {sIdx + 1}
                        </span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ol>
                ) : null}
                {block.codeExample ? (
                  <pre className="overflow-x-auto rounded-[3px] border border-[#2C3442] bg-[#161B22] p-3.5 font-mono text-xs text-[#BCE6CB]">
                    <code>{block.codeExample}</code>
                  </pre>
                ) : null}
              </section>
            ))}

            {/* Pagination Prev/Next */}
            <nav
              aria-label="Documentation pagination"
              className="grid gap-4 border-t border-[#DCDCD5] pt-6 sm:grid-cols-2"
            >
              {previous ? (
                <Link
                  href={`/docs/${previous.slug}`}
                  className="rounded-[3px] border border-[#DCDCD5] p-3.5 hover:border-[#161B22]"
                >
                  <span className="font-mono text-[10px] uppercase text-[#565D69]">Previous Topic</span>
                  <span className="mt-1 flex items-center gap-1 text-xs font-semibold text-[#161B22]">
                    <ArrowLeft className="size-3.5" aria-hidden="true" />
                    {previous.title}
                  </span>
                </Link>
              ) : (
                <div />
              )}
              {next ? (
                <Link
                  href={`/docs/${next.slug}`}
                  className="rounded-[3px] border border-[#DCDCD5] p-3.5 text-right hover:border-[#161B22]"
                >
                  <span className="font-mono text-[10px] uppercase text-[#565D69]">Next Topic</span>
                  <span className="mt-1 flex items-center justify-end gap-1 text-xs font-semibold text-[#161B22]">
                    {next.title}
                    <ArrowRight className="size-3.5" aria-hidden="true" />
                  </span>
                </Link>
              ) : (
                <div />
              )}
            </nav>
          </article>

          {/* Right Table of Contents & Related Links */}
          <aside className="space-y-5 lg:col-span-3 lg:sticky lg:top-24">
            <div className="rounded-[4px] border border-[#DCDCD5] bg-[#FFFFFF] p-5 space-y-3">
              <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#3156D8]">
                On This Page
              </p>
              <nav aria-label="Documentation section headings" className="space-y-2 text-xs">
                {activeDoc.blocks.map((block, bIdx) => (
                  <a
                    key={block.id}
                    href={`#${block.id}`}
                    className="block text-[#565D69] hover:text-[#161B22]"
                  >
                    {bIdx + 1}. {block.heading}
                  </a>
                ))}
              </nav>
            </div>

            {activeDoc.relatedSlugs.length > 0 ? (
              <div className="rounded-[4px] border border-[#DCDCD5] bg-[#FFFFFF] p-5 space-y-2.5 text-xs">
                <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#565D69]">
                  Related References
                </p>
                {activeDoc.relatedSlugs.map((relSlug) => {
                  const found = articles.find((a) => a.slug === relSlug);
                  if (!found) return null;
                  return (
                    <Link
                      key={found.slug}
                      href={`/docs/${found.slug}`}
                      className="flex items-center gap-1.5 font-medium text-[#3156D8] hover:underline"
                    >
                      <BookOpen className="size-3.5 shrink-0" aria-hidden="true" />
                      <span>{found.title}</span>
                    </Link>
                  );
                })}
              </div>
            ) : null}

            <div className="rounded-[4px] border border-[#DCDCD5] bg-[#FAF9F5] p-5 text-xs space-y-2">
              <p className="font-semibold text-[#161B22]">
                {pick({
                  en: "Documentation Archive Scope",
                  hi: "प्रलेखन दायरा",
                })}
              </p>
              <p className="text-[#565D69]">
                Reference guides describe verified monorepo architecture ({articles.length} published pages). Unverified drafts stay isolated from public discovery.
              </p>
            </div>
          </aside>
        </div>
      </section>
    </main>
  );
}
