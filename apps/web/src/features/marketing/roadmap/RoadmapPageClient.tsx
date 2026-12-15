"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { AlertTriangle, ArrowRight } from "lucide-react";
import { cn } from "@arclivo/ui";
import { useMarketingLocale } from "@/features/marketing/localization";
import { MarketingBreadcrumb } from "@/features/marketing/shared/MarketingBreadcrumb";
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
    <main id="main-content" className="min-h-screen bg-[#F5F3EE]">
      <section className="border-b border-[#DCDCD5] bg-[#FFFFFF]">
        <div className="marketing-container pt-8 pb-12 lg:pt-14">
          <MarketingBreadcrumb
            items={[{ label: "Home", href: "/" }, { label: "Product Roadmap" }]}
          />

          <div className="mt-6 grid gap-8 lg:grid-cols-12 lg:items-end">
            <div className="space-y-4 lg:col-span-8">
              <span className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#3156D8]">
                THE NEXT CHAPTER OF THE CONNECTED CAMPUS
              </span>
              <h1 className="marketing-hero-h1-compact text-[#161B22]">
                {pick({
                  en: "Public Product Roadmap.",
                  hi: "सार्वजनिक उत्पाद रोडमैप एवं विकास दिशा।",
                })}
              </h1>
              <p className="max-w-2xl text-base leading-relaxed text-[#565D69]">
                {pick({
                  en: "Explore active engineering work alongside verified monorepo foundations and exploratory research—separated honestly from contractual delivery guarantees.",
                  hi: "अन्वेषण, नियोजित, विकासशील, प्रीव्यू और पूर्ण कार्यों का स्पष्ट वर्गीकरण।",
                })}
              </p>
            </div>

            <div className="rounded-[4px] border border-[#E3B252] bg-[#FFCB70]/25 p-4 text-xs text-[#3D2800] lg:col-span-4 space-y-1.5">
              <p className="flex items-center gap-1.5 font-semibold">
                <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
                Non-Binding Timeline Policy
              </p>
              <p className="leading-relaxed">
                Dates and stages reflect current engineering priorities and infrastructure gates; plans may change as security and readiness checks advance.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="marketing-container py-10 lg:py-14 space-y-8">
        {/* Category & Status Filter Bar */}
        <div className="flex flex-col gap-4 rounded-[4px] border border-[#DCDCD5] bg-[#FFFFFF] p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter roadmap by product">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCat(cat)}
                className={cn(
                  "cursor-pointer rounded-[3px] border px-2.5 py-1 text-xs font-medium",
                  selectedCat === cat
                    ? "border-[#161B22] bg-[#161B22] text-white"
                    : "border-[#DCDCD5] bg-[#F5F3EE] text-[#161B22]",
                )}
              >
                {cat === "ALL" ? "All Areas" : cat}
              </button>
            ))}
          </div>

          <label className="text-xs font-medium text-[#161B22]">
            Stage{" "}
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="ml-1.5 rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE] px-2.5 py-1.5 text-xs"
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
                className="flex flex-col justify-between rounded-[4px] border border-[#DCDCD5] bg-[#FFFFFF] p-6 space-y-4"
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-[10px] font-semibold uppercase text-[#3156D8]">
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
                  <h2 className="marketing-font-display text-lg font-semibold text-[#161B22]">
                    {pick(item.title)}
                  </h2>
                  <p className="text-sm leading-relaxed text-[#565D69]">
                    {pick(item.publicDescription)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#DCDCD5] pt-3 text-xs">
                  <span className="font-mono text-[11px] text-[#565D69]">
                    {item.targetWindowLabel ?? "Timeline Uncommitted"}
                  </span>
                  <div className="flex gap-3">
                    {item.relatedDocsHref ? (
                      <Link
                        href={item.relatedDocsHref}
                        className="inline-flex items-center gap-1 font-semibold text-[#3156D8] hover:underline"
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
