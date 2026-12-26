"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { cn } from "@arclivo/ui";

import { AvailabilityPill } from "@/features/marketing/shared/AvailabilityPill";
import { Find } from "../reading/Library";
import { ReaderHeader } from "../reading/Reader";
import { StartPanel } from "../public-pages/Editorial";
import s from "../reading/reading.module.css";
import {
  CHANGELOG_CATEGORIES,
  CHANGELOG_STAGE_LABELS,
  type ChangelogEntry,
} from "./changelog-registry";

export function ChangelogIndexClient({ entries }: { entries: readonly ChangelogEntry[] }) {
  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("ALL");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entries.filter((item) => {
      const catOk =
        selectedCategory === "ALL" ||
        item.categories.includes(selectedCategory as ChangelogEntry["categories"][number]);
      const qOk = !q || `${item.version} ${item.title} ${item.summary}`.toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [entries, query, selectedCategory]);

  return (
    <main className={s.page + " " + s.lessons} id="main-content">
      <StartPanel
        en={[
          "Release notes",
          "What’s new",
          "in Arclivo.",
          "Browse changes by version or product area. Check which updates are available to your school.",
        ]}
        hi={["अपडेट", "आर्कलिवो में", "नया क्या है?", "संस्करण या उत्पाद के अनुसार नए बदलाव देखें।"]}
      >
        <Find label="Search release notes" value={query} change={setQuery} />
      </StartPanel>{" "}
      <section className="marketing-container space-y-8 py-10 lg:py-14">
        {/* Category Filters */}
        <div
          className="flex flex-wrap gap-1.5"
          role="group"
          aria-label="Filter changelog categories"
        >
          <button
            type="button"
            onClick={() => setSelectedCategory("ALL")}
            className={cn(
              "cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-medium",
              selectedCategory === "ALL"
                ? "border-[#081B38] bg-[#081B38] text-white"
                : "border-[#E4E7EC] bg-white text-[#081B38]",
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
                "cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-medium",
                selectedCategory === cat
                  ? "border-[#081B38] bg-[#081B38] text-white"
                  : "border-[#E4E7EC] bg-white text-[#475467] hover:text-[#081B38]",
              )}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Chronological Editorial Timeline */}
        <div className="divide-y divide-[#E4E7EC] border-y border-[#E4E7EC]">
          {filtered.map((release) => (
            <article key={release.id} className="grid gap-6 py-10 lg:grid-cols-12 lg:items-start">
              {/* Left Sticky Date & Version Column */}
              <div className="space-y-2 lg:col-span-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-[2px] bg-[#081B38] px-2.5 py-0.5 font-mono text-xs font-semibold text-[#FFCB70]">
                    {release.version}
                  </span>
                  <time dateTime={release.releaseDate} className="font-mono text-xs text-[#475467]">
                    {release.releaseDate}
                  </time>
                </div>
                <p className="font-mono text-[10px] font-semibold tracking-wider text-[#1746D1] uppercase">
                  {CHANGELOG_STAGE_LABELS[release.releaseStage]}
                </p>
                <div className="pt-1">
                  <AvailabilityPill status={release.availability} />
                </div>
              </div>

              {/* Right Release Details */}
              <div className="space-y-5 rounded-2xl border border-[#E4E7EC] bg-[#FFFFFF] p-6 sm:p-8 lg:col-span-8">
                <div className="space-y-2">
                  <h2 className="marketing-h3 text-[#081B38]">
                    <Link href={`/changelog/${release.slug}`} className="hover:text-[#1746D1]">
                      {release.title}
                    </Link>
                  </h2>
                  <p className="text-sm leading-relaxed text-[#475467]">{release.summary}</p>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {release.categories.map((cat) => (
                    <span
                      key={cat}
                      className="rounded-[2px] border border-[#E4E7EC] bg-[#F8FAFC] px-2 py-0.5 font-mono text-[10px] text-[#475467]"
                    >
                      {cat}
                    </span>
                  ))}
                </div>

                <div className="space-y-3 border-t border-[#E4E7EC] pt-4">
                  {release.changes.map((chg, i) => (
                    <div key={i} className="space-y-0.5 text-xs">
                      <p className="font-semibold text-[#081B38]">
                        [{chg.category}] {chg.heading}
                      </p>
                      <p className="leading-relaxed text-[#475467]">{chg.detail}</p>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E4E7EC] pt-4 text-xs">
                  <div className="flex flex-wrap gap-2">
                    {release.affectedProducts.map((p) => (
                      <Link
                        key={p.href}
                        href={p.href}
                        className="font-medium text-[#1746D1] hover:underline"
                      >
                        {p.name}
                      </Link>
                    ))}
                  </div>
                  <Link
                    href={`/changelog/${release.slug}`}
                    className="inline-flex items-center gap-1 font-semibold text-[#081B38] hover:text-[#1746D1]"
                  >
                    Read Full Note <ArrowRight className="size-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-[#E4E7EC] bg-white p-8 text-center text-sm text-[#475467]">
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
    <main className={s.page + " " + s.lessons} id="main-content">
      <ReaderHeader
        dark
        home={["All releases", "/changelog"]}
        title={entry.title}
        intro={entry.summary}
      >
        <p className={s.meta}>
          <span>{entry.version}</span>
          <i />
          <time dateTime={entry.releaseDate}>{entry.releaseDate}</time>
          <i />
          {CHANGELOG_STAGE_LABELS[entry.releaseStage]}
        </p>
        <AvailabilityPill status={entry.availability} />
      </ReaderHeader>{" "}
      <section className="marketing-container py-12 lg:py-16">
        <div className="mx-auto max-w-4xl space-y-8 rounded-2xl border border-[#E4E7EC] bg-[#FFFFFF] p-6 sm:p-10">
          <div className="space-y-5">
            {entry.changes.map((chg, idx) => (
              <section key={idx} className="border-b border-[#E4E7EC] pb-5 last:border-b-0">
                <span className="font-mono text-[11px] font-semibold text-[#1746D1] uppercase">
                  {chg.category}
                </span>
                <h2 className="marketing-font-display mt-1 text-lg font-semibold text-[#081B38]">
                  {chg.heading}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#475467]">{chg.detail}</p>
              </section>
            ))}
          </div>

          {(entry.affectedProducts.length > 0 || entry.relatedDocs.length > 0) && (
            <div className="grid gap-4 rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] p-5 text-xs sm:grid-cols-2">
              <div>
                <p className="font-mono text-[10px] font-semibold text-[#475467] uppercase">
                  Affected Areas
                </p>
                <ul className="mt-2 space-y-1.5">
                  {entry.affectedProducts.map((p) => (
                    <li key={p.href}>
                      <Link href={p.href} className="font-semibold text-[#1746D1] hover:underline">
                        {p.name} →
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="font-mono text-[10px] font-semibold text-[#475467] uppercase">
                  Documentation &amp; Evidence
                </p>
                <ul className="mt-2 space-y-1.5">
                  {entry.relatedDocs.map((d) => (
                    <li key={d.href}>
                      <Link
                        href={d.href}
                        className="font-semibold text-[#081B38] hover:text-[#1746D1]"
                      >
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
            className="flex flex-wrap items-center justify-between gap-4 border-t border-[#E4E7EC] pt-6 text-xs"
          >
            {previous ? (
              <Link
                href={`/changelog/${previous.slug}`}
                className="inline-flex items-center gap-1.5 font-semibold text-[#081B38] hover:text-[#1746D1]"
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
                className="inline-flex items-center gap-1.5 font-semibold text-[#081B38] hover:text-[#1746D1]"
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
