"use client";

import { PageCover } from "../showcase/PageCover";
import { PageClose, ProductFaqSection, RelatedDestinationsBand } from "../showcase/PageBands";
import s from "../showcase/showcase.module.css";
import Link from "next/link";
import { useState } from "react";
import { ArrowUpRight, Building2, CheckCircle2, FileBarChart2, Lock, Wallet } from "lucide-react";
import { cn } from "@arclivo/ui";
import { marketingRoutes } from "../config/marketing-config";

import { PlateSwitchPanel } from "../motion/MarketingMotion";

type OwnerLensId = "single-campus" | "multi-branch" | "trust-finance";

interface GovernanceLens {
  id: OwnerLensId;
  label: string;
  headline: string;
  summary: string;
  focusRows: readonly { label: string; value: string; status: string }[];
  safeguardNote: string;
}

const governanceLenses: readonly GovernanceLens[] = [
  {
    id: "single-campus",
    label: "Single-School Owner",
    headline: "See collections, staffing, and admission intake without chasing registers.",
    summary:
      "Review how daily campus finances, teacher attendance, and enquiry conversions progress in one organized owner view—while department heads handle routine execution.",
    focusRows: [
      {
        label: "Term II Fee Recovery (Fictional Campus)",
        value: "₹74.20 Lakh / ₹82.00 Lakh",
        status: "Reconciled",
      },
      {
        label: "Pending Academic Year Enquiries",
        value: "148 active dossiers",
        status: "Admissions Desk",
      },
      { label: "Approved Staff Cover Today", value: "4 periods covered", status: "Timetable Sync" },
    ],
    safeguardNote:
      "Role isolation keeps staff salary modifications and official receipt approvals traceable under named administrative officers.",
  },
  {
    id: "multi-branch",
    label: "Multi-Branch Trustee",
    headline: "Compare campus operations while respecting local principal authority.",
    summary:
      "Inspect branch-by-branch enrolment numbers, pending fee balances, and attendance patterns across affiliated schools under one educational trust.",
    focusRows: [
      {
        label: "Main Campus · Senior Secondary",
        value: "1,420 enrolled · 94.1% term attendance",
        status: "Active Session",
      },
      {
        label: "East Wing Branch · Primary",
        value: "610 enrolled · 95.3% term attendance",
        status: "Active Session",
      },
      {
        label: "South Campus · New Intake",
        value: "88 verified applications",
        status: "Review Open",
      },
    ],
    safeguardNote:
      "Branch queries enforce active campus and session boundaries so closed year figures cannot be altered silently.",
  },
  {
    id: "trust-finance",
    label: "Trust Finance & Audit",
    headline: "Track receipts, concessions, and branch expenditure with clear audit logs.",
    summary:
      "Keep school fee collections separate from expense approvals, review manual concessions signed by coordinators, and export formula-safe CSV sheets.",
    focusRows: [
      {
        label: "Concession Approvals Logged",
        value: "19 sibling & merit cases",
        status: "Signed Notes",
      },
      {
        label: "Department Purchase Orders",
        value: "11 verified lab & library bills",
        status: "Accounts Desk",
      },
      {
        label: "Historical Academic Session 2024–25",
        value: "Closed · Read-Only Archive",
        status: "Locked",
      },
    ],
    safeguardNote:
      "Receipts are issued only upon recorded settlement and financial reports escape spreadsheet formulas.",
  },
];

