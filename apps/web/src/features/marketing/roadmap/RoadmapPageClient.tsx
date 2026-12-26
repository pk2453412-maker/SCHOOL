"use client";
import { StoryHero } from "../public-pages/Editorial";
import s from "../public-pages/editorial.module.css";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowRight } from "lucide-react";
import { cn } from "@arclivo/ui";
import { useMarketingLocale } from "@/features/marketing/localization";

import {
  ROADMAP_STATUS_META,
  type RoadmapItem,
  type RoadmapProductCategory,
  type RoadmapStatus,
} from "./roadmap-registry";

const CATEGORIES: readonly ("ALL" | RoadmapProductCategory)[] = [
  "ALL",
  "School ERP",
  "Website Studio",
  "Mobile Apps",
  "Learning & Docs",
  "Trust & Platform",
] as const;

const STATUSES: readonly ("ALL" | RoadmapStatus)[] = [
  "ALL",
  "EXPLORING",
  "PLANNED",
  "IN_DEVELOPMENT",
  "PREVIEW",
  "RELEASED",
] as const;

export function RoadmapPageClient({ items }: { items: readonly RoadmapItem[] }) {
  const { pick } = useMarketingLocale();
  const [selectedCat, setSelectedCat] = useState<string>("ALL");
  const [selectedStatus, setSelectedStatus] = useState<string>("ALL");

  const filtered = useMemo(() => {
    return items.filter((item) => {
      if (selectedCat !== "ALL" && item.productCategory !== selectedCat) return false;
      if (selectedStatus !== "ALL" && item.status !== selectedStatus) return false;
      return true;
    });
  }, [items, selectedCat, selectedStatus]);

  return (
    <main id="main-content" className={s.page}>
      <StoryHero name="roadmap" />{" "}
      <section id="explore" className="marketing-container space-y-8 py-10 lg:py-14">
        {/* Category & Status Filter Bar */}
        <div className="flex flex-col gap-4 rounded-2xl border border-[#E4E7EC] bg-[#FFFFFF] p-4 sm:flex-row sm:items-center sm:justify-between">
          <div
            className="flex flex-wrap gap-1.5"
            role="group"
            aria-label="Filter roadmap by product"
          >
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCat(cat)}
                className={cn(
                  "cursor-pointer rounded-xl border px-2.5 py-1 text-xs font-medium",
                  selectedCat === cat
                    ? "border-[#081B38] bg-[#081B38] text-white"
                    : "border-[#E4E7EC] bg-[#F8FAFC] text-[#081B38]",
                )}
              >
                {cat === "ALL" ? "All Areas" : cat}
              </button>
            ))}
          </div>

          <label className="text-xs font-medium text-[#081B38]">
            Stage{" "}
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="ml-1.5 rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] px-2.5 py-1.5 text-xs"
            >
              {STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st === "ALL" ? "All Stages" : ROADMAP_STATUS_META[st].label.en}
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* Roadmap Editorial Cards */}
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => {
            const stMeta = ROADMAP_STATUS_META[item.status];
            return (
              <article
                key={item.id}
                className="flex flex-col justify-between space-y-4 rounded-2xl border border-[#E4E7EC] bg-[#FFFFFF] p-6"
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-[10px] font-semibold text-[#1746D1] uppercase">
                      {item.productCategory}
                    </span>
                    <span
                      className={cn(
                        "rounded-[2px] border px-2 py-0.5 font-mono text-[10px] font-semibold",
                        stMeta.badgeClass,
                      )}
                    >
                      {pick(stMeta.label)}
                    </span>
                  </div>
                  <h2 className="marketing-font-display text-lg font-semibold text-[#081B38]">
                    {pick(item.title)}
                  </h2>
                  <p className="text-sm leading-relaxed text-[#475467]">
                    {pick(item.publicDescription)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E4E7EC] pt-3 text-xs">
                  <span className="font-mono text-[11px] text-[#475467]">
                    {item.targetWindowLabel ?? "Timeline Uncommitted"}
                  </span>
                  <div className="flex gap-3">
                    {item.relatedDocsHref ? (
                      <Link
                        href={item.relatedDocsHref}
                        className="inline-flex items-center gap-1 font-semibold text-[#1746D1] hover:underline"
                      >
                        Explore <ArrowRight className="size-3" aria-hidden="true" />
                      </Link>
                    ) : null}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </main>
  );
}
