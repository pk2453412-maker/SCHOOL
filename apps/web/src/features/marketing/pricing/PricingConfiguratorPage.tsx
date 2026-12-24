"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowRight, ChevronDown, RotateCcw } from "lucide-react";
import { cn } from "@arclivo/ui";
import type { PublicPlanCatalogResult, PublicPublishedPlanView } from "@/server/marketing/public-plans.service";
import { EditorialReveal, SmoothDisclosure } from "../motion/MarketingMotion";
import { AvailabilityPill } from "../shared/AvailabilityPill";
import { MarketingBreadcrumb } from "../shared/MarketingBreadcrumb";

const scaleModules = [
  { id: "school-erp", label: "Core School ERP & Admissions", tier: "foundation" },
  { id: "attendance", label: "Student & Employee Attendance", tier: "foundation" },
  { id: "website-builder", label: "Website Studio & Custom Domain", tier: "foundation" },
  { id: "finance", label: "Fees & Double-Entry Accounting", tier: "comprehensive" },
  { id: "lms", label: "Learning Management & Quizzes", tier: "comprehensive" },
  { id: "hr-payroll", label: "HR & Payroll Preparation", tier: "comprehensive" },
  { id: "automation", label: "Workflow Automation & Analytics", tier: "group" },
  { id: "mobile-apps", label: "School-Branded Mobile Suite (Preview)", tier: "group" },
] as const;

const optionalServicesList = [
  { id: "website-onboarding", label: "Guided School Website Setup", kind: "One-Time Service" },
  { id: "domain-assistance", label: "Custom Domain DNS Verification Support", kind: "One-Time Service" },
  { id: "data-migration", label: "Structured Student & Ledger Data Migration", kind: "One-Time Service" },
  { id: "staff-training", label: "Faculty & Finance Coordinator Onboarding", kind: "One-Time Service" },
  { id: "mobile-config", label: "White-Label Mobile Identity & PWA Packaging", kind: "Subject to SDK Readiness" },
  { id: "extra-storage", label: "Additional Private Document Storage Quota", kind: "Recurring Extension" },
] as const;

const comparisonGroups = [
  {
    name: "School Administration & Academics",
    rows: [
      { feature: "Admissions, student registry & cohorts", foundation: "Included", comprehensive: "Included", group: "Included" },
      { feature: "Timetables, clash detection & examinations", foundation: "Included", comprehensive: "Included", group: "Included" },
      { feature: "Multi-branch campus & session switching", foundation: "1 Branch", comprehensive: "Up to 2 Branches", group: "Custom Branches" },
    ],
  },
  {
    name: "Attendance, Finance & HR",
    rows: [
      { feature: "Explicit unmarked vs absent tracking", foundation: "Included", comprehensive: "Included", group: "Included" },
      { feature: "Minor-unit fee billing & official receipts", foundation: "Optional", comprehensive: "Included", group: "Included" },
      { feature: "Double-entry ledger & employee payroll runs", foundation: "Optional", comprehensive: "Included", group: "Included" },
    ],
  },
  {
    name: "Learning, Websites & Mobile Identity",
    rows: [
      { feature: "LMS digital classrooms, assignments & quizzes", foundation: "Optional", comprehensive: "Included", group: "Included" },
      { feature: "Twenty curated website templates & custom domains", foundation: "1 Website", comprehensive: "1–3 Websites", group: "Per Campus" },
      { feature: "Branded Android APK & Safari Web App identity", foundation: "Architecture Preview", comprehensive: "Architecture Preview", group: "Architecture Preview" },
    ],
  },
  {
    name: "Communication, Automation, Analytics & Storage",
    rows: [
      { feature: "In-app inbox + configurable SMS/Email/WhatsApp adapters", foundation: "Consent-Guarded", comprehensive: "Consent-Guarded", group: "Consent-Guarded" },
      { feature: "Rule-triggered workflows & scoped analytics dashboards", foundation: "Core Reports", comprehensive: "Full Reports", group: "Cross-Cohort" },
      { feature: "Private VPS document vault & role-based security", foundation: "Scoped Quota", comprehensive: "Expanded Quota", group: "Institutional Quota" },
    ],
  },
] as const;

function formatMinorUnits(currency: string, minorString: string): string {
  const value = BigInt(minorString);
  const whole = value / 100n;
  const cents = value % 100n;
  const symbol = currency === "INR" ? "₹" : `${currency} `;
  return `${symbol}${whole.toLocaleString("en-IN")}${cents === 0n ? "" : `.${cents.toString().padStart(2, "0")}`}`;
}

