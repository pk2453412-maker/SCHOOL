"use client";
import { StartPanel } from "../public-pages/Editorial";
import s from "../public-pages/editorial.module.css";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { ArrowRight, CheckCircle2, RotateCcw } from "lucide-react";
import { cn } from "@arclivo/ui";
import type {
  PublicPlanCatalogResult,
  PublicPublishedPlanView,
} from "@/server/marketing/public-plans.service";

import { ProductFaqSection } from "../showcase/PageBands";

const billingCycles = [
  { id: "MONTHLY", label: "Monthly" },
  { id: "QUARTERLY", label: "Quarterly" },
  { id: "HALF_YEARLY", label: "Half-Yearly" },
  { id: "ANNUAL", label: "Yearly" },
] as const;

const calculatorModules = [
  { id: "admissions", label: "Admissions & Student Management" },
  { id: "academics", label: "Attendance, Timetable & Examinations" },
  { id: "finance", label: "Fees, Receipts & Double-Entry Finance" },
  { id: "hr", label: "HR, Staff Leave & Private Payroll" },
  { id: "operations", label: "Library, Transport, Hostel & Inventory" },
  { id: "digital", label: "School Website Builder & Mobile PWA" },
] as const;

const optionalAddons = [
  { id: "data-migration", label: "Data Preparation & Record Migration Support" },
  { id: "website-setup", label: "School Website Setup & Custom Domain SSL" },
  { id: "staff-training", label: "Structured Department Training" },
] as const;

function formatCurrencyMinor(currency: string, minorString: string): string {
  const value = BigInt(minorString);
  const whole = value / 100n;
  const cents = value % 100n;
  const symbol = currency === "INR" ? "₹" : `${currency} `;
  return `${symbol}${whole.toLocaleString("en-IN")}${cents === 0n ? "" : `.${cents.toString().padStart(2, "0")}`}`;
}

