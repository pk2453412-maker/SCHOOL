"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { AlertTriangle, ArrowRight, BookMarked, LifeBuoy, Search } from "lucide-react";
import { cn } from "@arclivo/ui";
import { helpCategories, type HelpCategoryInfo } from "./help-catalog";
import { EditorialReveal, PlateSwitchPanel } from "../motion/MarketingMotion";
import { MarketingBreadcrumb } from "../shared/MarketingBreadcrumb";
import { ContextualConversionBand } from "../shared/ContextualConversionBand";

export interface PublicHelpArticleView {
  slug: string;
  categorySlug: string;
  title: string;
  summary: string;
  productName: string;
  productRoute: string;
  lastReviewed: string;
  curatedPopular?: boolean;
  previewNotice?: string;
}

export function HelpCenterPage({
  articles,
  categories = helpCategories,
}: {
  articles: readonly PublicHelpArticleView[];
  categories?: readonly HelpCategoryInfo[];
}) {
  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");

  const categoryMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of categories) {
      map.set(c.slug, c.title);
    }
    return map;
  }, [categories]);

  const curatedGuides = useMemo(
    () => articles.filter((a) => a.curatedPopular).slice(0, 6),
    [articles],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return articles.filter((item) => {
      const catOk = selectedCategory === "all" || item.categorySlug === selectedCategory;
      const qOk =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        item.productName.toLowerCase().includes(q) ||
        (categoryMap.get(item.categorySlug) ?? item.categorySlug).toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [articles, categoryMap, query, selectedCategory]);

  return (
    <main id="main-content" className="min-h-screen bg-[#F5F3EE]">
      {/* MINIMAL DOCUMENTATION HEADER */}
      <section className="border-b border-[#DCDCD5] bg-[#FFFFFF]">
        <div className="marketing-container pt-10 pb-14 lg:pt-14 lg:pb-16">
          <MarketingBreadcrumb
            items={[
              { label: "Home", href: "/" },
              { label: "Help Center" },
            ]}
          />

          <EditorialReveal className="mt-4 grid gap-8 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-7 space-y-4">
              <p className="marketing-eyebrow">
                Institutional Help Center
              </p>
              <h1 className="marketing-hero-h1 marketing-hero-h1-compact text-[#161B22]">
                Clear operational guidance for every role.
              </h1>
            </div>

            <div className="lg:col-span-5 space-y-3">
              <div className="relative">
                <label htmlFor="help-search" className="sr-only">
                  Search help documentation
                </label>
                <Search
                  className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-[#565D69]"
                  aria-hidden="true"
                />
                <input
                  id="help-search"
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search admissions, attendance, fees, websites, Android, iPhone..."
                  className="h-12 w-full rounded-[3px] border border-[#161B22] bg-[#F5F3EE] pr-4 pl-11 text-sm text-[#161B22] focus:border-[#3156D8]"
                />
              </div>
              <div className="flex flex-wrap gap-2 text-xs">
                <Link
                  href="/docs"
                  className="rounded-[3px] border border-[#DCDCD5] bg-[#FAF9F5] px-2.5 py-1 font-medium text-[#161B22] hover:border-[#3156D8]"
                >
                  Open Reference Docs (/docs)
                </Link>
                <Link
                  href="/academy"
                  className="rounded-[3px] border border-[#DCDCD5] bg-[#FAF9F5] px-2.5 py-1 font-medium text-[#161B22] hover:border-[#3156D8]"
                >
                  Video Learning Academy (/academy)
                </Link>
              </div>
              <p className="text-xs text-[#565D69]">
                {filtered.length} verified guide{filtered.length === 1 ? "" : "s"} across {categories.length} workflows.
              </p>
            </div>
          </EditorialReveal>
        </div>
      </section>

      {/* CURATED START-HERE GUIDES (ONLY WHEN NOT FILTERED) */}
      {selectedCategory === "all" && !query.trim() && curatedGuides.length > 0 ? (
        <section className="border-b border-[#DCDCD5] bg-[#F5F3EE]">
          <EditorialReveal className="marketing-container py-10 lg:py-12">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#0F766E]">
                  Curated Starting Guides
                </p>
                <h2 className="marketing-h3 mt-1 text-[#161B22]">
                  Essential campus onboarding workflows
                </h2>
              </div>
              <Link
                href="/faq"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#3156D8] hover:underline"
              >
                Common Questions (FAQ)
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </div>

            <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {curatedGuides.map((guide) => (
                <Link
                  key={guide.slug}
                  href={`/help/${guide.slug}`}
                  className="marketing-surface-card group rounded-[4px] border border-[#DCDCD5] bg-[#FFFFFF] p-6 transition-colors hover:border-[#161B22]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#3156D8]">
                      {categoryMap.get(guide.categorySlug) ?? guide.categorySlug}
                    </span>
                    <BookMarked className="size-4 text-[#565D69]" aria-hidden="true" />
                  </div>
                  <h3 className="marketing-font-display mt-3 text-lg font-semibold text-[#161B22] group-hover:text-[#3156D8]">
                    {guide.title}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-[#565D69]">{guide.summary}</p>
                </Link>
              ))}
            </div>
          </EditorialReveal>
        </section>
      ) : null}

      {/* DIRECTORY WORKBENCH: LEFT CATEGORIES + RIGHT GUIDES */}
      <section className="marketing-container py-12 lg:py-16">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
          {/* Category Rail */}
          <aside className="space-y-4 lg:col-span-4 xl:col-span-3">
            <p className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#565D69]">
              Documentation Categories
            </p>
            <nav aria-label="Help documentation categories" className="space-y-1">
              <button
                type="button"
                onClick={() => setSelectedCategory("all")}
                aria-pressed={selectedCategory === "all"}
                className={cn(
                  "flex w-full items-center justify-between rounded-[3px] border px-3.5 py-2.5 text-left text-xs font-semibold transition-colors cursor-pointer",
                  selectedCategory === "all"
                    ? "border-[#161B22] bg-[#161B22] text-white"
                    : "border-[#DCDCD5] bg-[#FFFFFF] text-[#161B22] hover:border-[#161B22]",
                )}
              >
                <span>All Documentation</span>
                <span className="font-mono">{articles.length}</span>
              </button>
              {categories.map((cat) => {
                const count = articles.filter((a) => a.categorySlug === cat.slug).length;
                return (
                  <button
                    key={cat.slug}
                    type="button"
                    onClick={() => setSelectedCategory(cat.slug)}
                    aria-pressed={selectedCategory === cat.slug}
                    className={cn(
                      "flex w-full items-center justify-between rounded-[3px] border px-3.5 py-2.5 text-left text-xs font-medium transition-colors cursor-pointer",
                      selectedCategory === cat.slug
                        ? "border-[#3156D8] bg-[#3156D8] text-white"
                        : "border-[#DCDCD5] bg-[#FFFFFF] text-[#4F5663] hover:border-[#161B22] hover:text-[#161B22]",
                    )}
                  >
                    <span>{cat.title}</span>
                    <span className="font-mono opacity-80">{count}</span>
                  </button>
                );
              })}
            </nav>

            <div className="rounded-[4px] border border-[#DCDCD5] bg-[#FFFFFF] p-5 text-xs">
              <div className="flex items-center gap-2 font-semibold text-[#161B22]">
                <LifeBuoy className="size-4 text-[#3156D8]" aria-hidden="true" />
                Active Customer Account Help
              </div>
              <p className="mt-2 leading-relaxed text-[#565D69]">
                For campus-specific troubleshooting or support tickets, sign in to your school portal.
              </p>
              <Link
                href="/login"
                className="mt-3 inline-flex items-center gap-1 font-semibold text-[#3156D8] hover:underline"
              >
                Sign In to Support Portal
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
            </div>
          </aside>

          {/* Guide List */}
          <div className="lg:col-span-8 xl:col-span-9">
            <PlateSwitchPanel switchKey={`${selectedCategory}-${filtered.length}`}>
              {filtered.length === 0 ? (
                <div className="rounded-[4px] border border-[#DCDCD5] bg-[#FFFFFF] p-12 text-center">
                  <h2 className="marketing-h3 text-[#161B22]">No matching guides found</h2>
                  <p className="mt-2 text-sm text-[#565D69]">
                    Adjust your keyword search or select another documentation category.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setQuery("");
                      setSelectedCategory("all");
                    }}
                    className="mt-5 rounded-[3px] border border-[#161B22] bg-[#161B22] px-5 py-2 text-xs font-semibold text-white cursor-pointer"
                  >
                    Show All Guides
                  </button>
                </div>
              ) : (
                <div className="grid gap-4 md:grid-cols-2">
                  {filtered.map((guide) => (
                    <article
                      key={guide.slug}
                      className="marketing-surface-card flex flex-col justify-between rounded-[4px] border border-[#DCDCD5] bg-[#FFFFFF] p-6 transition-colors hover:border-[#161B22]"
                    >
                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] uppercase tracking-wider">
                          <span className="font-semibold text-[#3156D8]">
                            {categoryMap.get(guide.categorySlug) ?? guide.categorySlug}
                          </span>
                          {guide.previewNotice ? (
                            <span className="inline-flex items-center gap-1 rounded-[2px] border border-[#E3B252] bg-[#FFCB70]/35 px-2 py-0.5 text-[10px] font-semibold text-[#3D2800]">
                              <AlertTriangle className="size-3" aria-hidden="true" />
                              Preview Readiness
                            </span>
                          ) : null}
                        </div>

                        <h3 className="marketing-font-display mt-3 text-lg font-semibold text-[#161B22]">
                          <Link href={`/help/${guide.slug}`} className="hover:text-[#3156D8]">
                            {guide.title}
                          </Link>
                        </h3>
                        <p className="mt-2 text-sm leading-relaxed text-[#565D69]">
                          {guide.summary}
                        </p>
                      </div>

                      <div className="mt-5 flex items-center justify-between border-t border-[#DCDCD5] pt-3 text-xs text-[#565D69]">
                        <span>Module: {guide.productName}</span>
                        <Link
                          href={`/help/${guide.slug}`}
                          className="inline-flex items-center gap-1 font-semibold text-[#161B22] hover:text-[#3156D8]"
                        >
                          Read Steps
                          <ArrowRight className="size-3.5" aria-hidden="true" />
                        </Link>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </PlateSwitchPanel>
          </div>
        </div>
      </section>

      <ContextualConversionBand
        eyebrow="NEED ASSISTANCE?"
        title="Evaluating Arclivo or need onboarding guidance for staff?"
        description="Explore verified documentation or request a live session tailored to your institutional processes."
        primaryLabel="Book a Demo"
        primaryHref="/book-demo?source=help-center"
        secondaryLabel="Contact Team"
        secondaryHref="/contact"
      />
    </main>
  );
}
