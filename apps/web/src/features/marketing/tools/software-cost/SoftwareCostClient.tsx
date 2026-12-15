"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { AlertTriangle, RotateCcw, ShieldCheck } from "lucide-react";
import { cn } from "@arclivo/ui";
import type { PublicPlanCatalogResult } from "@/server/marketing/public-plans.service";
import { useMarketingLocale } from "@/features/marketing/localization";
import { MarketingBreadcrumb } from "@/features/marketing/shared/MarketingBreadcrumb";
import { formatPaiseInr } from "../fee-calculator/fee-calculator-engine";
import { evaluateSoftwareCostFromCatalog } from "./software-cost-engine";

const MODULE_OPTIONS = [
  { id: "school-erp", label: "Core ERP & Admissions" },
  { id: "attendance", label: "Attendance & Leave" },
  { id: "finance", label: "Fees & Double-Entry Accounting" },
  { id: "lms", label: "LMS & Online Assessments" },
  { id: "hr-payroll", label: "HR & Payroll" },
  { id: "automation", label: "Rule Automation & Analytics" },
] as const;

const OPTIONAL_SERVICES = [
  { id: "website-onboarding", label: "Guided School Website Setup" },
  { id: "domain-dns", label: "Custom Domain DNS Support" },
  { id: "data-migration", label: "Historical CSV Ledger Migration" },
  { id: "staff-training", label: "Coordinator Onboarding Sessions" },
] as const;

