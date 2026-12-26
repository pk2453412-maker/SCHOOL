"use client";
import { Heading } from "../public-pages/Editorial";
import s from "../public-pages/editorial.module.css";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ArrowRight,
  Building2,
  Calculator,
  Check,
  ChevronDown,
  Minus,
  RotateCcw,
} from "lucide-react";
import { cn } from "@arclivo/ui";
import type {
  PublicPlanCatalogResult,
  PublicPublishedPlanView,
} from "@/server/marketing/public-plans.service";
import { EditorialReveal, SmoothDisclosure } from "../motion/MarketingMotion";
import { ContextualConversionBand } from "../shared/ContextualConversionBand";

import { ProductFaqSection } from "../showcase/PageBands";

const studentSizePresets = [
  { label: "Up to 250 students", value: 220 },
  { label: "251–500 students", value: 450 },
  { label: "501–1,000 students", value: 850 },
  { label: "1,001–2,000 students", value: 1500 },
  { label: "2,001–5,000 students", value: 3200 },
  { label: "More than 5,000", value: 5500 },
] as const;

const billingCycleOptions = [
  { id: "MONTHLY", label: "Monthly" },
  { id: "QUARTERLY", label: "Quarterly" },
  { id: "HALF_YEARLY", label: "Half-Yearly" },
  { id: "ANNUAL", label: "Yearly" },
] as const;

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
  { id: "domain-assistance", label: "Custom Domain DNS Configuration", kind: "One-Time Service" },
  {
    id: "data-migration",
    label: "Structured Student & Ledger Data Preparation",
    kind: "One-Time Service",
  },
  {
    id: "staff-training",
    label: "Administrator, Teacher & Accounts Training",
    kind: "One-Time Service",
  },
  {
    id: "mobile-config",
    label: "School Branding & Mobile PWA Packaging",
    kind: "Subject to Host Setup",
  },
  { id: "extra-storage", label: "Additional Private Document Storage", kind: "Optional Capacity" },
] as const;

const fullComparisonCategories = [
  {
    name: "Core Records & Operations",
    rows: [
      {
        category: "Student Management",
        detail: "Student profiles, sibling links, promotions, verified guardians",
        foundation: "Included",
        comprehensive: "Included",
        group: "Included",
      },
      {
        category: "Admissions",
        detail: "Enquiries, document collection, review, roll enrolment",
        foundation: "Included",
        comprehensive: "Included",
        group: "Included",
      },
      {
        category: "Attendance",
        detail: "Homeroom & period registers keeping unmarked distinct",
        foundation: "Included",
        comprehensive: "Included",
        group: "Included",
      },
      {
        category: "Academics",
        detail: "Classes, sections, subject allocations & weekly timetables",
        foundation: "Included",
        comprehensive: "Included",
        group: "Included",
      },
      {
        category: "Examination",
        detail: "Exam scheduling, marks entry & coordinator locks",
        foundation: "Included",
        comprehensive: "Included",
        group: "Included",
      },
      {
        category: "Report Cards",
        detail: "Printable term progress cards without ranking noise",
        foundation: "Included",
        comprehensive: "Included",
        group: "Included",
      },
      {
        category: "Homework",
        detail: "Assignments, study attachments & teacher review feedback",
        foundation: "Included",
        comprehensive: "Included",
        group: "Included",
      },
    ],
  },
  {
    name: "Finance, People & Campus Wings",
    rows: [
      {
        category: "Fees and Finance",
        detail: "Fee schedules, concessions, receipts & financial reports",
        foundation: "Optional Scope",
        comprehensive: "Included",
        group: "Included",
      },
      {
        category: "HR and Payroll",
        detail: "Employee records, leaves, salary runs & private payslips",
        foundation: "Optional Scope",
        comprehensive: "Included",
        group: "Included",
      },
      {
        category: "Library",
        detail: "ISBN catalogue, barcodes, book lending & overdue logs",
        foundation: "Optional Scope",
        comprehensive: "Included",
        group: "Included",
      },
      {
        category: "Transport",
        detail: "Vehicles, routes, stop schedules & bus driver checklists",
        foundation: "Optional Scope",
        comprehensive: "Included",
        group: "Included",
      },
      {
        category: "Hostel",
        detail: "Dormitory blocks, beds, warden roll calls & visitors",
        foundation: "Optional Scope",
        comprehensive: "Optional Scope",
        group: "Included",
      },
      {
        category: "Inventory",
        detail: "Store stock ledgers, vendor orders & custodial assets",
        foundation: "Optional Scope",
        comprehensive: "Included",
        group: "Included",
      },
    ],
  },
  {
    name: "Digital Campus, Reporting & Governance",
    rows: [
      {
        category: "Communication",
        detail: "In-app circulars plus configurable SMS/Email/WhatsApp gateways",
        foundation: "Built-In Portal",
        comprehensive: "Built-In + Adapters",
        group: "Multi-Campus",
      },
      {
        category: "Documents",
        detail: "ID cards, Transfer Certificates & Bonafide letters",
        foundation: "Included",
        comprehensive: "Included",
        group: "Included",
      },
      {
        category: "Mobile Application",
        detail: "School-branded Android APK config & iPhone Safari PWA",
        foundation: "Architecture Preview",
        comprehensive: "Architecture Preview",
        group: "Architecture Preview",
      },
      {
        category: "School Website",
        detail: "20 curated templates, drafts, galleries & custom domain",
        foundation: "1 School Site",
        comprehensive: "1–3 Sites",
        group: "Per Campus",
      },
      {
        category: "Multi-Branch Management",
        detail: "Branch isolation paired with consolidated trust visibility",
        foundation: "1 Campus",
        comprehensive: "Up to 2 Campuses",
        group: "Multi-Branch",
      },
      {
        category: "Reports",
        detail: "Attendance, receivable & academic exports with CSV safety",
        foundation: "Standard Reports",
        comprehensive: "Full Reports",
        group: "Consolidated",
      },
      {
        category: "Customer Support",
        detail: "Authenticated tenant portal guidance & documentation",
        foundation: "Standard Portal",
        comprehensive: "Priority Coordination",
        group: "Dedicated Onboarding",
      },
    ],
  },
] as const;

