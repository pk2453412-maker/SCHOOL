"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowRight, BookOpen, Clock, Search } from "lucide-react";
import { cn } from "@arclivo/ui";
import { resourceCategories, type ResourceCategoryInfo } from "./resource-catalog";
import { EditorialReveal, PlateSwitchPanel } from "../motion/MarketingMotion";
import { MarketingBreadcrumb } from "../shared/MarketingBreadcrumb";
import { ContextualConversionBand } from "../shared/ContextualConversionBand";
import { EditorialImage, editorialImageSizes, type EditorialPhoto } from "../shared/EditorialImage";

export interface PublicResourceSummaryView {
  slug: string;
  categorySlug: string;
  title: string;
  subtitle: string;
  summary: string;
  byline: string;
  publishedAt: string;
  readingMinutes: number;
  featured: boolean;
  cover?: EditorialPhoto | undefined;
}

export function ResourcesJournalPage({
  articles,
  categories = resourceCategories,
}: {
  articles: readonly PublicResourceSummaryView[];
  categories?: readonly ResourceCategoryInfo[];
}) {
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [query, setQuery] = useState<string>("");

  const categoryLabelMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of categories) {
      map.set(c.slug, c.label);
    }
    return map;
  }, [categories]);

  const filteredArticles = useMemo(() => {
    const q = query.trim().toLowerCase();
    return articles.filter((item) => {
      const catOk = selectedCategory === "all" || item.categorySlug === selectedCategory;
      const qOk =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        item.slug.toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [articles, selectedCategory, query]);

  const leadArticle =
    filteredArticles.find((a) => a.featured) ?? filteredArticles[0] ?? null;
  const remainingArticles = leadArticle
    ? filteredArticles.filter((a) => a.slug !== leadArticle.slug)
    : [];

  return (
    <main id="main-content" className="min-h-screen bg-[#F5F3EE]">
      {/* EDITORIAL JOURNAL HEADER */}
      <section className="border-b border-[#DCDCD5] bg-[#FFFFFF]">
        <div className="marketing-container pt-10 pb-14 lg:pt-14 lg:pb-18">
          <MarketingBreadcrumb
            items={[
              { label: "Home", href: "/" },
              { label: "Resources & Journal" },
            ]}
          />

          <EditorialReveal className="mt-4 grid gap-8 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-7 space-y-4">
              <p className="marketing-eyebrow">
                Editorial Journal &amp; Institutional Guides
              </p>
              <h1 className="marketing-hero-h1 marketing-hero-h1-compact text-[#161B22]">
                Notes on school systems,{" "}
                <span className="marketing-serif-emphasis text-[#3156D8]">
                  calmly built.
                </span>
              </h1>
            </div>

            <div className="lg:col-span-5 space-y-4">
              <div className="relative">
                <label htmlFor="resources-search" className="sr-only">
                  Search published articles
                </label>
                <Search
                  className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-[#565D69]"
                  aria-hidden="true"
                />
                <input
                  id="resources-search"
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search ERP guides, accounting, websites, mobile..."
                  className="h-12 w-full rounded-[3px] border border-[#161B22] bg-[#F5F3EE] pr-4 pl-11 text-sm text-[#161B22] focus:border-[#3156D8]"
                />
              </div>
              <p className="text-xs text-[#565D69]">
                Showing {filteredArticles.length} published institutional article
                {filteredArticles.length === 1 ? "" : "s"}. Draft manuscripts remain internal until approved.
              </p>
            </div>
          </EditorialReveal>

          {/* 10 CATEGORY FILTERS */}
          <div className="mt-8 flex flex-wrap gap-2 border-t border-[#DCDCD5] pt-6">
            <button
              type="button"
              onClick={() => setSelectedCategory("all")}
              aria-pressed={selectedCategory === "all"}
              className={cn(
                "rounded-[3px] border px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                selectedCategory === "all"
                  ? "border-[#161B22] bg-[#161B22] text-white"
                  : "border-[#DCDCD5] bg-[#FFFFFF] text-[#4F5663] hover:border-[#161B22]",
              )}
            >
              All Topics ({articles.length})
            </button>
            {categories.map((cat) => (
              <button
                key={cat.slug}
                type="button"
                onClick={() => setSelectedCategory(cat.slug)}
                aria-pressed={selectedCategory === cat.slug}
                className={cn(
                  "rounded-[3px] border px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                  selectedCategory === cat.slug
                    ? "border-[#3156D8] bg-[#3156D8] text-white"
                    : "border-[#DCDCD5] bg-[#FFFFFF] text-[#4F5663] hover:border-[#161B22]",
                )}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* FEATURED LEAD ESSAY + EDITORIAL GRID */}
      <section className="marketing-container py-12 lg:py-16">
        <PlateSwitchPanel switchKey={`${selectedCategory}-${filteredArticles.length}`}>
          {filteredArticles.length === 0 ? (
            <div className="rounded-[4px] border border-[#DCDCD5] bg-[#FFFFFF] p-12 text-center">
              <BookOpen className="mx-auto size-8 text-[#565D69]" aria-hidden="true" />
              <h2 className="marketing-h3 mt-4 text-[#161B22]">No matching published articles</h2>
              <p className="mt-2 text-sm text-[#565D69]">
                Try resetting the topic filter or searching with broader operational terms.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory("all");
                  setQuery("");
                }}
                className="mt-5 rounded-[3px] border border-[#161B22] bg-[#161B22] px-5 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="space-y-12">
              {leadArticle ? (
                <article className="grid gap-8 rounded-[4px] border border-[#161B22] bg-[#FFFFFF] p-8 shadow-xs lg:grid-cols-12 lg:p-12">
                  <div className="space-y-4 lg:col-span-8">
                    <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] font-semibold uppercase tracking-[0.12em]">
                      <span className="text-[#3156D8]">
                        Featured · {categoryLabelMap.get(leadArticle.categorySlug) ?? leadArticle.categorySlug}
                      </span>
                      <span className="text-[#565D69]">·</span>
                      <span className="inline-flex items-center gap-1 text-[#565D69]">
                        <Clock className="size-3.5" aria-hidden="true" />
                        {leadArticle.readingMinutes} min read
                      </span>
                    </div>
                    <h2 className="marketing-section-h2 text-[#161B22]">
                      <Link
                        href={`/resources/${leadArticle.slug}`}
                        className="transition-colors hover:text-[#3156D8]"
                      >
                        {leadArticle.title}
                      </Link>
                    </h2>
                    <p className="text-lg leading-relaxed text-[#4F5663]">
                      {leadArticle.subtitle}
                    </p>
                    <p className="marketing-reading-measure text-sm leading-relaxed text-[#565D69]">
                      {leadArticle.summary}
                    </p>
                  </div>

                  <div className="flex flex-col justify-between border-t border-[#DCDCD5] pt-6 lg:col-span-4 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-8">
                    {leadArticle.cover && (
                      <EditorialImage
                        photo={leadArticle.cover}
                        sizes={editorialImageSizes.third}
                        className="mb-5 aspect-[3/2]"
                      />
                    )}
                    <div className="space-y-2 text-xs text-[#565D69]">
                      <p className="font-mono uppercase tracking-wider text-[#161B22]">
                        Editorial Byline
                      </p>
                      <p className="text-sm font-medium text-[#161B22]">{leadArticle.byline}</p>
                      <p>Published {leadArticle.publishedAt}</p>
                    </div>
                    <Link
                      href={`/resources/${leadArticle.slug}`}
                      className="mt-6 inline-flex w-fit items-center gap-2 rounded-[3px] bg-[#3156D8] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#2746B9]"
                    >
                      Read Full Guide
                      <ArrowRight className="size-4" aria-hidden="true" />
                    </Link>
                  </div>
                </article>
              ) : null}

              {remainingArticles.length > 0 ? (
                <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                  {remainingArticles.map((article) => (
                    <article
                      key={article.slug}
                      className="marketing-surface-card flex flex-col justify-between overflow-hidden rounded-[4px] border border-[#DCDCD5] bg-[#FFFFFF] p-7 transition-colors hover:border-[#161B22]"
                    >
                      <div>
                        {article.cover && (
                          <EditorialImage
                            photo={article.cover}
                            sizes={editorialImageSizes.third}
                            className="-mx-7 -mt-7 mb-5 aspect-[3/2] rounded-none border-x-0 border-t-0"
                          />
                        )}
                        <div className="flex items-center justify-between gap-2 font-mono text-[11px] uppercase tracking-wider text-[#565D69]">
                          <span className="font-semibold text-[#3156D8]">
                            {categoryLabelMap.get(article.categorySlug) ?? article.categorySlug}
                          </span>
                          <span>{article.readingMinutes} min read</span>
                        </div>
                        <h3 className="marketing-font-display mt-3 text-xl font-semibold text-[#161B22]">
                          <Link
                            href={`/resources/${article.slug}`}
                            className="transition-colors hover:text-[#3156D8]"
                          >
                            {article.title}
                          </Link>
                        </h3>
                        <p className="mt-2.5 text-sm leading-relaxed text-[#565D69]">
                          {article.summary}
                        </p>
                      </div>

                      <div className="mt-6 flex items-center justify-between border-t border-[#DCDCD5] pt-4 text-xs text-[#565D69]">
                        <span>{article.byline}</span>
                        <Link
                          href={`/resources/${article.slug}`}
                          className="inline-flex items-center gap-1 font-semibold text-[#161B22] hover:text-[#3156D8]"
                        >
                          Read
                          <ArrowRight className="size-3.5" aria-hidden="true" />
                        </Link>
                      </div>
                    </article>
                  ))}
                </div>
              ) : null}
            </div>
          )}
        </PlateSwitchPanel>
      </section>

      <ContextualConversionBand
        eyebrow="PRACTICAL DEPLOYMENT"
        title="See these institutional architectures live inside Arclivo."
        description="Explore our guided product demonstration or coordinate an evaluation walkthrough tailored to your school group."
        primaryLabel="Book Consultation"
        primaryHref="/book-demo?source=resources"
        secondaryLabel="Open Guided Demo"
        secondaryHref="/demo"
      />
    </main>
  );
}