export function SoftwareCostClient({ catalog }: { catalog: PublicPlanCatalogResult }) {
  const { pick } = useMarketingLocale();
  const [students, setStudents] = useState(450);
  const [branches, setBranches] = useState(1);
  const [selectedModules, setSelectedModules] = useState<string[]>([
    "school-erp",
    "attendance",
    "finance",
  ]);
  const [needsWebsite, setNeedsWebsite] = useState(true);
  const [needsMobileConcept, setNeedsMobileConcept] = useState(false);
  const [billingCycle, setBillingCycle] = useState<"MONTHLY" | "ANNUAL">("MONTHLY");
  const [optionalServices, setOptionalServices] = useState<string[]>(["website-onboarding"]);

  const evaluation = useMemo(
    () =>
      evaluateSoftwareCostFromCatalog(catalog, {
        students,
        branches,
        selectedModules,
        needsWebsite,
        needsMobileConcept,
        billingCycle,
        optionalServices,
      }),
    [
      catalog,
      students,
      branches,
      selectedModules,
      needsWebsite,
      needsMobileConcept,
      billingCycle,
      optionalServices,
    ],
  );

  function toggleItem(list: string[], setter: (next: string[]) => void, id: string, minOne = false) {
    if (list.includes(id)) {
      if (minOne && list.length <= 1) return;
      setter(list.filter((x) => x !== id));
    } else {
      setter([...list, id]);
    }
  }

  function handleReset() {
    setStudents(450);
    setBranches(1);
    setSelectedModules(["school-erp", "attendance", "finance"]);
    setNeedsWebsite(true);
    setNeedsMobileConcept(false);
    setBillingCycle("MONTHLY");
    setOptionalServices(["website-onboarding"]);
  }

  return (
    <main id="main-content" className="min-h-screen bg-[#F5F3EE]">
      <section className="border-b border-[#DCDCD5] bg-[#FFFFFF]">
        <div className="marketing-container pt-8 pb-10 lg:pt-12">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <MarketingBreadcrumb
              items={[
                { label: "Home", href: "/" },
                { label: "Free Tools", href: "/tools" },
                { label: "Software Cost Estimator" },
              ]}
            />
            <button
              type="button"
              onClick={handleReset}
              className="cursor-pointer inline-flex items-center gap-1.5 rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE] px-3 py-1.5 text-xs font-medium text-[#161B22]"
            >
              <RotateCcw className="size-3.5" aria-hidden="true" />
              Reset Configuration
            </button>
          </div>

          <div className="mt-6 max-w-3xl space-y-3">
            <span className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#3156D8]">
              Published Subscription Plan Evaluator
            </span>
            <h1 className="marketing-hero-h1-compact text-[#161B22]">
              {pick({
                en: "School Software Cost Estimator",
                hi: "स्कूल सॉफ्टवेयर लागत अनुमानक",
              })}
            </h1>
            <p className="text-base leading-relaxed text-[#565D69]">
              {pick({
                en: "Configure campus size, branches, required modules, website scope, and billing preference against authoritative published plans—without fabricated prices.",
                hi: "विद्यालय के आकार और मॉड्यूल के अनुसार प्रकाशित योजनाओं का स्पष्ट आकलन प्राप्त करें।",
              })}
            </p>
          </div>
        </div>
      </section>

      <section className="marketing-container py-10 lg:py-14">
        <div className="grid gap-8 lg:grid-cols-12">
          {/* Left Configuration */}
          <div className="space-y-6 rounded-[4px] border border-[#DCDCD5] bg-[#FFFFFF] p-6 lg:col-span-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="text-xs font-medium text-[#161B22]">
                Student Count
                <input
                  type="number"
                  min={10}
                  max={50000}
                  value={students}
                  onChange={(e) => setStudents(Number(e.target.value) || 10)}
                  className="mt-1 w-full rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE] px-3 py-2 font-mono text-sm"
                />
              </label>

              <label className="text-xs font-medium text-[#161B22]">
                Campus Branches
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={branches}
                  onChange={(e) => setBranches(Number(e.target.value) || 1)}
                  className="mt-1 w-full rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE] px-3 py-2 font-mono text-sm"
                />
              </label>
            </div>

            <div>
              <p className="font-mono text-[10px] font-semibold uppercase text-[#565D69]">
                Required Platform Modules
              </p>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {MODULE_OPTIONS.map((mod) => {
                  const selected = selectedModules.includes(mod.id);
                  return (
                    <button
                      key={mod.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() =>
                        toggleItem(selectedModules, setSelectedModules, mod.id, true)
                      }
                      className={cn(
                        "cursor-pointer rounded-[3px] border px-3 py-2 text-left text-xs font-medium transition-colors",
                        selected
                          ? "border-[#3156D8] bg-[#E8EEFF] text-[#161B22]"
                          : "border-[#DCDCD5] bg-[#FAF9F5] text-[#565D69]",
                      )}
                    >
                      {mod.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 border-t border-[#DCDCD5] pt-4 text-xs">
              <label className="flex cursor-pointer items-center gap-2 rounded-[3px] border border-[#DCDCD5] bg-[#FAF9F5] p-3">
                <input
                  type="checkbox"
                  checked={needsWebsite}
                  onChange={(e) => setNeedsWebsite(e.target.checked)}
                  className="accent-[#3156D8]"
                />
                <span className="font-medium text-[#161B22]">School Website &amp; Custom Domain</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2 rounded-[3px] border border-[#DCDCD5] bg-[#FAF9F5] p-3">
                <input
                  type="checkbox"
                  checked={needsMobileConcept}
                  onChange={(e) => setNeedsMobileConcept(e.target.checked)}
                  className="accent-[#3156D8]"
                />
                <span className="font-medium text-[#161B22]">Mobile Identity (Architecture Preview)</span>
              </label>
            </div>

            <div className="space-y-2 border-t border-[#DCDCD5] pt-4">
              <p className="font-mono text-[10px] font-semibold uppercase text-[#565D69]">
                Billing Cycle Preference
              </p>
              <div className="flex gap-2">
                {(["MONTHLY", "ANNUAL"] as const).map((cycle) => (
                  <button
                    key={cycle}
                    type="button"
                    onClick={() => setBillingCycle(cycle)}
                    className={cn(
                      "cursor-pointer rounded-[3px] border px-4 py-2 text-xs font-semibold",
                      billingCycle === cycle
                        ? "border-[#161B22] bg-[#161B22] text-white"
                        : "border-[#DCDCD5] bg-[#F5F3EE] text-[#161B22]",
                    )}
                  >
                    {cycle === "MONTHLY" ? "Monthly Cycle" : "Annual Review Cycle"}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2 border-t border-[#DCDCD5] pt-4">
              <p className="font-mono text-[10px] font-semibold uppercase text-[#565D69]">
                Optional Onboarding Services
              </p>
              <div className="grid gap-2 sm:grid-cols-2">
                {OPTIONAL_SERVICES.map((srv) => {
                  const checked = optionalServices.includes(srv.id);
                  return (
                    <button
                      key={srv.id}
                      type="button"
                      aria-pressed={checked}
                      onClick={() =>
                        toggleItem(optionalServices, setOptionalServices, srv.id, false)
                      }
                      className={cn(
                        "cursor-pointer rounded-[3px] border px-3 py-2 text-left text-xs",
                        checked
                          ? "border-[#161B22] bg-[#F5F3EE] font-semibold text-[#161B22]"
                          : "border-[#DCDCD5] bg-white text-[#565D69]",
                      )}
                    >
                      {srv.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Authoritative Evaluation */}
          <div className="space-y-6 lg:col-span-6">
            <div className="rounded-[4px] border border-[#161B22] bg-[#FFFFFF] p-6 space-y-5">
              <div className="border-b border-[#DCDCD5] pb-4">
                <span className="font-mono text-[10px] font-semibold uppercase text-[#3156D8]">
                  Matched Scope &amp; Plan Result
                </span>
                <h2 className="mt-1 marketing-font-display text-2xl font-semibold text-[#161B22]">
                  {evaluation.recommendedTierName}
                </h2>
                <p className="mt-1 text-xs text-[#565D69]">
                  {students.toLocaleString("en-IN")} learners · {branches} branch(es) ·{" "}
                  {evaluation.billingCycleLabel}
                </p>
              </div>

              {evaluation.approvedCatalogAvailable && evaluation.recurringChargeMinor ? (
                <dl className="divide-y divide-[#DCDCD5] text-sm">
                  <div className="flex justify-between py-2.5">
                    <dt className="text-[#565D69]">Approved Recurring Cost ({evaluation.billingCycleLabel})</dt>
                    <dd className="font-mono font-bold text-[#3156D8]">
                      {formatPaiseInr(BigInt(evaluation.recurringChargeMinor))}
                    </dd>
                  </div>
                  <div className="flex justify-between py-2.5">
                    <dt className="text-[#565D69]">Approved One-Time / Optional Fees</dt>
                    <dd className="font-mono text-xs text-[#565D69]">
                      Scoped separately on formal order
                    </dd>
                  </div>
                </dl>
              ) : (
                <div
                  role="status"
                  className="rounded-[4px] border border-[#E3B252] bg-[#FFCB70]/25 p-4 text-xs text-[#3D2800] space-y-2"
                >
                  <p className="flex items-center gap-2 font-semibold">
                    <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
                    Commercial Pricing Cannot Yet Be Calculated
                  </p>
                  <p className="leading-relaxed">{evaluation.notice}</p>
                </div>
              )}

              <div className="rounded-[3px] border border-[#DCDCD5] bg-[#FAF9F5] p-4 space-y-2 text-xs">
                <p className="font-mono text-[10px] font-semibold uppercase text-[#565D69]">
                  Selected Scope Included in Estimate Review
                </p>
                <p className="text-[#161B22]">
                  Modules ({selectedModules.length}):{" "}
                  {selectedModules
                    .map((id) => MODULE_OPTIONS.find((m) => m.id === id)?.label ?? id)
                    .join(", ")}
                </p>
                <p className="text-[#565D69]">
                  Website Studio: {needsWebsite ? "Included in evaluation" : "Not selected"} · Mobile Concept:{" "}
                  {needsMobileConcept ? "Architecture Preview noted" : "Not selected"}
                </p>
                <p className="text-[#565D69]">
                  Optional Onboarding Items ({evaluation.oneTimeServicesListed.length}):{" "}
                  {evaluation.oneTimeServicesListed.length > 0
                    ? evaluation.oneTimeServicesListed
                        .map((id) => OPTIONAL_SERVICES.find((s) => s.id === id)?.label ?? id)
                        .join(", ")
                    : "None"}
                </p>
              </div>

              <div className="flex flex-wrap gap-3 border-t border-[#DCDCD5] pt-4">
                <Link
                  href="/pricing"
                  className="inline-flex h-10 items-center rounded-[3px] border border-[#161B22] bg-[#FFFFFF] px-4 text-xs font-semibold text-[#161B22] hover:bg-[#161B22] hover:text-white"
                >
                  View Full Pricing Configurator
                </Link>
                <Link
                  href="/tools/erp-selector"
                  className="inline-flex h-10 items-center rounded-[3px] bg-[#3156D8] px-4 text-xs font-semibold text-white hover:bg-[#2746B9]"
                >
                  Open ERP Selection Guide
                </Link>
              </div>

              <p className="flex items-start gap-2 text-[11px] text-[#565D69]">
                <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-[#3156D8]" aria-hidden="true" />
                <span>
                  Non-binding estimator only: never creates subscriptions, invoices, taxes, or CRM records.
                </span>
              </p>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