const pricingFaqs = [
  {
    question: "How is subscription pricing structured when published?",
    answer:
      "Public rates load strictly from approved subscription plans configured inside Arclivo Billing. Where finalized public tiers are not published yet, our team prepares an itemized institutional quote tailored to your student strength and modules.",
  },
  {
    question: "Do optional setup services count as recurring monthly charges?",
    answer:
      "No. Guided data preparation, custom domain configuration, and initial staff training are separated cleanly from recurring software subscriptions.",
  },
  {
    question: "Can schools upgrade from Core ERP to Multi-Branch or add modules later?",
    answer:
      "Yes. Modules, student strength allowances, and additional school branches expand cleanly inside the same database tenant without migrating away from existing academic history.",
  },
  {
    question: "How do billing periods, cancellations, and refunds work?",
    answer:
      "Approved subscription agreements state the billing frequency, notice terms, and duplicate-settlement protections clearly. Review our Cancellation Policy and Refund Policy for current published terms.",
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
  const [billingPref, setBillingPref] =
    useState<(typeof billingCycleOptions)[number]["id"]>("MONTHLY");
  const [selectedModules, setSelectedModules] = useState<string[]>([
    "school-erp",
    "attendance",
    "website-builder",
    "finance",
  ]);
  const [selectedServices, setSelectedServices] = useState<string[]>(["website-onboarding"]);
  const [openGroup, setOpenGroup] = useState<string | null>(fullComparisonCategories[0]!.name);
  const [mobileTierTab, setMobileTierTab] = useState<"foundation" | "comprehensive" | "group">(
    "comprehensive",
  );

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
        }) ??
        catalog.plans[catalog.plans.length - 1] ??
        null;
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
      const cycleKey =
        billingPref === "ANNUAL"
          ? "ANNUAL"
          : billingPref === "QUARTERLY"
            ? "QUARTERLY"
            : billingPref === "HALF_YEARLY"
              ? "HALF_YEARLY"
              : "MONTHLY";
      const minor =
        plan.pricing.prices[cycleKey] ?? Object.values(plan.pricing.prices).find(Boolean);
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

  const queryContext = `plan=${encodeURIComponent(
    recommendation.matchedPublishedPlan?.code ?? recommendation.targetTierCode,
  )}&students=${students}&branches=${branches}&modules=${encodeURIComponent(selectedModules.join(","))}&services=${encodeURIComponent(selectedServices.join(","))}`;

  const quoteHref = `/request-quote?${queryContext}`;
  const demoHref = `/book-demo?source=pricing&${queryContext}`;
  const calculatorHref = `/pricing-calculator?${queryContext}`;

  return (
    <main id="main-content" className={s.page}>
      <section className={s.pricing}>
        <div className={"marketing-container " + s.pricingLayout}>
          <div className={s.estimate}>
            <Heading
              en={[
                "Pricing & plans",
                "A plan that fits",
                "your school.",
                "Choose the number of students, campuses and tools you need. Your recommendation updates as you go.",
              ]}
              hi={[
                "मूल्य और योजनाएँ",
                "आपके स्कूल के लिए",
                "सही योजना।",
                "विद्यार्थियों, शाखाओं और ज़रूरी सुविधाओं के हिसाब से योजना देखें।",
              ]}
            />
            <div className={s.result} aria-live="polite">
              <p>Suggested plan</p>
              <h2>{recommendation.matchedPublishedPlan?.name ?? recommendation.targetTierLabel}</h2>
              <p>
                {students.toLocaleString("en-IN")} students · {branches}{" "}
                {branches === 1 ? "campus" : "campuses"} · {selectedModules.length} modules
              </p>
              <strong>{matchedPriceDisplay ?? "Price on request"}</strong>
              {matchedPriceDisplay && (
                <p>
                  {billingCycleOptions.find((b) => b.id === billingPref)?.label} estimate before
                  applicable taxes
                </p>
              )}
              {recommendation.customConsultRequired && (
                <p>We’ll review hosting requirements with your team for a school of this size.</p>
              )}
            </div>
            <div className={s.actions}>
              <Link href={quoteHref} className="marketing-action" data-variant="gold">
                Request a quote <ArrowRight size={17} aria-hidden />
              </Link>
              <Link href={demoHref} className={s.link}>
                Book a demo <ArrowRight size={16} aria-hidden />
              </Link>
            </div>
          </div>
          <div className={s.builder}>
            <div className={s.reset}>
              <h2>Your school</h2>{" "}
              <button
                type="button"
                onClick={() => {
                  setStudents(450);
                  setBranches(1);
                  setBillingPref("MONTHLY");
                  setSelectedModules(["school-erp", "attendance", "website-builder", "finance"]);
                  setSelectedServices(["website-onboarding"]);
                }}
                className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-white/25 px-2.5 py-1 font-mono text-[10px] transition-colors hover:bg-white hover:text-[#081B38]"
              >
                <RotateCcw className="size-3" aria-hidden="true" />
                <span>Reset</span>
              </button>
            </div>
            <div className={s.inputs}>
              {/* School Size Preset Buttons */}
              <div className="space-y-2.5">
                <p className="text-xs font-semibold text-[#081B38]">How many students?</p>
                <div className="flex flex-wrap gap-1.5">
                  {studentSizePresets.map((preset) => (
                    <button
                      key={preset.label}
                      aria-pressed={students === preset.value}
                      type="button"
                      onClick={() => setStudents(preset.value)}
                      className={cn(
                        "cursor-pointer rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors",
                        students === preset.value
                          ? "border-[#1746D1] bg-[#EFF5FF] text-[#1746D1]"
                          : "border-[#E4E7EC] bg-[#F8FAFC] text-[#475467] hover:border-[#1746D1]",
                      )}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>
              {/* Fine-grained Sliders */}
              <div className="grid gap-6 border-t border-[#E4E7EC] pt-5 sm:grid-cols-2">
                <label className="block space-y-2.5 text-xs">
                  <span className="flex justify-between font-semibold text-[#081B38]">
                    <span>Estimated Students</span>
                    <span className="font-mono text-[#1746D1]">
                      {students.toLocaleString("en-IN")}
                    </span>
                  </span>
                  <input
                    type="range"
                    min={50}
                    max={6000}
                    step={50}
                    value={students}
                    onChange={(e) => setStudents(Number(e.target.value))}
                    className="marketing-range w-full accent-[#1746D1]"
                  />
                </label>

                <label className="block space-y-2.5 text-xs">
                  <span className="flex justify-between font-semibold text-[#081B38]">
                    <span>Campus Branches</span>
                    <span className="font-mono text-[#1746D1]">{branches}</span>
                  </span>
                  <input
                    type="range"
                    min={1}
                    max={15}
                    step={1}
                    value={branches}
                    onChange={(e) => setBranches(Number(e.target.value))}
                    className="marketing-range w-full accent-[#1746D1]"
                  />
                </label>
              </div>
              {/* Billing Frequency Toggle */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E4E7EC] pt-5">
                <span className="text-xs font-semibold text-[#081B38]">Billing frequency</span>
                <div
                  className="inline-flex flex-wrap gap-1 rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] p-1"
                  role="group"
                  aria-label="Billing preference"
                >
                  {billingCycleOptions.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={billingPref === opt.id}
                      onClick={() => setBillingPref(opt.id)}
                      className={cn(
                        "cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
                        billingPref === opt.id
                          ? "bg-[#081B38] text-white"
                          : "text-[#475467] hover:text-[#081B38]",
                      )}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
              {/* Modules Selection */}
              <div className="space-y-2.5 border-t border-[#E4E7EC] pt-5">
                <p className="text-xs font-semibold text-[#081B38]">
                  What would you like to manage?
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
                          "flex cursor-pointer items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-xs font-medium transition-colors",
                          active
                            ? "border-[#1746D1] bg-[#EFF5FF] font-semibold text-[#081B38]"
                            : "border-[#E4E7EC] bg-[#F8FAFC] text-[#475467] hover:border-[#1746D1]",
                        )}
                      >
                        <span>{mod.label}</span>
                        <span className="font-mono text-[10px]">{active ? "✓" : "+"}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
            <Link href={calculatorHref} className={s.link}>
              <Calculator size={17} aria-hidden />
              Open the detailed calculator <ArrowRight size={16} aria-hidden />
            </Link>
          </div>
        </div>
        <div className={"marketing-container " + s.notice}>
          <p>{catalog.notice}</p>
          <p>Changing your selections won’t start a subscription.</p>
        </div>
      </section>{" "}
      {/* SECTION 03: APPROVED PLANS OR TRANSPARENT TIER OVERVIEW */}
      {catalog.approvedCatalogAvailable && catalog.plans.length > 0 && (
        <section className="border-b border-[#E4E7EC] bg-[#FFFFFF]">
          <div className="marketing-container space-y-8 py-16 lg:py-20">
            <div className="max-w-2xl space-y-2">
              <span className="marketing-eyebrow">Approved Subscription Plans</span>
              <h2 className="marketing-section-h2 text-[#081B38]">Plans for your school.</h2>
            </div>

            <div className="grid gap-6 md:grid-cols-3">
              {catalog.plans.map((plan) => (
                <div
                  key={plan.planId}
                  className={cn(
                    "flex flex-col justify-between space-y-6 rounded-2xl border p-6 sm:p-7",
                    plan.isRecommended
                      ? "border-[#1746D1] bg-[#EFF5FF]/40 shadow-xs"
                      : "border-[#E4E7EC] bg-[#FFFFFF]",
                  )}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-[#1746D1]">
                        {plan.supportLevel} Support
                      </span>
                      {plan.isRecommended ? (
                        <span className="rounded-md bg-[#1746D1] px-2.5 py-0.5 text-[10px] font-semibold text-white">
                          Recommended Fit
                        </span>
                      ) : null}
                    </div>
                    <h3 className="text-xl font-bold text-[#081B38]">{plan.name}</h3>
                    <p className="text-sm leading-relaxed text-[#475467]">{plan.description}</p>
                    <p className="font-mono text-xs text-[#081B38]">
                      Cycles: {plan.billingCycles.join(", ")}
                    </p>
                  </div>

                  <Link
                    href={`/request-quote?plan=${encodeURIComponent(plan.code)}&students=${students}&branches=${branches}`}
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#081B38] px-5 text-xs font-semibold text-white transition-colors hover:bg-[#1746D1]"
                  >
                    <span>Discuss {plan.name}</span>
                    <ArrowRight className="size-3.5" aria-hidden="true" />
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}
      {/* SECTION 05: COMPLETE 20-CATEGORY COMPARISON MATRIX (DESKTOP STICKY + MOBILE SWITCHER) */}
      <section className="border-b border-[#E4E7EC] bg-[#F8FAFC]">
        <EditorialReveal className="marketing-container space-y-8 py-16 lg:py-22">
          <div className="max-w-2xl space-y-2">
            <span className="marketing-eyebrow">Complete Feature Comparison</span>
            <h2 className="marketing-section-h2 text-[#081B38]">Compare what’s included.</h2>
          </div>

          {/* Mobile Plan Switcher (< md) */}
          <div
            className="flex gap-2 md:hidden"
            role="tablist"
            aria-label="Select school tier on mobile"
          >
            {[
              { id: "foundation" as const, label: "Foundation" },
              { id: "comprehensive" as const, label: "Comprehensive" },
              { id: "group" as const, label: "Multi-Branch" },
            ].map((tier) => (
              <button
                key={tier.id}
                type="button"
                role="tab"
                aria-selected={mobileTierTab === tier.id}
                onClick={() => setMobileTierTab(tier.id)}
                className={cn(
                  "flex-1 cursor-pointer rounded-xl border py-2.5 text-xs font-semibold transition-colors",
                  mobileTierTab === tier.id
                    ? "border-[#1746D1] bg-[#1746D1] text-white"
                    : "border-[#E4E7EC] bg-[#FFFFFF] text-[#081B38]",
                )}
              >
                {tier.label}
              </button>
            ))}
          </div>

          <div className="divide-y divide-[#E4E7EC] overflow-hidden rounded-2xl border border-[#E4E7EC] bg-[#FFFFFF]">
            {fullComparisonCategories.map((group) => {
              const isOpen = openGroup === group.name;
              return (
                <div key={group.name}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenGroup(isOpen ? null : group.name)}
                    className="flex w-full cursor-pointer items-center justify-between px-6 py-4 text-left hover:bg-[#F8FAFC]"
                  >
                    <span className="marketing-font-display text-lg font-bold text-[#081B38]">
                      {group.name}
                    </span>
                    <ChevronDown
                      className={cn(
                        "size-4 text-[#475467] transition-transform duration-200",
                        isOpen && "rotate-180 text-[#1746D1]",
                      )}
                      aria-hidden="true"
                    />
                  </button>

                  <SmoothDisclosure open={isOpen}>
                    {/* Mobile Cards (< md) */}
                    <div className="divide-y divide-[#E4E7EC] border-t border-[#E4E7EC] p-4 md:hidden">
                      {group.rows.map((r) => (
                        <div
                          key={r.category}
                          className="flex items-start justify-between gap-3 py-3 text-xs"
                        >
                          <div>
                            <p className="font-bold text-[#081B38]">{r.category}</p>
                            <p className="mt-0.5 text-[#475467]">{r.detail}</p>
                          </div>
                          <span className="shrink-0 rounded-md bg-[#EFF5FF] px-2.5 py-1 font-semibold text-[#1746D1]">
                            {r[mobileTierTab]}
                          </span>
                        </div>
                      ))}
                    </div>

                    {/* Desktop Comparison Table (>= md) */}
                    <div className="hidden overflow-x-auto border-t border-[#E4E7EC] md:block">
                      <table className="w-full text-left text-xs">
                        <thead className="sticky top-0 border-b border-[#E4E7EC] bg-[#F8FAFC] font-mono text-[#475467] uppercase">
                          <tr>
                            <th className="px-6 py-3.5">Capability Category</th>
                            <th className="px-6 py-3.5">Foundation Campus</th>
                            <th className="px-6 py-3.5">Comprehensive Campus</th>
                            <th className="px-6 py-3.5">Multi-Branch Group</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E4E7EC]">
                          {group.rows.map((r) => (
                            <tr key={r.category}>
                              <td className="px-6 py-3.5">
                                <span className="block font-bold text-[#081B38]">{r.category}</span>
                                <span className="mt-0.5 block text-[#475467]">{r.detail}</span>
                              </td>
                              <td className="px-6 py-3.5 text-[#475467]">
                                {r.foundation === "Included" ? (
                                  <span className="inline-flex items-center gap-1 font-semibold text-[#065F46]">
                                    <Check className="size-3.5" aria-hidden="true" /> Included
                                  </span>
                                ) : r.foundation === "Optional Scope" ? (
                                  <span className="inline-flex items-center gap-1 text-[#475467]">
                                    <Minus className="size-3" aria-hidden="true" /> Optional Scope
                                  </span>
                                ) : (
                                  r.foundation
                                )}
                              </td>
                              <td className="px-6 py-3.5 font-semibold text-[#081B38]">
                                {r.comprehensive}
                              </td>
                              <td className="px-6 py-3.5 font-semibold text-[#1746D1]">
                                {r.group}
                              </td>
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
      {/* SECTION 06: OPTIONAL ADD-ONS & ONBOARDING SERVICES */}
      <section className="border-b border-[#E4E7EC] bg-[#FFFFFF]">
        <EditorialReveal className="marketing-container space-y-8 py-16 lg:py-20">
          <div className="flex flex-col gap-4 border-b border-[#E4E7EC] pb-6 md:flex-row md:items-end md:justify-between">
            <div className="space-y-2">
              <span className="marketing-eyebrow">Optional Add-On Services</span>
              <h2 className="marketing-h3 text-[#081B38]">Moving to Arclivo.</h2>
            </div>
            <p className="max-w-md text-xs text-[#475467]">
              One-time setup services and custom branding are quoted separately from recurring
              software licensing.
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
                    "cursor-pointer space-y-2 rounded-2xl border p-5 text-left transition-colors",
                    checked
                      ? "border-[#1746D1] bg-[#EFF5FF] shadow-xs"
                      : "border-[#E4E7EC] bg-[#F8FAFC] hover:border-[#1746D1]",
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] font-semibold text-[#1746D1] uppercase">
                      {svc.kind}
                    </span>
                    <span className="font-mono text-xs font-semibold text-[#081B38]">
                      {checked ? "Selected ✓" : "Include +"}
                    </span>
                  </div>
                  <p className="marketing-font-display text-base font-bold text-[#081B38]">
                    {svc.label}
                  </p>
                </button>
              );
            })}
          </div>
        </EditorialReveal>
      </section>
      {/* SECTION 07: ENTERPRISE & MULTI-BRANCH TRUSTS */}
      <section className="border-b border-[#E4E7EC] bg-[#081B38] text-white">
        <div className="marketing-container grid gap-8 py-16 lg:grid-cols-12 lg:items-center lg:py-20">
          <div className="space-y-4 lg:col-span-8">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-[#93C5FD]">
              <Building2 className="size-3.5" aria-hidden="true" />
              <span>Multi-Branch &amp; Large Institution Licensing</span>
            </div>
            <h2 className="text-3xl font-bold tracking-tight text-white">
              Running a school group, multi-wing trust, or 3,000+ student campus?
            </h2>
            <p className="max-w-2xl text-sm leading-relaxed text-[#B6C5DC]">
              Discuss consolidated trust governance, phased multi-campus rollout scheduling, and
              structured data preparation requirements with our institutional team.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 lg:col-span-4 lg:justify-end">
            <Link
              href={`/request-quote?plan=ENTERPRISE_GROUP&branches=${Math.max(2, branches)}`}
              className="inline-flex h-12 items-center gap-2 rounded-xl bg-[#1746D1] px-6 text-sm font-semibold text-white hover:bg-[#3568E8]"
            >
              <span>Request Group Proposal</span>
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>
      {/* SECTION 08: PRICING FAQ */}
      <ProductFaqSection
        heading="Questions schools ask about pricing and billing"
        items={[...pricingFaqs]}
      />
      <ContextualConversionBand
        eyebrow="Commercial Consultation"
        title="Need a formal proposal tailored to your academic year?"
        description="Share your student count and required departments for a clear, documented quotation."
        primaryLabel="Request a Quote"
        primaryHref={quoteHref}
        secondaryLabel="Schedule Callback"
        secondaryHref="/request-callback"
      />
    </main>
  );
}
