"use client";
import { StartPanel } from "../public-pages/Editorial";
import s from "../public-pages/editorial.module.css";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ChevronDown, Search } from "lucide-react";
import { cn } from "@arclivo/ui";
import type { PublicPlanCatalogResult } from "@/server/marketing/public-plans.service";
import { useMarketingLocale } from "@/features/marketing/localization";

import { COMPARE_CATEGORIES, COMPARE_ROWS, type CompareCapabilityState } from "./compare-data";

const STATE_BADGE_MAP: Record<CompareCapabilityState, { label: string; badgeClass: string }> = {
  AVAILABLE: {
    label: "Available",
    badgeClass: "border-[#BCE6CB] bg-[#ECFDF3] text-[#0F3B24]",
  },
  PREVIEW: {
    label: "Preview",
    badgeClass: "border-[#E3B252] bg-[#FFCB70]/35 text-[#3D2800]",
  },
  PLANNED: {
    label: "Planned",
    badgeClass: "border-[#C5C4BA] bg-[#EFEDE6] text-[#161B22]",
  },
  UNAVAILABLE: {
    label: "Unavailable",
    badgeClass: "border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]",
  },
  NOT_APPLICABLE: {
    label: "N/A",
    badgeClass: "border-[#DCDCD5] bg-[#FAF9F5] text-[#565D69]",
  },
};

