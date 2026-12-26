"use client";

import { PageCover } from "../../showcase/PageCover";
import { PageClose, ProductCrossNavigation } from "../../showcase/PageBands";
import s from "../../showcase/showcase.module.css";
import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowUpRight, ChevronDown, Search } from "lucide-react";
import { cn } from "@arclivo/ui";
import {
  marketingAvailabilityLabels,
  type MarketingFeatureStatus,
} from "../../config/marketing-config";
import { SmoothDisclosure } from "../../motion/MarketingMotion";
import { getProductEntry, getRelatedProductEntries } from "../../product-content/product-registry";
import { AvailabilityPill } from "../../shared/AvailabilityPill";

import { featureCatalogCategories } from "./feature-catalog-data";

export function FeatureDirectoryClient() {
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | MarketingFeatureStatus>("ALL");
  const [activeCategoryId, setActiveCategoryId] = useState<string>("all");
  const [expandedItemId, setExpandedItemId] = useState<string | null>("academics-timetable");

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
            item.productName.toLowerCase().includes(normalizedQuery) ||
            category.name.toLowerCase().includes(normalizedQuery);
          return matchesStatus && matchesQuery;
        });

        return { ...category, items };
      })
      .filter((category) => category.items.length > 0);
  }, [query, statusFilter, activeCategoryId]);

  const totalCapabilities = useMemo(
    () => featureCatalogCategories.reduce((sum, cat) => sum + cat.items.length, 0),
    [],
  );

  return (
    <main id="main-content" className={s.page}>
      <PageCover page="catalog" />
      <div id="explore" className={s.experience} data-page="catalog">
        <section className={s.finder}>
          <div className="marketing-container">
            <div className={s.intro}>
              <p className={s.eyebrow}>Feature directory</p>
              <h2 className={s.title}>Find a feature.</h2>
              <p>Search by name or task and filter by availability.</p>
            </div>
            <div className="space-y-4">
              <div className="relative">
                <label htmlFor="feature-search" className="sr-only">
                  Search platform capabilities
                </label>
                <Search
                  className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-[#475467]"
                  aria-hidden="true"
                />
                <input
                  id="feature-search"
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Try attendance, fees or transport"
                  className="h-12 w-full rounded-lg border border-[#E4E7EC] bg-[#FFFFFF] pr-4 pl-11 text-sm text-[#101828] shadow-xs placeholder:text-[#667085] focus:border-[#1746D1] focus:ring-2 focus:ring-[#1746D1]/15 focus:outline-none"
                />
              </div>

              <div
                className="flex flex-wrap items-center gap-2"
                role="group"
                aria-label="Filter by public availability status"
              >
                {(["ALL", "AVAILABLE", "PREVIEW"] as const).map((status) => {
                  const active = statusFilter === status;
                  return (
                    <button
                      key={status}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setStatusFilter(status)}
                      className={cn(
                        "cursor-pointer rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors",
                        active
                          ? "border-[#081B38] bg-[#081B38] text-white"
                          : "border-[#E4E7EC] bg-[#FFFFFF] text-[#475467] hover:border-[#1746D1] hover:text-[#1746D1]",
                      )}
                    >
                      {status === "ALL" ? "All Categories" : marketingAvailabilityLabels[status]}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* Main Sticky Category Index + Capability Explorer */}
        <section className="marketing-container py-12 lg:py-16">
          <div className="grid gap-10 lg:grid-cols-12">
            {/* Left Sticky Category Directory */}
            <aside className="lg:col-span-4">
              <div className="space-y-4 rounded-2xl border border-[#E4E7EC] bg-[#F8FAFC] p-5 lg:sticky lg:top-24">
                <div className="flex items-center justify-between border-b border-[#E4E7EC] pb-3">
                  <span className="text-xs font-semibold tracking-wider text-[#081B38] uppercase">
                    Category Index
                  </span>
                  <span className="text-xs font-medium text-[#475467]">
                    {featureCatalogCategories.length} Groups · {totalCapabilities} Capabilities
                  </span>
                </div>

                <div
                  className="grid grid-cols-1 gap-1 sm:grid-cols-2 lg:grid-cols-1"
                  role="group"
                  aria-label="Category filter"
                >
                  <button
                    type="button"
                    aria-pressed={activeCategoryId === "all"}
                    onClick={() => setActiveCategoryId("all")}
                    className={cn(
                      "flex cursor-pointer items-center justify-between rounded-lg px-3.5 py-2.5 text-left text-xs font-semibold transition-colors",
                      activeCategoryId === "all"
                        ? "bg-[#1746D1] text-white shadow-xs"
                        : "border border-[#E4E7EC] bg-[#FFFFFF] text-[#101828] hover:border-[#1746D1]",
                    )}
                  >
                    <span>Show All Categories</span>
                    <span className="font-mono text-[11px] opacity-90">01–15</span>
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
                          "flex cursor-pointer items-center justify-between rounded-lg px-3.5 py-2 text-left text-xs font-medium transition-colors",
                          selected
                            ? "bg-[#081B38] text-white"
                            : "text-[#475467] hover:bg-[#FFFFFF] hover:text-[#101828]",
                        )}
                      >
                        <span className="truncate">{cat.name}</span>
                        <span
                          className={cn(
                            "font-mono text-[11px]",
                            selected ? "text-white" : "text-[#475467]",
                          )}
                        >
                          {cat.number}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </aside>

            {/* Center Capability Sections */}
            <div className="space-y-10 lg:col-span-8">
              {filteredCategories.length === 0 ? (
                <div className="space-y-4 rounded-2xl border border-[#E4E7EC] bg-[#F8FAFC] p-10 text-center">
                  <p className="text-lg font-semibold text-[#081B38]">
                    No documented capability matches “{query}”.
                  </p>
                  <p className="mx-auto max-w-md text-sm text-[#475467]">
                    Try another keyword such as attendance, fees, timetable, hostel, library, or
                    clear your active filters.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setQuery("");
                      setStatusFilter("ALL");
                      setActiveCategoryId("all");
                    }}
                    className="cursor-pointer rounded-lg border border-[#081B38] bg-[#FFFFFF] px-4 py-2.5 text-xs font-semibold text-[#081B38] transition-colors hover:bg-[#081B38] hover:text-white"
                  >
                    Reset Catalogue Filters
                  </button>
                </div>
              ) : (
                filteredCategories.map((category) => (
                  <div
                    key={category.id}
                    id={category.id}
                    className="scroll-mt-24 space-y-5 rounded-2xl border border-[#E4E7EC] bg-[#FFFFFF] p-6 sm:p-7"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E4E7EC] pb-4">
                      <div className="space-y-1">
                        <span className="font-mono text-xs font-semibold text-[#1746D1]">
                          CATEGORY {category.number}
                        </span>
                        <h2 className="text-2xl font-bold tracking-tight text-[#081B38]">
                          {category.name}
                        </h2>
                      </div>
                      <p className="max-w-md text-sm leading-relaxed text-[#475467]">
                        {category.lead}
                      </p>
                    </div>

                    <div className="divide-y divide-[#E4E7EC]">
                      {category.items.map((item) => {
                        const isOpen = expandedItemId === item.id;
                        return (
                          <div key={item.id}>
                            <button
                              type="button"
                              aria-expanded={isOpen}
                              onClick={() => setExpandedItemId(isOpen ? null : item.id)}
                              className="flex w-full cursor-pointer items-start justify-between gap-4 rounded-lg px-2 py-4 text-left transition-colors hover:bg-[#F8FAFC]"
                            >
                              <div className="space-y-1.5">
                                <div className="flex flex-wrap items-center gap-2.5">
                                  <span className="text-base font-semibold text-[#101828]">
                                    {item.title}
                                  </span>
                                  <AvailabilityPill status={item.status} />
                                </div>
                                <p className="text-sm text-[#475467]">{item.summary}</p>
                              </div>
                              <ChevronDown
                                className={cn(
                                  "mt-1 size-4 shrink-0 text-[#475467] transition-transform duration-200",
                                  isOpen && "rotate-180 text-[#1746D1]",
                                )}
                                aria-hidden="true"
                              />
                            </button>

                            <SmoothDisclosure open={isOpen}>
                              <div className="mb-3 flex flex-col gap-3 rounded-xl border border-[#E4E7EC] bg-[#EFF5FF]/60 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
                                <p className="max-w-xl text-sm leading-relaxed text-[#101828]">
                                  {item.explanation}
                                </p>
                                <Link
                                  href={item.productRoute}
                                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#1746D1] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#1238A8]"
                                >
                                  <span>Explore {item.productName}</span>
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
      </div>
      <PageClose page="catalog" primaryHref={entry.ctaHref} />
    </main>
  );
}
