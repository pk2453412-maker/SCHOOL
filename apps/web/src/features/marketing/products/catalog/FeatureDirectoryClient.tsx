"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowUpRight, ChevronDown, Search } from "lucide-react";
import { cn } from "@arclivo/ui";
import {
  marketingAvailabilityLabels,
  type MarketingFeatureStatus,
} from "../../config/marketing-config";
import { EditorialReveal, SmoothDisclosure } from "../../motion/MarketingMotion";
import { getProductEntry, getRelatedProductEntries } from "../../product-content/product-registry";
import { AvailabilityPill } from "../../shared/AvailabilityPill";
import { ContextualConversionBand } from "../../shared/ContextualConversionBand";
import { MarketingBreadcrumb } from "../../shared/MarketingBreadcrumb";
import { ProductCrossNavigation } from "../../shared/ProductCrossNavigation";
import { featureCatalogCategories } from "./feature-catalog-data";

export function FeatureDirectoryClient() {
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | MarketingFeatureStatus>("ALL");
  const [activeCategoryId, setActiveCategoryId] = useState<string>("all");
  const [expandedItemId, setExpandedItemId] = useState<string | null>("admin-branches");

  const entry = getProductEntry("all-features");
  const related = getRelatedProductEntries(entry.relatedIds);

  const filteredCategories = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();

    return featureCatalogCategories
      .filter((category) => activeCategoryId === "all" || category.id === activeCategoryId)
      .map((category) => {
        const items = category.items.filter((item) => {
          const matchesStatus = statusFilter === "ALL" || item.status === statusFilter;
          const matchesQuery =
            !normalizedQuery ||
            item.title.toLowerCase().includes(normalizedQuery) ||
            item.summary.toLowerCase().includes(normalizedQuery) ||
            item.explanation.toLowerCase().includes(normalizedQuery) ||
            category.name.toLowerCase().includes(normalizedQuery);
          return matchesStatus && matchesQuery;
        });

        return { ...category, items };
      })
      .filter((category) => category.items.length > 0);
  }, [query, statusFilter, activeCategoryId]);

  return (
    <main id="main-content" className="min-h-screen bg-[#FFFFFF]">
      {/* Editorial Catalogue Cover Header */}
      <section className="border-b border-[#161B22] bg-[#F5F3EE]">
        <div className="marketing-container pt-10 pb-12 lg:pt-14 lg:pb-16">
          <MarketingBreadcrumb
            items={[
              { label: "Home", href: "/" },
              { label: "Platform", href: "/product" },
              { label: "All Features" },
            ]}
          />

          <EditorialReveal className="grid gap-8 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-7 space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <span className="marketing-eyebrow">
                  The Digital Product Catalogue
                </span>
                <AvailabilityPill status={entry.availability} />
              </div>
              <h1 className="marketing-section-h2 text-[#161B22]">
                Sixteen operational disciplines inside{" "}
                <span className="marketing-serif-emphasis text-[#3156D8]">one verified platform</span>.
              </h1>
            </div>

            <div className="lg:col-span-5 space-y-4">
              {/* Search Bar in Hero */}
              <div className="relative">
                <label htmlFor="feature-search" className="sr-only">
                  Search platform capabilities
                </label>
                <Search
                  className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-[#565D69]"
                  aria-hidden="true"
                />
                <input
                  id="feature-search"
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search attendance, ledgers, LMS, websites, security..."
                  className="h-12 w-full rounded-[3px] border border-[#161B22] bg-[#FFFFFF] pr-4 pl-11 text-sm text-[#161B22] placeholder:text-[#565D69] focus:border-[#3156D8]"
                />
              </div>

              {/* Availability Filter Bar */}
              <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter by public availability status">
                {(["ALL", "AVAILABLE", "PREVIEW"] as const).map((status) => {
                  const active = statusFilter === status;
                  return (
                    <button
                      key={status}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setStatusFilter(status)}
                      className={cn(
                        "rounded-[3px] border px-3 py-1.5 font-mono text-[11px] font-medium transition-colors cursor-pointer",
                        active
                          ? "border-[#161B22] bg-[#161B22] text-white"
                          : "border-[#DCDCD5] bg-[#FFFFFF] text-[#161B22] hover:border-[#3156D8]",
                      )}
                    >
                      {status === "ALL" ? "All Categories" : marketingAvailabilityLabels[status]}
                    </button>
                  );
                })}
              </div>
            </div>
          </EditorialReveal>
        </div>
      </section>

      {/* Main Sticky Category Rail + Searchable Catalogue Index */}
      <section className="marketing-container py-12 lg:py-16">
        <div className="grid gap-10 lg:grid-cols-12">
          {/* Left Sticky Category Directory */}
          <aside className="lg:col-span-4">
            <div className="lg:sticky lg:top-24 rounded-[4px] border border-[#DCDCD5] bg-[#F5F3EE] p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-[#DCDCD5] pb-3">
                <span className="font-mono text-xs font-semibold text-[#161B22] uppercase">
                  Category Index
                </span>
                <span className="font-mono text-xs text-[#565D69]">16 Groups</span>
              </div>

              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-1" role="group" aria-label="Category filter">
                <button
                  type="button"
                  aria-pressed={activeCategoryId === "all"}
                  onClick={() => setActiveCategoryId("all")}
                  className={cn(
                    "flex items-center justify-between rounded-[3px] px-3 py-2 text-left text-xs font-semibold transition-colors cursor-pointer",
                    activeCategoryId === "all"
                      ? "bg-[#3156D8] text-white"
                      : "bg-[#FFFFFF] text-[#161B22] hover:bg-[#EFECE5]",
                  )}
                >
                  <span>Show All Categories</span>
                  <span className="font-mono text-[10px]">01–16</span>
                </button>

                {featureCatalogCategories.map((cat) => {
                  const selected = activeCategoryId === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setActiveCategoryId(cat.id)}
                      className={cn(
                        "flex items-center justify-between rounded-[3px] px-3 py-2 text-left text-xs font-medium transition-colors cursor-pointer",
                        selected
                          ? "bg-[#161B22] text-white"
                          : "bg-transparent text-[#161B22] hover:bg-[#FFFFFF]",
                      )}
                    >
                      <span className="truncate">{cat.name}</span>
                      <span className="font-mono text-[10px] opacity-75">{cat.number}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </aside>

          {/* Center Capability Ledger */}
          <div className="lg:col-span-8 space-y-12">
            {filteredCategories.length === 0 ? (
              <div className="rounded-[4px] border border-[#DCDCD5] bg-[#F5F3EE] p-10 text-center space-y-3">
                <p className="marketing-font-display text-lg font-semibold text-[#161B22]">
                  No documented capability matches “{query}”.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    setStatusFilter("ALL");
                    setActiveCategoryId("all");
                  }}
                  className="rounded-[3px] border border-[#161B22] bg-[#FFFFFF] px-4 py-2 text-xs font-semibold text-[#161B22] hover:bg-[#161B22] hover:text-white transition-colors cursor-pointer"
                >
                  Reset Catalogue Filters
                </button>
              </div>
            ) : (
              filteredCategories.map((category) => (
                <div
                  key={category.id}
                  id={category.id}
                  className="border-t-2 border-[#161B22] pt-6 space-y-5"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-3">
                    <div className="space-y-1">
                      <span className="font-mono text-xs font-semibold text-[#3156D8]">
                        SECTION {category.number}
                      </span>
                      <h2 className="marketing-h3 text-[#161B22]">{category.name}</h2>
                    </div>
                    <p className="max-w-md text-xs text-[#565D69]">{category.lead}</p>
                  </div>

                  <div className="divide-y divide-[#DCDCD5] border-y border-[#DCDCD5]">
                    {category.items.map((item) => {
                      const isOpen = expandedItemId === item.id;
                      return (
                        <div key={item.id} className="bg-[#FFFFFF]">
                          <button
                            type="button"
                            aria-expanded={isOpen}
                            onClick={() => setExpandedItemId(isOpen ? null : item.id)}
                            className="flex w-full items-start justify-between gap-4 py-4 px-2 text-left hover:bg-[#F9F8F4] cursor-pointer"
                          >
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-2.5">
                                <span className="marketing-font-display text-base font-semibold text-[#161B22]">
                                  {item.title}
                                </span>
                                <AvailabilityPill status={item.status} />
                              </div>
                              <p className="text-sm text-[#565D69]">{item.summary}</p>
                            </div>
                            <ChevronDown
                              className={cn(
                                "mt-1 size-4 shrink-0 text-[#565D69] transition-transform duration-200",
                                isOpen && "rotate-180 text-[#3156D8]",
                              )}
                              aria-hidden="true"
                            />
                          </button>

                          <SmoothDisclosure open={isOpen}>
                            <div className="border-t border-[#DCDCD5] bg-[#F5F3EE] px-4 py-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                              <p className="max-w-xl text-xs leading-relaxed text-[#161B22]">
                                {item.explanation}
                              </p>
                              <Link
                                href={item.productRoute}
                                className="inline-flex shrink-0 items-center gap-1.5 rounded-[3px] border border-[#161B22] bg-[#FFFFFF] px-3 py-2 text-xs font-semibold text-[#161B22] transition-colors hover:bg-[#3156D8] hover:border-[#3156D8] hover:text-white"
                              >
                                <span>Open {item.productName}</span>
                                <ArrowUpRight className="size-3.5" aria-hidden="true" />
                              </Link>
                            </div>
                          </SmoothDisclosure>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      <ProductCrossNavigation related={related} />

      <ContextualConversionBand
        eyebrow="Catalogue Review"
        title="Verify exact fit across your academic and operations calendar."
        description={entry.longDescription}
        primaryLabel={entry.ctaLabel}
        primaryHref={entry.ctaHref}
      />
    </main>
  );
}