export function ComparePageClient({ catalog }: { catalog: PublicPlanCatalogResult }) {
  const { pick } = useMarketingLocale();
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [diffOnly, setDiffOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedRowId, setExpandedRowId] = useState<string | null>(COMPARE_ROWS[0]?.id ?? null);
  const [selectedPlanCode, setSelectedPlanCode] = useState<string>(
    catalog.plans[0]?.code ?? "PUBLIC_CATALOG_PENDING",
  );

  const activePlan =
    catalog.plans.find((p) => p.code === selectedPlanCode) ?? catalog.plans[0] ?? null;

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return COMPARE_ROWS.filter((row) => {
      if (selectedCategory !== "ALL" && row.category !== selectedCategory) return false;
      if (diffOnly) {
        const allSame =
          row.manualApproach.state === row.connectedCampus.state &&
          row.separateTools.state === row.connectedCampus.state;
        if (allSame) return false;
      }
      if (q) {
        const hay =
          `${row.feature.en} ${row.feature.hi} ${row.explanation.en} ${row.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [selectedCategory, diffOnly, searchQuery]);

  function renderCellBadge(state: CompareCapabilityState, note: string) {
    const meta = STATE_BADGE_MAP[state];
    return (
      <div className="space-y-1">
        <span
          className={cn(
            "inline-block rounded-[2px] border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase",
            meta.badgeClass,
          )}
        >
          {meta.label}
        </span>
        <p className="text-xs leading-snug text-[#565D69]">{note}</p>
      </div>
    );
  }

  return (
    <main id="main-content" className={s.page}>
      <StartPanel
        en={[
          "Compare features",
          "From paper registers",
          "to one system.",
          "Compare everyday tasks across paper records, separate apps and Arclivo. Filter by department or show just the differences.",
        ]}
        hi={[
          "तुलना",
          "काग़ज़ के रजिस्टर से",
          "एक ही सिस्टम तक।",
          "रजिस्टर, अलग-अलग ऐप और आर्कलिवो में रोज़ के कामों की तुलना करें।",
        ]}
      >
        {" "}
        {catalog.approvedCatalogAvailable && catalog.plans.length > 0 ? (
          <label className="block">
            <span className="font-medium text-[#161B22]">Compare a published plan</span>
            <select
              value={selectedPlanCode}
              onChange={(e) => setSelectedPlanCode(e.target.value)}
              className="mt-1 w-full rounded-[3px] border border-[#DCDCD5] bg-white px-2.5 py-1.5 text-xs"
            >
              {catalog.plans.map((p) => (
                <option key={p.planId} value={p.code}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <p className="text-[#565D69]">
            Pricing is by quote. You can still compare features across the three options.
          </p>
        )}
      </StartPanel>{" "}
      <section className="marketing-container space-y-6 py-10 lg:py-14">
        {/* Interactive Comparison Controls */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-[4px] border border-[#DCDCD5] bg-[#FFFFFF] p-4">
          <div
            className="flex flex-wrap gap-1.5"
            role="group"
            aria-label="Filter comparison categories"
          >
            <button
              type="button"
              onClick={() => setSelectedCategory("ALL")}
              className={cn(
                "cursor-pointer rounded-[3px] border px-3 py-1.5 text-xs font-medium",
                selectedCategory === "ALL"
                  ? "border-[#161B22] bg-[#161B22] text-white"
                  : "border-[#DCDCD5] bg-[#F5F3EE] text-[#161B22]",
              )}
            >
              All Categories
            </button>
            {COMPARE_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={cn(
                  "cursor-pointer rounded-[3px] border px-3 py-1.5 text-xs font-medium",
                  selectedCategory === cat
                    ? "border-[#161B22] bg-[#161B22] text-white"
                    : "border-[#DCDCD5] bg-[#F5F3EE] text-[#565D69] hover:text-[#161B22]",
                )}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="flex w-full flex-wrap items-center gap-3 lg:w-auto">
            <label className="relative flex-1 sm:w-56">
              <Search
                className="pointer-events-none absolute top-2.5 left-2.5 size-3.5 text-[#565D69]"
                aria-hidden="true"
              />
              <input
                type="search"
                aria-label="Search comparison capabilities"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter capabilities..."
                className="w-full rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE] py-1.5 pr-3 pl-8 text-xs text-[#161B22]"
              />
            </label>

            <label className="flex cursor-pointer items-center gap-2 rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE] px-3 py-1.5 text-xs font-medium text-[#161B22]">
              <input
                type="checkbox"
                checked={diffOnly}
                onChange={(e) => setDiffOnly(e.target.checked)}
                className="accent-[#3156D8]"
              />
              Show differences only
            </label>
          </div>
        </div>

        {/* Desktop Architectural Matrix */}
        <div className="hidden overflow-x-auto rounded-[4px] border border-[#DCDCD5] bg-[#FFFFFF] md:block">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-[#DCDCD5] bg-[#FAF9F5] text-xs font-semibold text-[#161B22]">
                <th className="w-[26%] p-4">Institutional Capability</th>
                <th className="w-[18%] p-4">Manual Registers &amp; Sheets</th>
                <th className="w-[18%] p-4">Separate Point Tools</th>
                <th className="w-[20%] bg-[#F5F7FF] p-4 text-[#3156D8]">
                  Connected Campus (Arclivo)
                </th>
                <th className="w-[18%] p-4">
                  {activePlan ? activePlan.name : "Plan Module Scope"}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DCDCD5]">
              {filteredRows.map((row) => {
                const expanded = expandedRowId === row.id;
                const includedInPlan = activePlan?.features.includes(row.id) || activePlan !== null;

                return (
                  <tr key={row.id} className="align-top">
                    <td className="p-4">
                      <span className="block font-mono text-[10px] text-[#565D69] uppercase">
                        {row.category}
                      </span>
                      <button
                        type="button"
                        aria-expanded={expanded}
                        onClick={() => setExpandedRowId(expanded ? null : row.id)}
                        className="mt-1 flex cursor-pointer items-start gap-1.5 text-left text-sm font-semibold text-[#161B22] hover:text-[#3156D8]"
                      >
                        <span>{pick(row.feature)}</span>
                        <ChevronDown
                          className={cn(
                            "mt-0.5 size-4 shrink-0 transition-transform",
                            expanded && "rotate-180",
                          )}
                          aria-hidden="true"
                        />
                      </button>
                      {expanded ? (
                        <p className="mt-2 text-xs leading-relaxed text-[#565D69]">
                          {pick(row.explanation)}
                        </p>
                      ) : null}
                    </td>
                    <td className="p-4">
                      {renderCellBadge(row.manualApproach.state, row.manualApproach.note)}
                    </td>
                    <td className="p-4">
                      {renderCellBadge(row.separateTools.state, row.separateTools.note)}
                    </td>
                    <td className="bg-[#F5F7FF]/55 p-4">
                      {renderCellBadge(row.connectedCampus.state, row.connectedCampus.note)}
                    </td>
                    <td className="p-4 text-xs text-[#161B22]">
                      {activePlan ? (
                        <span className="font-mono text-[11px] font-semibold">
                          {includedInPlan ? row.approvedPlanScope : "Optional"}
                        </span>
                      ) : (
                        <span className="text-[#565D69]">{row.approvedPlanScope}</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Mobile Intentional Comparison Cards */}
        <div className="space-y-4 md:hidden">
          {filteredRows.map((row) => (
            <article
              key={row.id}
              className="space-y-3 rounded-[4px] border border-[#DCDCD5] bg-[#FFFFFF] p-4"
            >
              <div>
                <span className="font-mono text-[10px] text-[#3156D8] uppercase">
                  {row.category}
                </span>
                <h2 className="mt-0.5 text-base font-semibold text-[#161B22]">
                  {pick(row.feature)}
                </h2>
                <p className="mt-1 text-xs text-[#565D69]">{pick(row.explanation)}</p>
              </div>
              <div className="grid gap-2.5 border-t border-[#DCDCD5] pt-3">
                <div>
                  <p className="font-mono text-[10px] text-[#565D69]">MANUAL APPROACH</p>
                  {renderCellBadge(row.manualApproach.state, row.manualApproach.note)}
                </div>
                <div>
                  <p className="font-mono text-[10px] text-[#565D69]">SEPARATE POINT TOOLS</p>
                  {renderCellBadge(row.separateTools.state, row.separateTools.note)}
                </div>
                <div className="rounded-[3px] bg-[#F5F7FF] p-2.5">
                  <p className="font-mono text-[10px] font-semibold text-[#3156D8]">
                    ARCLIVO CONNECTED CAMPUS
                  </p>
                  {renderCellBadge(row.connectedCampus.state, row.connectedCampus.note)}
                </div>
              </div>
            </article>
          ))}
        </div>

        {filteredRows.length === 0 ? (
          <div className="rounded-[4px] border border-[#DCDCD5] bg-[#FFFFFF] p-8 text-center text-sm text-[#565D69]">
            No comparison capabilities match your current filter.
          </div>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-4 rounded-[4px] border border-[#DCDCD5] bg-[#FFFFFF] p-5 text-xs text-[#565D69]">
          <span>
            Want a scoped recommendation based on your institution size instead of static columns?
          </span>
          <div className="flex gap-3">
            <Link
              href="/tools/erp-selector"
              className="font-semibold text-[#3156D8] hover:underline"
            >
              Open ERP Selection Guide →
            </Link>
            <Link href="/demo/school" className="font-semibold text-[#161B22] hover:underline">
              Try Live ERP Demo →
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
