"use client";

import { PageCover } from "../showcase/PageCover";
import { PageClose, ProductFaqSection, RelatedDestinationsBand } from "../showcase/PageBands";
import s from "../showcase/showcase.module.css";
import Link from "next/link";
import { useState } from "react";
import { ArrowUpRight, BadgeCheck, FileText, FolderKanban, UserCheck } from "lucide-react";
import { cn } from "@arclivo/ui";
import { marketingRoutes } from "../config/marketing-config";

import { PlateSwitchPanel } from "../motion/MarketingMotion";

const officeWorkflows = [
  {
    id: "admissions",
    tabLabel: "New Admission File",
    code: "DESK-01",
    heading: "Move an approved enquiry onto the class roll without retyping details.",
    description:
      "Guardian contact details, birth records, uploaded documents, and fee category carry straight from admission review into the active student record.",
    steps: [
      "Verify guardian email/phone and document uploads in enquiry review",
      "Assign admission number, house, class, and section upon confirmation",
      "Generate first-term tuition invoice from verified category slab",
    ],
    route: "/products/admissions",
    routeLabel: "Explore Admissions",
  },
  {
    id: "documents",
    tabLabel: "TC & Bonafide Issue",
    code: "DESK-02",
    heading: "Print signed transfer and bonafide certificates in seconds.",
    description:
      "Populate official templates directly from verified student files so dates of birth in words, guardian names, and admission numbers match existing records.",
    steps: [
      "Select verified student dossier and confirm dues clearance checklist",
      "Preview Transfer Certificate or Bonafide layout before printing",
      "Maintain timestamped issuance reference inside the student history",
    ],
    route: "/products/documents",
    routeLabel: "ID Cards & Certificates",
  },
  {
    id: "promotions",
    tabLabel: "Annual Class Promotion",
    code: "DESK-03",
    heading: "Advance cohorts while locking historical academic years.",
    description:
      "Preview passing students into next year's sections during annual rollover without overwriting previous term attendance or fee ledgers.",
    steps: [
      "Lock the outgoing academic year to protect closed registers and marks",
      "Assign new session class/section mappings and transport updates in batch",
      "Keep transferred or alumni records archived in read-only lookup mode",
    ],
    route: "/products/student-management",
    routeLabel: "Student Information System",
  },
  {
    id: "front-office",
    tabLabel: "Enquiries & Office Support",
    code: "DESK-04",
    heading: "Keep phone calls, visitor logs, and parent counters organized.",
    description:
      "Handle parent profile updates, late fee waivers requiring coordinator sign-off, and staff file updates from dedicated administrative permissions.",
    steps: [
      "Link verified parents explicitly—never relying on name matching",
      "Update section swaps with instant ripple across timetable & attendance",
      "Export clean class lists with CSV formula safety built in",
    ],
    route: "/products/school-erp",
    routeLabel: "Complete School ERP",
  },
] as const;