export function PricingConfiguratorPage({ catalog }: { catalog: PublicPlanCatalogResult }) {
  const [students, setStudents] = useState(450);
  const [branches, setBranches] = useState(1);
  const [billingPref, setBillingPref] = useState<"MONTHLY" | "ANNUAL_REVIEW">("MONTHLY");
  const [selectedModules, setSelectedModules] = useState<string[]>([
    "school-erp",
    "attendance",
    "website-builder",
    "finance",
  ]);
  const [selectedServices, setSelectedServices] = useState<string[]>(["website-onboarding"]);
  const [openGroup, setOpenGroup] = useState<string | null>(comparisonGroups[0]!.name);

  function toggleModule(id: string) {
    setSelectedModules((prev) =>
      prev.includes(id) ? (prev.length > 1 ? prev.filter((x) => x !== id) : prev) : [...prev, id],
    );
  }

  function toggleService(id: string) {
    setSelectedServices((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }

  // Evaluate approved catalog plans if configured, else compute truthful consultation scale tier
  const recommendation = useMemo(() => {
    const needsEnterprise =
      branches > 2 ||
      students > 1200 ||
      selectedModules.includes("automation") ||
      selectedModules.includes("mobile-apps");

    const needsComprehensive =
      !needsEnterprise &&
      (students > 250 ||
        branches > 1 ||
        selectedModules.includes("finance") ||
        selectedModules.includes("lms") ||
        selectedModules.includes("hr-payroll"));

    const targetTierCode = needsEnterprise
      ? "ENTERPRISE_GROUP"
      : needsComprehensive
        ? "COMPREHENSIVE_CAMPUS"
        : "FOUNDATION_CAMPUS";

    const targetTierLabel = needsEnterprise
      ? "Multi-Branch / Institutional Group Tier"
      : needsComprehensive
        ? "Comprehensive School Campus Tier"
        : "Foundation School Campus Tier";

    let matchedPublishedPlan: PublicPublishedPlanView | null = null;
    if (catalog.approvedCatalogAvailable && catalog.plans.length > 0) {
      matchedPublishedPlan =
        catalog.plans.find((p) => {
          const maxStudents = p.limits.activeStudents ? Number(p.limits.activeStudents) : Infinity;
          const maxBranches = p.limits.branches ? Number(p.limits.branches) : Infinity;
          return students <= maxStudents && branches <= maxBranches;
        }) ?? catalog.plans[catalog.plans.length - 1] ?? null;
    }

    const customConsultRequired = students > 5000 || branches > 10;
    return {
      targetTierCode,
      targetTierLabel,
      matchedPublishedPlan,
      customConsultRequired,
    };
  }, [students, branches, selectedModules, catalog]);

  const matchedPriceDisplay = useMemo(() => {
    const plan = recommendation.matchedPublishedPlan;
    if (!plan) return null;
    if (plan.pricing.model === "FIXED") {
      const minor =
        plan.pricing.prices[billingPref === "ANNUAL_REVIEW" ? "ANNUAL" : "MONTHLY"] ??
        Object.values(plan.pricing.prices).find(Boolean);
      return minor ? formatMinorUnits(plan.pricing.currency, minor) : null;
    }
    if (plan.pricing.model === "PER_STUDENT") {
      const perStudent = BigInt(plan.pricing.pricePerStudentPerMonthMinor);
      const minCharge = BigInt(plan.pricing.minimumMonthlyChargeMinor ?? "0");
      const raw = perStudent * BigInt(students);
      const total = raw > minCharge ? raw : minCharge;
      return formatMinorUnits(plan.pricing.currency, total.toString());
    }
    if (plan.pricing.model === "TIERED") {
      let monthly = 0n;
      let previous = 0;
      let selected = false;
      for (const tier of plan.pricing.tiers) {
        const limit = tier.upTo;
        const price = BigInt(tier.monthlyMinor);
        if (plan.pricing.method === "GRADUATED") {
          monthly += price * BigInt(Math.max(0, Math.min(students, limit ?? students) - previous));
        } else if (!selected && students > 0 && (limit === null || students <= limit)) {
          monthly = plan.pricing.method === "VOLUME" ? price * BigInt(students) : price;
          selected = true;
        }
        if (limit !== null) previous = limit;
      }
      return formatMinorUnits(plan.pricing.currency, monthly.toString());
    }
    return null;
  }, [recommendation, billingPref, students]);

  const demoHref = `/book-demo?source=pricing&plan=${encodeURIComponent(
    recommendation.matchedPublishedPlan?.code ?? recommendation.targetTierCode,
  )}&students=${students}&branches=${branches}`;

  return (
    <main id="main-content" className="min-h-screen bg-[#F5F3EE]">
      {/* ASYMMETRICAL COMMERCIAL CONFIGURATOR HERO */}
      <section className="border-b border-[#DCDCD5] bg-[#FFFFFF]">
        <div className="marketing-container pt-10 pb-16 lg:pt-14 lg:pb-24">
          <MarketingBreadcrumb
            items={[
              { label: "Home", href: "/" },
              { label: "Pricing & Plans" },
            ]}
          />

          <div className="grid gap-12 lg:grid-cols-12 lg:items-start">
            {/* Left Editorial Positioning */}
            <EditorialReveal className="space-y-6 lg:col-span-5">
              <div className="flex flex-wrap items-center gap-3">
                <span className="marketing-eyebrow">
                  Your School. Your Possibilities.
                </span>
                <AvailabilityPill
                  status={catalog.approvedCatalogAvailable ? "AVAILABLE" : "PLANNED"}
                  detail={catalog.notice}
                />
              </div>

              <h1 className="marketing-hero-h1 marketing-hero-h1-compact text-[#161B22]">
                A platform that{" "}
                <span className="marketing-serif-emphasis text-[#3156D8]">
                  grows
                </span>{" "}
                with your school.
              </h1>

              <p className="marketing-lead">
                Rather than forcing institutions into rigid feature bundles, configure your student strength, branch count, digital identity needs, and operational departments below to inspect your matching institutional tier.
              </p>

              {/* Transparent Catalog Disclosure */}
              <div className="rounded-[3px] border-l-2 border-[#3156D8] bg-[#F5F3EE] p-4 text-xs leading-relaxed text-[#161B22]">
                <p className="font-semibold uppercase font-mono text-[10px] text-[#3156D8]">
                  Commercial Catalog Transparency
                </p>
                <p className="mt-1 text-[#565D69]">{catalog.notice}</p>
              </div>
            </EditorialReveal>

            {/* Right Interactive Institutional Configurator Workbench */}
            <EditorialReveal delay={0.08} className="overflow-hidden rounded-[4px] border border-[#161B22] bg-[#F5F3EE] shadow-xs lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#161B22] bg-[#161B22] px-5 py-3 text-white">
                <span className="font-mono text-xs font-semibold text-[#FFCB70] uppercase">
                  Institutional Plan Configurator
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setStudents(450);
                    setBranches(1);
                    setBillingPref("MONTHLY");
                    setSelectedModules(["school-erp", "attendance", "website-builder", "finance"]);
                    setSelectedServices(["website-onboarding"]);
                  }}
                  className="inline-flex items-center gap-1 rounded-[2px] border border-white/30 px-2.5 py-1 font-mono text-[10px] hover:bg-white hover:text-[#161B22] transition-colors cursor-pointer"
                >
                  <RotateCcw className="size-3" aria-hidden="true" />
                  <span>Reset</span>
                </button>
              </div>

              <div className="p-6 lg:p-8 space-y-7">
                {/* Sliders & Billing Cycle */}
                <div className="grid gap-6 sm:grid-cols-2">
                  <label className="block space-y-2.5 text-xs">
                    <span className="flex justify-between font-semibold text-[#161B22]">
                      <span>Estimated Students</span>
                      <span className="font-mono text-[#3156D8]">{students.toLocaleString("en-IN")}</span>
                    </span>
                    <input
                      type="range"
                      min={50}
                      max={6000}
                      step={50}
                      value={students}
                      onChange={(e) => setStudents(Number(e.target.value))}
                      className="marketing-range w-full accent-[#3156D8]"
                    />
                  </label>

                  <label className="block space-y-2.5 text-xs">
                    <span className="flex justify-between font-semibold text-[#161B22]">
                      <span>Campus Branches</span>
                      <span className="font-mono text-[#3156D8]">{branches}</span>
                    </span>
                    <input
                      type="range"
                      min={1}
                      max={15}
                      step={1}
                      value={branches}
                      onChange={(e) => setBranches(Number(e.target.value))}
                      className="marketing-range w-full accent-[#3156D8]"
                    />
                  </label>
                </div>

                {/* Billing Cadence Preference */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#DCDCD5] pt-5">
                  <span className="font-mono text-[11px] font-semibold uppercase text-[#565D69]">
                    Preferred Review Cadence
                  </span>
                  <div className="inline-flex rounded-[3px] border border-[#161B22] bg-[#FFFFFF] p-0.5" role="group" aria-label="Billing preference">
                    <button
                      type="button"
                      aria-pressed={billingPref === "MONTHLY"}
                      onClick={() => setBillingPref("MONTHLY")}
                      className={cn(
                        "rounded-[2px] px-3 py-1.5 text-xs font-semibold cursor-pointer transition-colors",
                        billingPref === "MONTHLY" ? "bg-[#161B22] text-white" : "text-[#161B22]",
                      )}
                    >
                      Monthly Cycle
                    </button>
                    <button
                      type="button"
                      aria-pressed={billingPref === "ANNUAL_REVIEW"}
                      onClick={() => setBillingPref("ANNUAL_REVIEW")}
                      className={cn(
                        "rounded-[2px] px-3 py-1.5 text-xs font-semibold cursor-pointer transition-colors",
                        billingPref === "ANNUAL_REVIEW" ? "bg-[#161B22] text-white" : "text-[#161B22]",
                      )}
                    >
                      Annual Institutional
                    </button>
                  </div>
                </div>

                {/* Required Modules */}
                <div className="space-y-2.5 border-t border-[#DCDCD5] pt-5">
                  <p className="font-mono text-[11px] font-semibold uppercase text-[#565D69]">
                    Select Required Capabilities
                  </p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {scaleModules.map((mod) => {
                      const active = selectedModules.includes(mod.id);
                      return (
                        <button
                          key={mod.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => toggleModule(mod.id)}
                          className={cn(
                            "flex items-center justify-between rounded-[3px] border px-3 py-2 text-left text-xs font-medium cursor-pointer transition-colors",
                            active
                              ? "border-[#3156D8] bg-[#E8EEFF] text-[#161B22] font-semibold"
                              : "border-[#DCDCD5] bg-[#FFFFFF] text-[#565D69] hover:border-[#3156D8]",
                          )}
                        >
                          <span>{mod.label}</span>
                          <span className="font-mono text-[10px]">{active ? "✓" : "+"}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Result Recommendation Display */}
                <div className="rounded-[4px] border border-[#161B22] bg-[#FFFFFF] p-6 space-y-4 shadow-2xs">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between border-b border-[#DCDCD5] pb-4">
                    <div className="space-y-1">
                      <span className="font-mono text-[10px] font-semibold uppercase text-[#3156D8]">
                        Recommended Institutional Fit
                      </span>
                      <h2 className="marketing-h3 text-[#161B22]">
                        {recommendation.matchedPublishedPlan?.name ?? recommendation.targetTierLabel}
                      </h2>
                    </div>

                    <div className="sm:text-right shrink-0">
                      <p className="marketing-font-display text-2xl sm:text-3xl font-bold text-[#161B22]">
                        {matchedPriceDisplay ?? "Quote on Request"}
                      </p>
                      <p className="font-mono text-[10px] text-[#565D69]">
                        {matchedPriceDisplay
                          ? billingPref === "MONTHLY"
                            ? "Approved Monthly Estimate (Excl. taxes where applicable)"
                            : "Approved Institutional Billing Estimate"
                          : "No published public tariff active yet"}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-4 text-xs text-[#565D69]">
                    <span>
                      Scope: {students} students · {branches} branch(es) · {selectedModules.length} capability modules ·{" "}
                      {selectedServices.length} optional onboarding item(s)
                    </span>
                    <Link
                      href={demoHref}
                      className="inline-flex h-10 items-center gap-2 rounded-[3px] bg-[#3156D8] px-5 text-xs font-semibold text-white transition-colors hover:bg-[#2746B9]"
                    >
                      <span>Request Consultation With Selection</span>
                      <ArrowRight className="size-3.5" aria-hidden="true" />
                    </Link>
                  </div>

                  {recommendation.customConsultRequired && (
                    <p className="text-xs font-medium text-[#9A3412]">
                      Scale Threshold Notice: Multi-campus deployments above 5,000 students or 10 branches require dedicated infrastructure sizing review.
                    </p>
                  )}

                  <p className="text-[11px] text-[#565D69]">
                    Estimate Disclosure: Changing configurator values prepares an inquiry estimate only and never initiates a subscription contract or payment transaction.
                  </p>
                </div>
              </div>
            </EditorialReveal>
          </div>
        </div>
      </section>

      {/* Expandable 13-Domain Plan Comparison Matrix */}
      <section className="border-b border-[#DCDCD5] bg-[#F5F3EE]">
        <EditorialReveal className="marketing-container py-16 lg:py-22 space-y-8">
          <div className="max-w-2xl space-y-2">
            <span className="marketing-eyebrow">
              Capability Comparison Matrix
            </span>
            <h2 className="marketing-section-h2 text-[#161B22]">
              Compare operational tiers without hidden checkmarks.
            </h2>
          </div>

          <div className="overflow-hidden rounded-[4px] border border-[#DCDCD5] border-t-2 border-t-[#161B22] divide-y divide-[#DCDCD5] bg-[#FFFFFF]">
            {comparisonGroups.map((group) => {
              const isOpen = openGroup === group.name;
              return (
                <div key={group.name}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenGroup(isOpen ? null : group.name)}
                    className="flex w-full items-center justify-between px-6 py-4 text-left hover:bg-[#F9F8F4] cursor-pointer"
                  >
                    <span className="marketing-font-display text-lg font-semibold text-[#161B22]">
                      {group.name}
                    </span>
                    <ChevronDown
                      className={cn("size-4 text-[#565D69] transition-transform duration-200", isOpen && "rotate-180 text-[#3156D8]")}
                      aria-hidden="true"
                    />
                  </button>

                  <SmoothDisclosure open={isOpen}>
                    <div className="overflow-x-auto border-t border-[#DCDCD5]">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-[#F5F3EE] font-mono uppercase text-[#565D69]">
                          <tr>
                            <th className="px-6 py-3">Capability</th>
                            <th className="px-6 py-3">Foundation Campus</th>
                            <th className="px-6 py-3">Comprehensive Campus</th>
                            <th className="px-6 py-3">Group / Multi-Branch</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#DCDCD5]">
                          {group.rows.map((r) => (
                            <tr key={r.feature}>
                              <td className="px-6 py-3.5 font-medium text-[#161B22]">{r.feature}</td>
                              <td className="px-6 py-3.5 text-[#565D69]">{r.foundation}</td>
                              <td className="px-6 py-3.5 font-semibold text-[#161B22]">{r.comprehensive}</td>
                              <td className="px-6 py-3.5 text-[#3156D8] font-medium">{r.group}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </SmoothDisclosure>
                </div>
              );
            })}
          </div>
        </EditorialReveal>
      </section>

      {/* Optional Services Editorial Separation */}
      <section className="border-b border-[#DCDCD5] bg-[#FFFFFF]">
        <EditorialReveal className="marketing-container py-16 lg:py-22 space-y-8">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between border-b border-[#DCDCD5] pb-6">
            <div className="space-y-2">
              <span className="marketing-eyebrow">
                Optional Institutional Services
              </span>
              <h2 className="marketing-h3 text-[#161B22]">
                Onboarding, migration &amp; bespoke branding separated transparently.
              </h2>
            </div>
            <p className="max-w-md text-xs text-[#565D69]">
              One-time implementation assistance stays cleanly separated from recurring software subscriptions. Mobile build services follow host readiness verification.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {optionalServicesList.map((svc) => {
              const checked = selectedServices.includes(svc.id);
              return (
                <button
                  key={svc.id}
                  type="button"
                  aria-pressed={checked}
                  onClick={() => toggleService(svc.id)}
                  className={cn(
                    "rounded-[4px] border p-5 text-left transition-colors cursor-pointer space-y-2",
                    checked
                      ? "border-[#161B22] bg-[#F5F3EE] shadow-2xs"
                      : "border-[#DCDCD5] bg-[#FFFFFF] hover:border-[#3156D8]",
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] font-semibold uppercase text-[#3156D8]">
                      {svc.kind}
                    </span>
                    <span className="font-mono text-xs">{checked ? "Selected" : "Include"}</span>
                  </div>
                  <p className="marketing-font-display text-base font-semibold text-[#161B22]">
                    {svc.label}
                  </p>
                </button>
              );
            })}
          </div>
        </EditorialReveal>
      </section>
    </main>
  );
}
