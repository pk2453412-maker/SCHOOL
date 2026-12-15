"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { ArrowUpRight, Monitor, Search, Smartphone } from "lucide-react";
import { cn } from "@arclivo/ui";
import type { PublicTemplateSummary } from "@/server/marketing/public-templates.service";
import { AvailabilityPill } from "../shared/AvailabilityPill";
import { MarketingBreadcrumb } from "../shared/MarketingBreadcrumb";
import { templatePhotos } from "../content/template-photos";
import { EditorialReveal } from "../motion/MarketingMotion";
import { EditorialImage } from "../shared/EditorialImage";

const categoryFilters = [
  { id: "all", label: "All School Types" },
  { id: "primary-schools", label: "Primary Schools" },
  { id: "secondary-schools", label: "Secondary Schools" },
  { id: "senior-secondary", label: "Senior Secondary" },
  { id: "international-schools", label: "International" },
  { id: "traditional-institutions", label: "Traditional" },
  { id: "modern-academies", label: "Modern Academies" },
  { id: "kindergarten-preschool", label: "Kindergarten & Preschool" },
  { id: "multi-campus", label: "Multi-Campus" },
] as const;

export function TemplateGalleryPage({
  templates,
}: {
  templates: readonly PublicTemplateSummary[];
}) {
  const router = useRouter();
  const pathname = usePathname() ?? "/templates";
  const searchParams = useSearchParams();

  const initialCategory = searchParams?.get("category") ?? "all";
  const initialQuery = searchParams?.get("q") ?? "";
  const initialStyle = searchParams?.get("style") ?? "all";

  const [category, setCategory] = useState(initialCategory);
  const [query, setQuery] = useState(initialQuery);
  const [styleFilter, setStyleFilter] = useState(initialStyle);
  const [viewportPreview, setViewportPreview] = useState<"desktop" | "mobile">("desktop");

  function syncUrl(next: { category?: string; q?: string; style?: string }) {
    const params = new URLSearchParams();
    const cat = next.category ?? category;
    const qVal = next.q ?? query;
    const stVal = next.style ?? styleFilter;
    if (cat && cat !== "all") params.set("category", cat);
    if (qVal.trim()) params.set("q", qVal.trim());
    if (stVal && stVal !== "all") params.set("style", stVal);
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  const stylesAvailable = useMemo(
    () => Array.from(new Set(templates.map((t) => t.designStyle))),
    [templates],
  );

  const filteredTemplates = useMemo(() => {
    const qLower = query.trim().toLowerCase();
    return templates.filter((tpl) => {
      const matchQ =
        !qLower ||
        tpl.name.toLowerCase().includes(qLower) ||
        tpl.description.toLowerCase().includes(qLower) ||
        tpl.slug.toLowerCase().includes(qLower);
      const matchCategory =
        category === "all" ||
        tpl.category.toLowerCase() === category ||
        tpl.audienceCategories.includes(category as never);
      const matchStyle = styleFilter === "all" || tpl.designStyle === styleFilter;
      return matchQ && matchCategory && matchStyle;
    });
  }, [templates, query, category, styleFilter]);

  const querySuffix = useMemo(() => {
    const p = new URLSearchParams();
    if (category !== "all") p.set("fromCategory", category);
    if (query.trim()) p.set("fromQuery", query.trim());
    const str = p.toString();
    return str ? `?${str}` : "";
  }, [category, query]);

  return (
    <main id="main-content" className="min-h-screen bg-[#F5F3EE]">
      {/* THE ARCHITECTURAL DESIGN GALLERY HERO */}
      <section className="border-b border-[#DCDCD5] bg-[#FFFFFF]">
        <div className="marketing-container pt-10 pb-14 lg:pt-14 lg:pb-18">
          <MarketingBreadcrumb
            items={[
              { label: "Home", href: "/" },
              { label: "Platform", href: "/product" },
              { label: "Template Gallery" },
            ]}
          />

          <EditorialReveal className="grid gap-10 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-7 space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <span className="font-mono text-xs font-semibold tracking-[0.14em] text-[#B45309] uppercase">
                  The Architectural Design Gallery
                </span>
                <AvailabilityPill status="AVAILABLE" detail={`${templates.length} approved templates from @arclivo/website-builder`} />
              </div>

              <h1 className="marketing-hero-h1 marketing-hero-h1-compact text-[#161B22]">
                Every school has a story.{" "}
                <span className="marketing-serif-emphasis text-[#B45309]">
                  Give yours
                </span>{" "}
                a digital identity.
              </h1>
            </div>

            <div className="lg:col-span-5 space-y-4">
              <div className="relative">
                <label htmlFor="tpl-search" className="sr-only">
                  Search school website templates
                </label>
                <Search className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-[#565D69]" aria-hidden="true" />
                <input
                  id="tpl-search"
                  type="search"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    syncUrl({ q: e.target.value });
                  }}
                  placeholder="Search CBSE, Montessori, STEM, Preparatory..."
                  className="h-12 w-full rounded-[3px] border border-[#161B22] bg-[#F5F3EE] pr-4 pl-11 text-sm text-[#161B22] focus:border-[#3156D8]"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="inline-flex rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE] p-0.5" role="group" aria-label="Gallery preview viewport">
                  <button
                    type="button"
                    aria-pressed={viewportPreview === "desktop"}
                    onClick={() => setViewportPreview("desktop")}
                    className={cn(
                      "inline-flex items-center gap-1 rounded-[2px] px-3 py-1 font-medium cursor-pointer transition-colors",
                      viewportPreview === "desktop" ? "bg-[#161B22] text-white" : "text-[#161B22]",
                    )}
                  >
                    <Monitor className="size-3.5" aria-hidden="true" />
                    <span>Desktop Frames</span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={viewportPreview === "mobile"}
                    onClick={() => setViewportPreview("mobile")}
                    className={cn(
                      "inline-flex items-center gap-1 rounded-[2px] px-3 py-1 font-medium cursor-pointer transition-colors",
                      viewportPreview === "mobile" ? "bg-[#161B22] text-white" : "text-[#161B22]",
                    )}
                  >
                    <Smartphone className="size-3.5" aria-hidden="true" />
                    <span>Mobile Frames</span>
                  </button>
                </div>

                <span className="font-mono text-[11px] text-[#565D69]">
                  Showing {filteredTemplates.length} of {templates.length} Verified Templates
                </span>
              </div>
            </div>
          </EditorialReveal>

          {/* Filter Strip */}
          <div className="mt-8 space-y-3 border-t border-[#DCDCD5] pt-6">
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="School category filter">
              {categoryFilters.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  aria-pressed={category === cat.id}
                  onClick={() => {
                    setCategory(cat.id);
                    syncUrl({ category: cat.id });
                  }}
                  className={cn(
                    "rounded-[3px] border px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors",
                    category === cat.id
                      ? "border-[#161B22] bg-[#161B22] text-white"
                      : "border-[#DCDCD5] bg-[#F5F3EE] text-[#161B22] hover:border-[#B45309]",
                  )}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-mono text-[10px] uppercase text-[#565D69]">Design Direction:</span>
              <button
                type="button"
                aria-pressed={styleFilter === "all"}
                onClick={() => {
                  setStyleFilter("all");
                  syncUrl({ style: "all" });
                }}
                className={cn(
                  "rounded-[2px] px-2 py-0.5 font-mono text-[11px] cursor-pointer",
                  styleFilter === "all" ? "bg-[#3156D8] text-white" : "text-[#565D69] underline",
                )}
              >
                All Styles
              </button>
              {stylesAvailable.map((style) => (
                <button
                  key={style}
                  type="button"
                  aria-pressed={styleFilter === style}
                  onClick={() => {
                    setStyleFilter(style);
                    syncUrl({ style });
                  }}
                  className={cn(
                    "rounded-[2px] px-2 py-0.5 font-mono text-[11px] cursor-pointer",
                    styleFilter === style ? "bg-[#3156D8] text-white" : "text-[#565D69] hover:text-[#161B22]",
                  )}
                >
                  {style}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Varied Portfolio Gallery Canvas */}
      <section className="marketing-container py-14 lg:py-20">
        {filteredTemplates.length === 0 ? (
          <div className="rounded-[4px] border border-[#161B22] bg-[#FFFFFF] p-12 text-center space-y-4">
            <p className="marketing-font-display text-xl font-semibold text-[#161B22]">
              No website templates match the current filters.
            </p>
            <button
              type="button"
              onClick={() => {
                setCategory("all");
                setQuery("");
                setStyleFilter("all");
                syncUrl({ category: "all", q: "", style: "all" });
              }}
              className="rounded-[3px] border border-[#161B22] bg-[#F5F3EE] px-5 py-2.5 text-xs font-semibold text-[#161B22] cursor-pointer"
            >
              Reset Gallery Filters
            </button>
          </div>
        ) : (
          <div className="grid gap-8 md:grid-cols-12">
            {filteredTemplates.map((tpl, index) => {
              const photo = templatePhotos[tpl.slug];
              // Vary grid spans rhythmically so items read like curated architectural plates
              const spanClass =
                index % 5 === 0
                  ? "md:col-span-12 lg:col-span-7"
                  : index % 5 === 1
                    ? "md:col-span-12 lg:col-span-5"
                    : "md:col-span-6 lg:col-span-4";

              return (
                <EditorialReveal
                  key={tpl.slug}
                  delay={Math.min((index % 5) * 0.04, 0.16)}
                  className={cn("flex", spanClass)}
                >
                  <article className="marketing-surface-card group flex w-full flex-col justify-between rounded-[4px] border border-[#DCDCD5] bg-[#FFFFFF] p-6">
                    <div className="space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[#565D69]">
                        <span>PLATE {String(index + 1).padStart(2, "0")} · {tpl.designStyle}</span>
                        <span className="rounded-[2px] border border-[#DCDCD5] bg-[#F5F3EE] px-2 py-0.5 uppercase">
                          {tpl.entitlementTier}
                        </span>
                      </div>

                      {/* Visual Proportion Mockup respecting desktop vs mobile switcher */}
                      <div className="flex justify-center rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE] p-5">
                        <div
                          className={cn(
                            "w-full overflow-hidden rounded-[3px] border border-[#161B22] shadow-xs transition-all duration-300",
                            viewportPreview === "mobile" ? "max-w-[205px]" : "max-w-full",
                          )}
                          style={{ backgroundColor: tpl.palette.surface }}
                        >
                          <div
                            className="px-3 py-2 flex items-center justify-between text-[10px] font-semibold text-white"
                            style={{ backgroundColor: tpl.palette.primary }}
                          >
                            <span className="truncate">{tpl.name}</span>
                            <span
                              className="size-2 shrink-0 rounded-full"
                              style={{ backgroundColor: tpl.palette.accent }}
                            />
                          </div>
                          {photo && (
                            <EditorialImage
                              photo={photo}
                              sizes={
                                viewportPreview === "mobile"
                                  ? "205px"
                                  : "(min-width: 1440px) 680px, (min-width: 1024px) 46vw, calc(100vw - 8rem)"
                              }
                              className="aspect-video rounded-none border-0"
                              imageClassName="group-hover:scale-[1.03]"
                            />
                          )}
                          <div className="p-4 space-y-1.5">
                            <p className="font-mono text-[9px] uppercase" style={{ color: tpl.palette.accent }}>
                              {tpl.category}
                            </p>
                            <p
                              className="marketing-font-display text-sm font-semibold leading-snug"
                              style={{ color: tpl.palette.primary }}
                            >
                              {tpl.previewSummary}
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <h2 className="marketing-font-display text-xl font-semibold text-[#161B22]">
                          {tpl.name}
                        </h2>
                        <p className="text-sm leading-relaxed text-[#565D69]">{tpl.description}</p>
                      </div>
                    </div>

                    <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-[#DCDCD5] pt-4 text-xs">
                      <span className="font-mono text-[#565D69]">
                        {tpl.supportedPages.length} Pages · {tpl.supportedSectionCount} Sections
                      </span>
                      <Link
                        href={`/templates/${tpl.slug}${querySuffix}`}
                        className="inline-flex items-center gap-1.5 font-semibold text-[#3156D8] hover:text-[#2746B9]"
                      >
                        <span>Open Interactive Studio</span>
                        <ArrowUpRight className="size-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
                      </Link>
                    </div>
                  </article>
                </EditorialReveal>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}