export function AdministratorsSolutionPage() {
  const [selectedId, setSelectedId] =
    useState<(typeof officeWorkflows)[number]["id"]>("admissions");
  const current = officeWorkflows.find((item) => item.id === selectedId) ?? officeWorkflows[0]!;

  return (
    <main id="main-content" className={s.page}>
      <PageCover page="Administrators" />
      <div id="explore" className={s.experience} data-page="Administrators">
        {/* Interactive Office Queue Workbench */}
        <section className="border-b border-[#E4E7EC] bg-[#FFFFFF]">
          <div className="marketing-container space-y-8 py-16 lg:py-22">
            <div className="max-w-2xl space-y-2">
              <span className={s.eyebrow}>School office</span>
              <h2 className={s.title}>What’s waiting at reception?</h2>
            </div>

            <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
              <div
                className="grid gap-2.5 lg:col-span-4"
                role="tablist"
                aria-label="Office administrative workflows"
              >
                {officeWorkflows.map((flow) => {
                  const selected = flow.id === selectedId;
                  return (
                    <button
                      key={flow.id}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => setSelectedId(flow.id)}
                      className={cn(
                        "flex cursor-pointer items-center justify-between rounded-xl border px-4 py-3.5 text-left transition-colors",
                        selected
                          ? "border-[#1746D1] bg-[#EFF5FF] text-[#081B38]"
                          : "border-[#E4E7EC] bg-[#F8FAFC] text-[#475467] hover:border-[#1746D1] hover:text-[#081B38]",
                      )}
                    >
                      <div>
                        <span className="block font-mono text-[11px] font-semibold text-[#1746D1]">
                          {flow.code}
                        </span>
                        <span className="text-sm font-bold">{flow.tabLabel}</span>
                      </div>
                      <ArrowUpRight className="size-4 shrink-0 opacity-65" aria-hidden="true" />
                    </button>
                  );
                })}
              </div>

              <div className="rounded-2xl border border-[#E4E7EC] bg-[#F8FAFC] p-6 sm:p-8 lg:col-span-8">
                <PlateSwitchPanel switchKey={current.id} className="space-y-6">
                  <div className="space-y-2 border-b border-[#E4E7EC] pb-5">
                    <span className="font-mono text-xs font-semibold text-[#1746D1]">
                      {current.code} · ADMINISTRATIVE WORKFLOW
                    </span>
                    <h3 className="text-2xl font-bold text-[#081B38]">{current.heading}</h3>
                    <p className="text-sm leading-relaxed text-[#475467]">{current.description}</p>
                  </div>

                  <ol className="space-y-3">
                    {current.steps.map((step, i) => (
                      <li
                        key={step}
                        className="flex items-start gap-3 rounded-xl border border-[#E4E7EC] bg-[#FFFFFF] p-4 text-sm text-[#101828]"
                      >
                        <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-[#EFF5FF] font-mono text-xs font-bold text-[#1746D1]">
                          0{i + 1}
                        </span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ol>

                  <div>
                    <Link
                      href={current.route}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#081B38] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#1746D1]"
                    >
                      <span>{current.routeLabel}</span>
                      <ArrowUpRight className="size-4" aria-hidden="true" />
                    </Link>
                  </div>
                </PlateSwitchPanel>
              </div>
            </div>
          </div>
        </section>

        {/* Core Administration Capabilities */}
        <section className="border-b border-[#E4E7EC] bg-[#F8FAFC]">
          <div className="marketing-container grid gap-6 py-16 md:grid-cols-2 lg:grid-cols-4 lg:py-20">
            {[
              {
                icon: FolderKanban,
                title: "Single Student File",
                body: "Hold documents, guardian IDs, previous school details, and medical notes securely in one place.",
              },
              {
                icon: UserCheck,
                title: "Staff Onboarding",
                body: "Keep joining details, subject mappings, department assignments, and leave credits organized.",
              },
              {
                icon: FileText,
                title: "Bulk ID Card Runs",
                body: "Print batch front-and-back student and staff ID cards straight from verified profile photos.",
              },
              {
                icon: BadgeCheck,
                title: "Audit-Clean Exports",
                body: "Download register totals and student lists for inspection committees safely and quickly.",
              },
            ].map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.title}
                  className="space-y-3 rounded-2xl border border-[#E4E7EC] bg-[#FFFFFF] p-6"
                >
                  <div className="inline-flex size-9 items-center justify-center rounded-lg bg-[#EFF5FF] text-[#1746D1]">
                    <Icon className="size-4" aria-hidden="true" />
                  </div>
                  <h3 className="text-base font-bold text-[#081B38]">{card.title}</h3>
                  <p className="text-sm leading-relaxed text-[#475467]">{card.body}</p>
                </div>
              );
            })}
          </div>
        </section>

        <ProductFaqSection
          heading="Questions school office teams ask"
          items={[
            {
              question:
                "Do office clerks need different logins for admissions, documents, and fees?",
              answer:
                "Each staff member signs in once with their role permissions—receptionists, admission counselors, and accounts clerks each see the tools authorized for their desk.",
            },
            {
              question: "Can we print custom school letterheads and Transfer Certificates?",
              answer:
                "Yes. ID Card & Certificate templates pull verified student details into printable layouts featuring your school seal and principal signatory line.",
            },
          ]}
        />

        <RelatedDestinationsBand
          eyebrow="Related Teams"
          heading="See how neighbouring departments work in Arclivo"
          items={[
            {
              category: "Operations",
              title: "Operations Teams",
              summary:
                "Dedicated guides for librarians, transport desks, hostel wardens, and storekeepers.",
              href: "/solutions/school-operations",
            },
            {
              category: "Finance",
              title: "For Accountants",
              summary: "Tuition ledgers, sequential receipts, concessions, and cashbook summaries.",
              href: "/solutions/accountants",
            },
            {
              category: "Documents",
              title: "ID Cards & Certificates",
              summary: "Generate clean Transfer Certificates, Bonafides, and student photo badges.",
              href: "/products/documents",
            },
          ]}
        />
      </div>
      <PageClose
        page="Administrators"
        primaryHref={marketingRoutes.bookDemo}
        secondaryHref="/features"
        secondaryLabel="All features"
      />
    </main>
  );
}