export function SchoolOwnersSolutionPage() {
  const [selectedLens, setSelectedLens] = useState<OwnerLensId>("single-campus");
  const currentLens =
    governanceLenses.find((lens) => lens.id === selectedLens) ?? governanceLenses[0]!;

  return (
    <main id="main-content" className={s.page}>
      <PageCover page="SchoolOwners" />
      <div id="explore" className={s.experience} data-page="SchoolOwners">
        {/* Interactive Governance Switcher */}
        <section className="border-b border-[#E4E7EC] bg-[#081B38] text-white">
          <div className="marketing-container space-y-8 py-16 lg:py-22">
            <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
              <div className="max-w-2xl space-y-2">
                <span className={s.eyebrow}>Management preview</span>
                <h2 className={s.title}>Review the school’s progress.</h2>
              </div>

              <div
                className="flex flex-wrap gap-2"
                role="tablist"
                aria-label="Select management role perspective"
              >
                {governanceLenses.map((lens) => {
                  const active = lens.id === selectedLens;
                  return (
                    <button
                      key={lens.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setSelectedLens(lens.id)}
                      className={cn(
                        "cursor-pointer rounded-lg border px-4 py-2 text-xs font-semibold transition-colors",
                        active
                          ? "border-[#1746D1] bg-[#1746D1] text-white"
                          : "border-[#1C3764] bg-[#0E274E] text-[#B6C5DC] hover:text-white",
                      )}
                    >
                      {lens.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <PlateSwitchPanel switchKey={currentLens.id}>
              <div className="grid gap-6 rounded-2xl border border-[#1C3764] bg-[#0E274E] p-6 lg:grid-cols-12 lg:p-8">
                <div className="space-y-4 lg:col-span-5">
                  <span className="inline-block rounded-md bg-[#1746D1]/25 px-2.5 py-1 text-xs font-semibold text-[#B6C5DC]">
                    {currentLens.label}
                  </span>
                  <h3 className="text-2xl leading-snug font-bold text-white">
                    {currentLens.headline}
                  </h3>
                  <p className="text-sm leading-relaxed text-[#B6C5DC]">{currentLens.summary}</p>
                  <div className="rounded-xl border border-[#1C3764] bg-[#081B38] p-4 text-xs leading-relaxed text-[#B6C5DC]">
                    <strong className="text-white">Governance Guardrail: </strong>
                    {currentLens.safeguardNote}
                  </div>
                </div>

                <div className="space-y-3 lg:col-span-7">
                  {currentLens.focusRows.map((row) => (
                    <div
                      key={row.label}
                      className="flex flex-col gap-2 rounded-xl border border-[#1C3764] bg-[#081B38] p-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div>
                        <p className="text-xs text-[#B6C5DC]">{row.label}</p>
                        <p className="mt-1 text-base font-semibold text-white">{row.value}</p>
                      </div>
                      <span className="inline-flex w-fit items-center rounded-full bg-[#1746D1]/25 px-3 py-1 text-xs font-semibold text-[#B6C5DC]">
                        {row.status}
                      </span>
                    </div>
                  ))}
                  <p className="pt-1 text-xs text-[#B6C5DC]/80">
                    Illustrative figures above show sample records strictly for overview clarity.
                  </p>
                </div>
              </div>
            </PlateSwitchPanel>
          </div>
        </section>

        {/* Four Pillar Ownership Grid */}
        <section className="border-b border-[#E4E7EC] bg-[#FFFFFF]">
          <div className="marketing-container space-y-10 py-16 lg:py-22">
            <div className="max-w-2xl space-y-2">
              <span className="text-xs font-semibold tracking-wider text-[#1746D1] uppercase">
                Management Priorities
              </span>
              <h2 className="text-3xl font-bold tracking-tight text-[#081B38]">
                What the school office can manage.
              </h2>
            </div>

            <div className="grid gap-6 md:grid-cols-2">
              {[
                {
                  icon: Wallet,
                  title: "Clean Fee & Expense Oversight",
                  body: "Verify tuition receipts, outstanding dues by class, scholarship concessions, and vendor expenses without waiting weeks for manual counter tallying.",
                  href: "/products/fees-finance",
                  linkLabel: "View Fees & Finance",
                },
                {
                  icon: Building2,
                  title: "Multi-Branch & Session Control",
                  body: "Operate multiple school campuses from a single platform while keeping each campus website, academic schedule, and fee structure independent.",
                  href: "/products/multi-branch",
                  linkLabel: "Explore Multi-Branch",
                },
                {
                  icon: CheckCircle2,
                  title: "Staff Leave & Accountability",
                  body: "See department attendance, substitution coverage, payroll preparation, and document approvals with clear responsibility at every step.",
                  href: "/products/hr-payroll",
                  linkLabel: "View HR & Payroll",
                },
                {
                  icon: FileBarChart2,
                  title: "Admission Enquiries to Final Rolls",
                  body: "Follow new intake inquiries, admission interviews, document verification, and section capacities before closing each academic cohort.",
                  href: "/products/admissions",
                  linkLabel: "Explore Admissions",
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="flex flex-col justify-between space-y-4 rounded-2xl border border-[#E4E7EC] bg-[#F8FAFC] p-6 sm:p-7"
                  >
                    <div className="space-y-3">
                      <div className="inline-flex size-10 items-center justify-center rounded-xl bg-[#EFF5FF] text-[#1746D1]">
                        <Icon className="size-5" aria-hidden="true" />
                      </div>
                      <h3 className="text-xl font-bold text-[#081B38]">{item.title}</h3>
                      <p className="text-sm leading-relaxed text-[#475467]">{item.body}</p>
                    </div>
                    <Link
                      href={item.href}
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1746D1] hover:underline"
                    >
                      <span>{item.linkLabel}</span>
                      <ArrowUpRight className="size-4" aria-hidden="true" />
                    </Link>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* School Data Separation Reminder */}
        <section className="border-b border-[#E4E7EC] bg-[#EFF5FF]/55">
          <div className="marketing-container flex flex-col gap-5 py-12 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex max-w-2xl items-start gap-4">
              <div className="mt-0.5 inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#1746D1] text-white">
                <Lock className="size-5" aria-hidden="true" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#081B38]">
                  Every school owns its operational data boundary
                </h3>
                <p className="mt-1 text-sm text-[#475467]">
                  Staff permissions, fee records, and student vaults remain isolated inside your
                  institution’s tenant workspace.
                </p>
              </div>
            </div>
            <Link
              href={marketingRoutes.security}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[#E4E7EC] bg-[#FFFFFF] px-4 py-2.5 text-sm font-semibold text-[#081B38] hover:border-[#1746D1] hover:text-[#1746D1]"
            >
              <span>Read Security Controls</span>
              <ArrowUpRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
        </section>

        <ProductFaqSection
          heading="Questions from school founders and trust boards"
          items={[
            {
              question:
                "Can trustees check consolidated collections without altering school accounts?",
              answer:
                "Yes. Management roles provide read-only cross-campus reporting across collections, enquiries, and attendance while keeping day-to-day ledger entry inside each school's accounts portal.",
            },
            {
              question: "How long does switching away from paper registers take?",
              answer:
                "Schools usually import active student and staff lists first, configure fee schedules for the current term, and bring daily classroom attendance live step by step without halting regular operations.",
            },
          ]}
        />

        <RelatedDestinationsBand
          eyebrow="Related Solutions"
          heading="Explore how Arclivo supports your campus leadership team"
          items={[
            {
              category: "Leadership",
              title: "For Principals",
              summary: "Academic monitoring, substitution coordination, and circular approvals.",
              href: "/solutions/principals",
            },
            {
              category: "Finance",
              title: "For Accountants",
              summary: "Daily counter reconciliation, receipts, concessions, and expense logs.",
              href: "/solutions/accountants",
            },
            {
              category: "Expansion",
              title: "Multi-Branch Schools",
              summary: "Central governance across growing school groups and regional campuses.",
              href: "/solutions/multi-branch-schools",
            },
          ]}
        />
      </div>
      <PageClose
        page="SchoolOwners"
        primaryHref={marketingRoutes.bookDemo}
        secondaryHref={marketingRoutes.contact}
        secondaryLabel="Contact Us"
      />
    </main>
  );
}
