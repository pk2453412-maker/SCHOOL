"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, Search } from "lucide-react";
import { cn } from "@arclivo/ui";
import { useMarketingLocale } from "@/features/marketing/localization";
import { AvailabilityPill } from "@/features/marketing/shared/AvailabilityPill";
import { MarketingBreadcrumb } from "@/features/marketing/shared/MarketingBreadcrumb";
import {
  CHANGELOG_CATEGORIES,
  CHANGELOG_STAGE_LABELS,
  type ChangelogEntry,
} from "./changelog-registry";

export function ChangelogIndexClient({
  entries,
}: {
  entries: readonly ChangelogEntry[];
}) {
  const { pick } = useMarketingLocale();
  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("ALL");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entries.filter((item) => {
      const catOk =
        selectedCategory === "ALL" ||
        item.categories.includes(selectedCategory as ChangelogEntry["categories"][number]);
      const qOk =
        !q ||
        `${item.version} ${item.title} ${item.summary}`
          .toLowerCase()
          .includes(q);
      return catOk && qOk;
    });
  }, [entries, query, selectedCategory]);

  return (
    <main id="main-content" className="min-h-screen bg-[#F5F3EE]">
      <section className="border-b border-[#DCDCD5] bg-[#FFFFFF]">
        <div className="marketing-container pt-8 pb-12 lg:pt-14">
          <MarketingBreadcrumb
            items={[{ label: "Home", href: "/" }, { label: "Changelog" }]}
          />

          <div className="mt-6 grid gap-8 lg:grid-cols-12 lg:items-end">
            <div className="space-y-4 lg:col-span-8">
              <span className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#3156D8]">
                THE EVOLUTION JOURNAL · GENUINE RELEASE ARCHIVE
              </span>
              <h1 className="marketing-hero-h1-compact text-[#161B22]">
                {pick({
                  en: "Product Changelog & Release History.",
                  hi: "उत्पाद विकास पत्रिका एवं रिलीज़ इतिहास।",
                })}
              </h1>
              <p className="max-w-2xl text-base leading-relaxed text-[#565D69]">
                {pick({
                  en: "Approved platform milestones compiled directly from verified repository capabilities—always distinguishing monorepo development completion from live infrastructure commissioning.",
                  hi: "केवल स्वीकृत और सत्यापित उत्पाद उपलब्धियों का क्रमबद्ध विवरण।",
                })}
              </p>
            </div>

            <div className="lg:col-span-4 space-y-3">
              <label className="relative block">
                <Search className="pointer-events-none absolute top-3 left-3 size-4 text-[#565D69]" aria-hidden="true" />
                <input
                  type="search"
                  aria-label="Search release notes"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search version, ERP, studio, security..."
                  className="h-10 w-full rounded-[3px] border border-[#161B22] bg-[#F5F3EE] pr-3 pl-9 text-xs text-[#161B22]"
                />
              </label>
              <p className="text-[11px] text-[#565D69]">
                Showing {filtered.length} approved release entry(ies) · Unpublished drafts omitted.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="marketing-container py-10 lg:py-14 space-y-8">
        {/* Category Filters */}
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter changelog categories">
          <button
            type="button"
            onClick={() => setSelectedCategory("ALL")}
            className={cn(
              "cursor-pointer rounded-[3px] border px-3 py-1.5 text-xs font-medium",
              selectedCategory === "ALL"
                ? "border-[#161B22] bg-[#161B22] text-white"
                : "border-[#DCDCD5] bg-white text-[#161B22]",
            )}
          >
            All Categories
          </button>
          {CHANGELOG_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={cn(
                "cursor-pointer rounded-[3px] border px-3 py-1.5 text-xs font-medium",
                selectedCategory === cat
                  ? "border-[#161B22] bg-[#161B22] text-white"
                  : "border-[#DCDCD5] bg-white text-[#565D69] hover:text-[#161B22]",
              )}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Chronological Editorial Timeline */}
        <div className="divide-y divide-[#DCDCD5] border-y border-[#DCDCD5]">
          {filtered.map((release) => (
            <article
              key={release.id}
              className="grid gap-6 py-10 lg:grid-cols-12 lg:items-start"
            >
              {/* Left Sticky Date & Version Column */}
              <div className="lg:col-span-4 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-[2px] bg-[#161B22] px-2.5 py-0.5 font-mono text-xs font-semibold text-[#FFCB70]">
                    {release.version}
                  </span>
                  <time
                    dateTime={release.releaseDate}
                    className="font-mono text-xs text-[#565D69]"
                  >
                    {release.releaseDate}
                  </time>
                </div>
                <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#3156D8]">
                  {CHANGELOG_STAGE_LABELS[release.releaseStage]}
                </p>
                <div className="pt-1">
                  <AvailabilityPill status={release.availability} />
                </div>
              </div>

              {/* Right Release Details */}
              <div className="lg:col-span-8 rounded-[4px] border border-[#DCDCD5] bg-[#FFFFFF] p-6 sm:p-8 space-y-5">
                <div className="space-y-2">
                  <h2 className="marketing-h3 text-[#161B22]">
                    <Link href={`/changelog/${release.slug}`} className="hover:text-[#3156D8]">
                      {release.title}
                    </Link>
                  </h2>
                  <p className="text-sm leading-relaxed text-[#565D69]">{release.summary}</p>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {release.categories.map((cat) => (
                    <span
                      key={cat}
                      className="rounded-[2px] border border-[#DCDCD5] bg-[#FAF9F5] px-2 py-0.5 font-mono text-[10px] text-[#565D69]"
                    >
                      {cat}
                    </span>
                  ))}
                </div>

                <div className="space-y-3 border-t border-[#DCDCD5] pt-4">
                  {release.changes.map((chg, i) => (
                    <div key={i} className="text-xs space-y-0.5">
                      <p className="font-semibold text-[#161B22]">
                        [{chg.category}] {chg.heading}
                      </p>
                      <p className="text-[#565D69] leading-relaxed">{chg.detail}</p>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#DCDCD5] pt-4 text-xs">
                  <div className="flex flex-wrap gap-2">
                    {release.affectedProducts.map((p) => (
                      <Link
                        key={p.href}
                        href={p.href}
                        className="font-medium text-[#3156D8] hover:underline"
                      >
                        {p.name}
                      </Link>
                    ))}
                  </div>
                  <Link
                    href={`/changelog/${release.slug}`}
                    className="inline-flex items-center gap-1 font-semibold text-[#161B22] hover:text-[#3156D8]"
                  >
                    Read Full Note <ArrowRight className="size-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-[4px] border border-[#DCDCD5] bg-white p-8 text-center text-sm text-[#565D69]">
            No published release notes match your selected filter.
          </div>
        ) : null}
      </section>
    </main>
  );
}

export function ChangelogDetailClient({
  entry,
  previous,
  next,
}: {
  entry: ChangelogEntry;
  previous: ChangelogEntry | null;
  next: ChangelogEntry | null;
}) {
  return (
    <main id="main-content" className="min-h-screen bg-[#F5F3EE]">
      <header className="border-b border-[#DCDCD5] bg-[#FFFFFF]">
        <div className="marketing-container pt-8 pb-12 lg:pt-14">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <MarketingBreadcrumb
              items={[
                { label: "Home", href: "/" },
                { label: "Changelog", href: "/changelog" },
                { label: entry.version },
              ]}
            />
            <Link
              href="/changelog"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#565D69] hover:text-[#161B22]"
            >
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              All Releases
            </Link>
          </div>

          <div className="mt-6 max-w-4xl space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <span className="rounded-[2px] bg-[#161B22] px-2.5 py-1 font-mono text-xs font-semibold text-[#FFCB70]">
                {entry.version}
              </span>
              <time dateTime={entry.releaseDate} className="font-mono text-xs text-[#565D69]">
                {entry.releaseDate}
              </time>
              <AvailabilityPill status={entry.availability} />
            </div>
            <h1 className="marketing-section-h2 text-[#161B22]">{entry.title}</h1>
            <p className="text-base leading-relaxed text-[#4F5663]">{entry.summary}</p>
            <p className="font-mono text-xs text-[#3156D8]">
              Stage: {CHANGELOG_STAGE_LABELS[entry.releaseStage]}
            </p>
          </div>
        </div>
      </header>

      <section className="marketing-container py-12 lg:py-16">
        <div className="mx-auto max-w-4xl rounded-[4px] border border-[#DCDCD5] bg-[#FFFFFF] p-6 sm:p-10 space-y-8">
          <div className="space-y-5">
            {entry.changes.map((chg, idx) => (
              <section key={idx} className="border-b border-[#DCDCD5] pb-5 last:border-b-0">
                <span className="font-mono text-[11px] font-semibold uppercase text-[#3156D8]">
                  {chg.category}
                </span>
                <h2 className="mt-1 marketing-font-display text-lg font-semibold text-[#161B22]">
                  {chg.heading}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#565D69]">{chg.detail}</p>
              </section>
            ))}
          </div>

          {(entry.affectedProducts.length > 0 || entry.relatedDocs.length > 0) && (
            <div className="grid gap-4 rounded-[3px] border border-[#DCDCD5] bg-[#FAF9F5] p-5 sm:grid-cols-2 text-xs">
              <div>
                <p className="font-mono text-[10px] font-semibold uppercase text-[#565D69]">
                  Affected Areas
                </p>
                <ul className="mt-2 space-y-1.5">
                  {entry.affectedProducts.map((p) => (
                    <li key={p.href}>
                      <Link href={p.href} className="font-semibold text-[#3156D8] hover:underline">
                        {p.name} →
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="font-mono text-[10px] font-semibold uppercase text-[#565D69]">
                  Documentation &amp; Evidence
                </p>
                <ul className="mt-2 space-y-1.5">
                  {entry.relatedDocs.map((d) => (
                    <li key={d.href}>
                      <Link href={d.href} className="font-semibold text-[#161B22] hover:text-[#3156D8]">
                        {d.label} →
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {/* Previous / Next Navigation */}
          <nav
            aria-label="Adjacent releases"
            className="flex flex-wrap items-center justify-between gap-4 border-t border-[#DCDCD5] pt-6 text-xs"
          >
            {previous ? (
              <Link
                href={`/changelog/${previous.slug}`}
                className="inline-flex items-center gap-1.5 font-semibold text-[#161B22] hover:text-[#3156D8]"
              >
                <ArrowLeft className="size-3.5" aria-hidden="true" />
                Older: {previous.version}
              </Link>
            ) : (
              <span />
            )}
            {next ? (
              <Link
                href={`/changelog/${next.slug}`}
                className="inline-flex items-center gap-1.5 font-semibold text-[#161B22] hover:text-[#3156D8]"
              >
                Newer: {next.version}
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
            ) : null}
          </nav>
        </div>
      </section>
    </main>
  );
}