export function PricingCalculatorPage({ catalog }: { catalog: PublicPlanCatalogResult }) {
  const searchParams = useSearchParams();
  const initialStudents = Number(searchParams?.get("students") ?? "");
  const initialBranches = Number(searchParams?.get("branches") ?? "");

  const [students, setStudents] = useState(
    Number.isFinite(initialStudents) && initialStudents >= 50 ? initialStudents : 500,
  );
  const [branches, setBranches] = useState(
    Number.isFinite(initialBranches) && initialBranches >= 1 ? initialBranches : 1,
  );
  const [selectedPlanCode, setSelectedPlanCode] = useState<string>(
    catalog.plans[0]?.code ?? "COMPREHENSIVE_CAMPUS",
  );
  const [billingCycle, setBillingCycle] = useState<(typeof billingCycles)[number]["id"]>("MONTHLY");
  const [modules, setModules] = useState<string[]>(["admissions", "academics", "finance"]);
  const [addons, setAddons] = useState<string[]>(["data-migration"]);

  function toggleItem(list: string[], setList: (v: string[]) => void, id: string, minOne = false) {
    if (list.includes(id)) {
      if (minOne && list.length <= 1) return;
      setList(list.filter((item) => item !== id));
    } else {
      setList([...list, id]);
    }
  }

  const matchedPlan: PublicPublishedPlanView | null = useMemo(() => {
    if (!catalog.approvedCatalogAvailable || catalog.plans.length === 0) return null;
    return catalog.plans.find((p) => p.code === selectedPlanCode) ?? catalog.plans[0] ?? null;
  }, [catalog, selectedPlanCode]);

  const approvedEstimate = useMemo(() => {
    if (!matchedPlan) return null;
    const p = matchedPlan.pricing;

    if (p.model === "FIXED") {
      const cyclePrice = p.prices[billingCycle] ?? Object.values(p.prices).find(Boolean);
      return cyclePrice ? formatCurrencyMinor(p.currency, cyclePrice) : null;
    }
    if (p.model === "PER_STUDENT") {
      const perStu = BigInt(p.pricePerStudentPerMonthMinor);
      const minCharge = BigInt(p.minimumMonthlyChargeMinor ?? "0");
      const raw = perStu * BigInt(students);
      return formatCurrencyMinor(p.currency, (raw > minCharge ? raw : minCharge).toString());
    }
    if (p.model === "TIERED") {
      let monthly = 0n;
      let prev = 0;
      let found = false;
      for (const tier of p.tiers) {
        const upTo = tier.upTo;
        const unit = BigInt(tier.monthlyMinor);
        if (p.method === "GRADUATED") {
          monthly += unit * BigInt(Math.max(0, Math.min(students, upTo ?? students) - prev));
        } else if (!found && students > 0 && (upTo === null || students <= upTo)) {
          monthly = p.method === "VOLUME" ? unit * BigInt(students) : unit;
          found = true;
        }
        if (upTo !== null) prev = upTo;
      }
      return formatCurrencyMinor(p.currency, monthly.toString());
    }
    return null;
  }, [matchedPlan, billingCycle, students]);

  const quoteTargetHref = `/request-quote?plan=${encodeURIComponent(
    matchedPlan?.code ??
      (branches > 1 || students > 1200 ? "ENTERPRISE_GROUP" : "COMPREHENSIVE_CAMPUS"),
  )}&students=${students}&branches=${branches}&modules=${encodeURIComponent(modules.join(","))}&services=${encodeURIComponent(addons.join(","))}`;

  return (
    <main id="main-content" className={s.page}>
      <StartPanel
        en={[
          "Pricing calculator",
          "Plan the year",
          "ahead.",
          "Add your students, campuses and setup needs. Use your selections to ask for an itemised quote.",
        ]}
        hi={[
          "मूल्य कैलकुलेटर",
          "आने वाले साल की",
          "योजना बनाएँ।",
          "विद्यार्थी, शाखाएँ और ज़रूरी सेवाएँ चुनकर विस्तृत कोटेशन माँगें।",
        ]}
      >
        <Link href="/pricing" className={s.link}>
          View pricing <ArrowRight size={17} aria-hidden />
        </Link>
      </StartPanel>{" "}
      <section data-calc className="marketing-container py-12 lg:py-16">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
          {/* Calculator Inputs Column */}
          <div className="space-y-8 rounded-2xl border border-[#E4E7EC] bg-[#F8FAFC] p-6 sm:p-8 lg:col-span-7">
            <div className="flex items-center justify-between border-b border-[#E4E7EC] pb-4">
              <h2 className="text-lg font-bold text-[#081B38]">Your school</h2>
              <button
                type="button"
                onClick={() => {
                  setStudents(500);
                  setBranches(1);
                  setBillingCycle("MONTHLY");
                  setModules(["admissions", "academics", "finance"]);
                  setAddons(["data-migration"]);
                }}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#E4E7EC] bg-[#FFFFFF] px-3 py-1.5 text-xs font-semibold text-[#081B38]"
              >
                <RotateCcw className="size-3" aria-hidden="true" />
                <span>Reset</span>
              </button>
            </div>

            <div className="grid gap-6 sm:grid-cols-2">
              <label className="block space-y-2 text-xs">
                <span className="font-semibold text-[#081B38]">Total Active Students</span>
                <input
                  type="number"
                  min={20}
                  max={50000}
                  value={students}
                  onChange={(e) => setStudents(Math.max(20, Number(e.target.value) || 20))}
                  className="h-11 w-full rounded-xl border border-[#CBD5E1] bg-[#FFFFFF] px-3.5 text-sm font-semibold text-[#081B38]"
                />
              </label>

              <label className="block space-y-2 text-xs">
                <span className="font-semibold text-[#081B38]">Number of School Branches</span>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={branches}
                  onChange={(e) => setBranches(Math.max(1, Number(e.target.value) || 1))}
                  className="h-11 w-full rounded-xl border border-[#CBD5E1] bg-[#FFFFFF] px-3.5 text-sm font-semibold text-[#081B38]"
                />
              </label>
            </div>

            {catalog.approvedCatalogAvailable && catalog.plans.length > 0 && (
              <div className="space-y-2.5 border-t border-[#E4E7EC] pt-5">
                <span className="block text-xs font-semibold text-[#081B38]">
                  2. Published Plan Selection
                </span>
                <div className="grid gap-2 sm:grid-cols-2">
                  {catalog.plans.map((p) => (
                    <button
                      key={p.planId}
                      type="button"
                      onClick={() => setSelectedPlanCode(p.code)}
                      className={cn(
                        "cursor-pointer rounded-xl border px-4 py-3 text-left text-xs font-semibold",
                        selectedPlanCode === p.code
                          ? "border-[#1746D1] bg-[#EFF5FF] text-[#1746D1]"
                          : "border-[#E4E7EC] bg-[#FFFFFF] text-[#081B38]",
                      )}
                    >
                      {p.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-2.5 border-t border-[#E4E7EC] pt-5">
              <span className="block text-xs font-semibold text-[#081B38]">
                Preferred Billing Cycle
              </span>
              <div className="flex flex-wrap gap-2">
                {billingCycles.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setBillingCycle(b.id)}
                    className={cn(
                      "cursor-pointer rounded-xl border px-4 py-2 text-xs font-semibold transition-colors",
                      billingCycle === b.id
                        ? "border-[#081B38] bg-[#081B38] text-white"
                        : "border-[#E4E7EC] bg-[#FFFFFF] text-[#475467]",
                    )}
                  >
                    {b.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2.5 border-t border-[#E4E7EC] pt-5">
              <span className="block text-xs font-semibold text-[#081B38]">
                Required School Capabilities
              </span>
              <div className="grid gap-2 sm:grid-cols-2">
                {calculatorModules.map((m) => {
                  const selected = modules.includes(m.id);
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => toggleItem(modules, setModules, m.id, true)}
                      className={cn(
                        "flex cursor-pointer items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-xs font-medium",
                        selected
                          ? "border-[#1746D1] bg-[#EFF5FF] font-semibold text-[#081B38]"
                          : "border-[#E4E7EC] bg-[#FFFFFF] text-[#475467]",
                      )}
                    >
                      <span>{m.label}</span>
                      <span>{selected ? "✓" : "+"}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2.5 border-t border-[#E4E7EC] pt-5">
              <span className="block text-xs font-semibold text-[#081B38]">
                Optional Onboarding Services
              </span>
              <div className="grid gap-2">
                {optionalAddons.map((a) => {
                  const selected = addons.includes(a.id);
                  return (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => toggleItem(addons, setAddons, a.id, false)}
                      className={cn(
                        "flex cursor-pointer items-center justify-between rounded-xl border px-4 py-2.5 text-left text-xs font-medium",
                        selected
                          ? "border-[#081B38] bg-[#FFFFFF] font-semibold text-[#081B38]"
                          : "border-[#E4E7EC] bg-[#FFFFFF]/60 text-[#475467]",
                      )}
                    >
                      <span>{a.label}</span>
                      <span>{selected ? "Included in Scope" : "Add"}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Summary Output Panel */}
          <aside className="space-y-6 rounded-2xl border border-[#081B38] bg-[#081B38] p-6 text-white sm:p-8 lg:sticky lg:top-24 lg:col-span-5">
            <div className="space-y-1 border-b border-[#1C3764] pb-4">
              <span className="font-mono text-[11px] font-semibold text-[#93C5FD] uppercase">
                {approvedEstimate ? "Estimated cost" : "Your selection"}
              </span>
              <p className="text-3xl font-bold text-white">
                {approvedEstimate ?? "Price on request"}
              </p>
              <p className="text-xs text-[#B6C5DC]">
                {approvedEstimate
                  ? `${billingCycles.find((b) => b.id === billingCycle)?.label ?? ""} estimate for ${students.toLocaleString("en-IN")} students`
                  : "Our team shares transparent commercial proposals matched to this exact scope."}
              </p>
            </div>

            <dl className="space-y-3 text-xs">
              <div className="flex justify-between border-b border-[#1C3764] pb-2">
                <dt className="text-[#B6C5DC]">Student Enrolment</dt>
                <dd className="font-mono font-semibold">{students.toLocaleString("en-IN")}</dd>
              </div>
              <div className="flex justify-between border-b border-[#1C3764] pb-2">
                <dt className="text-[#B6C5DC]">Campus Branches</dt>
                <dd className="font-mono font-semibold">{branches}</dd>
              </div>
              <div className="flex justify-between border-b border-[#1C3764] pb-2">
                <dt className="text-[#B6C5DC]">Preferred Frequency</dt>
                <dd className="font-semibold">
                  {billingCycles.find((b) => b.id === billingCycle)?.label}
                </dd>
              </div>
              <div className="flex justify-between border-b border-[#1C3764] pb-2">
                <dt className="text-[#B6C5DC]">Selected Modules</dt>
                <dd className="font-mono font-semibold">{modules.length}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#B6C5DC]">Onboarding Services</dt>
                <dd className="font-mono font-semibold">{addons.length}</dd>
              </div>
            </dl>

            <div className="space-y-2.5 pt-2">
              <Link
                href={quoteTargetHref}
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#1746D1] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#3568E8]"
              >
                <span>Carry Requirements to Request Quote</span>
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
              <Link
                href={`/book-demo?source=calculator&students=${students}&branches=${branches}`}
                className="inline-flex h-11 w-full items-center justify-center rounded-xl border border-[#1C3764] bg-[#0E274E] px-5 text-xs font-semibold text-white hover:border-[#3568E8]"
              >
                Book a demo
              </Link>
            </div>

            <div className="flex items-start gap-2 rounded-xl bg-[#0E274E] p-3.5 text-[11px] leading-relaxed text-[#B6C5DC]">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#93C5FD]" aria-hidden="true" />
              <span>You won’t be charged for an estimate.</span>
            </div>
          </aside>
        </div>
      </section>
      <ProductFaqSection
        heading="Questions about pricing calculation & quotes"
        items={[
          {
            question:
              "Are taxes or implementation services bundled silently into software calculations?",
            answer:
              "No. Recurring software pricing and one-time implementation services (such as migration assistance or domain setup) are displayed and quoted transparently as distinct items.",
          },
          {
            question: "What happens after I click 'Carry Requirements to Request Quote'?",
            answer:
              "Your student count, branch count, selected modules, and optional services pre-populate inside the multi-step Request Quote form without requiring re-entry.",
          },
        ]}
      />
    </main>
  );
}
