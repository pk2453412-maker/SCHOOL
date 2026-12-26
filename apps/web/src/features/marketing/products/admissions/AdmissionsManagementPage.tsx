"use client";

import { PageCover } from "../../showcase/PageCover";
import { PageClose, ProductFaqSection, RelatedDestinationsBand } from "../../showcase/PageBands";
import s from "../../showcase/showcase.module.css";
import { useState } from "react";
import { CheckCircle2, ClipboardCheck, FileText, UserPlus } from "lucide-react";
import { cn } from "@arclivo/ui";

import { PlateSwitchPanel } from "../../motion/MarketingMotion";

const admissionStages = [
  {
    step: "01",
    name: "Enquiry Capture",
    source: "School Website Form or Front Desk",
    headline: "Capture parent enquiries without paper registers getting misplaced.",
    summary:
      "Prospective parents submit enquiries through your school’s website or reception desk, logging target class, contact details, and branch interest automatically.",
    checklist: [
      "Records applicant name, target class, branch, and parent contact",
      "Prevents lost enquiry slips during peak admission months",
      "Assigns status for counselor or coordinator follow-up",
    ],
    sampleCard: {
      applicant: "Ananya Deshmukh (Sample)",
      target: "Grade VI · Academic Session 2027–28",
      status: "New Enquiry Logged",
    },
  },
  {
    step: "02",
    name: "Application & Documents",
    source: "Admissions Desk & Parent Upload",
    headline: "Keep birth certificates, transfer papers and photos with the application.",
    summary:
      "Track missing vs submitted documents per applicant so office teams never chase the same parent twice for paperwork.",
    checklist: [
      "Structured checklist for birth certificate, TC, and photo proofs",
      "All uploaded documents stay in private tenant-isolated storage",
      "Tracks application status across review stages",
    ],
    sampleCard: {
      applicant: "Ananya Deshmukh (Sample)",
      target: "3 of 3 Mandatory Documents Verified",
      status: "Documents Complete",
    },
  },
  {
    step: "03",
    name: "Review & Approval",
    source: "Principal / Admission Committee",
    headline: "Approve seats against actual class capacity.",
    summary:
      "Reviewers inspect applicant readiness alongside available seats per class and section before confirming admission.",
    checklist: [
      "Checks target class capacity before final seat grant",
      "Records interview or assessment notes inside the application",
      "Separates waitlisted, approved, and declined applications",
    ],
    sampleCard: {
      applicant: "Ananya Deshmukh (Sample)",
      target: "Seat Approved · Section VI-A",
      status: "Approved by Principal",
    },
  },
  {
    step: "04",
    name: "Enrollment & Onboarding",
    source: "Automated Student Record Conversion",
    headline: "Convert approved applicants straight into active students.",
    summary:
      "With one confirmed action, Arclivo creates the student record, links verified guardians, assigns the section, and prepares the opening fee schedule.",
    checklist: [
      "Generates official admission number without manual re-typing",
      "Creates verified parent portal invitations",
      "Connects class enrollment with fee structures and transport stops",
    ],
    sampleCard: {
      applicant: "Ananya Deshmukh (Sample)",
      target: "Assigned Admission #ARC-2027-0118",
      status: "Enrolled in Grade VI-A",
    },
  },
] as const;

const faqs = [
  {
    question: "Do website admission enquiries flow directly into the school ERP?",
    answer:
      "Yes. Enquiry blocks built into Arclivo's School Website Builder route submissions straight into your school's admissions desk inside the same workspace.",
  },
  {
    question: "Can we configure required documents per admission class?",
    answer:
      "Office administrators review structured document requirements per applicant dossier and keep uploaded files inside private school storage.",
  },
  {
    question: "How do converted students get linked to parent logins?",
    answer:
      "Once an application converts to an active student enrollment, guardian records receive explicit school-verified links rather than open self-registration.",
  },
] as const;

export function AdmissionsManagementPage() {
  const [activeStepIdx, setActiveStepIdx] = useState(0);
  const current = admissionStages[activeStepIdx] ?? admissionStages[0]!;

  return (
    <main id="main-content" className={s.page}>
      <PageCover page="admissions" demo="/book-demo?interest=school-erp" />
      <div id="explore" className={s.experience} data-page="admissions">
        {/* INTERACTIVE ENQUIRY TO ENROLLMENT JOURNEY */}
        <section className="border-b border-[#E4E7EC] bg-[#FFFFFF]">
          <div className="marketing-container space-y-8 py-16 lg:py-22">
            <div className="max-w-2xl space-y-2">
              <span className={s.eyebrow}>Admission Lifecycle</span>
              <h2 className={s.title}>Follow a family’s application.</h2>
            </div>

            <div
              role="tablist"
              aria-label="Admission workflow stages"
              className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
            >
              {admissionStages.map((stage, idx) => {
                const selected = idx === activeStepIdx;
                return (
                  <button
                    key={stage.step}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setActiveStepIdx(idx)}
                    className={cn(
                      "flex cursor-pointer flex-col items-start rounded-[10px] border p-4 text-left transition-colors",
                      selected
                        ? "border-[#081B38] bg-[#081B38] text-white"
                        : "border-[#E4E7EC] bg-[#F8FAFC] text-[#101828] hover:border-[#1746D1]",
                    )}
                  >
                    <span
                      className={cn(
                        "font-mono text-xs font-bold",
                        selected ? "text-[#93C5FD]" : "text-[#1746D1]",
                      )}
                    >
                      STAGE {stage.step}
                    </span>
                    <span className="marketing-font-display mt-1 text-base font-bold">
                      {stage.name}
                    </span>
                    <span
                      className={cn("mt-1 text-xs", selected ? "text-[#B6C5DC]" : "text-[#475467]")}
                    >
                      {stage.source}
                    </span>
                  </button>
                );
              })}
            </div>

            <div
              role="tabpanel"
              aria-label={current.name}
              className="rounded-[12px] border border-[#E4E7EC] bg-[#F8FAFC] p-6 lg:p-10"
            >
              <PlateSwitchPanel
                switchKey={current.step}
                className="grid gap-8 lg:grid-cols-12 lg:items-center"
              >
                <div className="space-y-5 lg:col-span-7">
                  <span className="inline-block rounded-[4px] bg-[#EFF5FF] px-2.5 py-1 text-xs font-semibold text-[#1746D1]">
                    Stage {current.step} · {current.source}
                  </span>
                  <h3 className="marketing-h3 text-[#081B38]">{current.headline}</h3>
                  <p className="text-sm leading-relaxed text-[#475467]">{current.summary}</p>
                  <ul className="space-y-2.5 border-t border-[#E4E7EC] pt-4">
                    {current.checklist.map((line) => (
                      <li key={line} className="flex items-start gap-2.5 text-sm text-[#101828]">
                        <CheckCircle2
                          className="mt-0.5 size-4 shrink-0 text-[#1746D1]"
                          aria-hidden="true"
                        />
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="lg:col-span-5">
                  <div className="space-y-4 rounded-[10px] border border-[#E4E7EC] bg-[#FFFFFF] p-6 shadow-xs">
                    <div className="flex items-center justify-between border-b border-[#E4E7EC] pb-3">
                      <span className="text-xs font-bold text-[#081B38]">Sample application</span>
                      <span className="rounded-[4px] bg-[#EFF5FF] px-2.5 py-0.5 text-[11px] font-semibold text-[#1746D1]">
                        {current.sampleCard.status}
                      </span>
                    </div>
                    <div className="space-y-2 text-sm">
                      <p className="font-bold text-[#081B38]">{current.sampleCard.applicant}</p>
                      <p className="text-xs text-[#475467]">{current.sampleCard.target}</p>
                    </div>
                  </div>
                </div>
              </PlateSwitchPanel>
            </div>
          </div>
        </section>

        {/* REPORTING & WORKFLOW OUTCOMES */}
        <section className="border-b border-[#E4E7EC] bg-[#EFF5FF]/60">
          <div className="marketing-container py-16 lg:py-20">
            <div className="grid gap-6 md:grid-cols-3">
              {[
                {
                  icon: ClipboardCheck,
                  title: "Stage-Wise Enquiry Reports",
                  detail:
                    "See how many enquiries arrived by grade, pending follow-ups, and approved vs enrolled counts.",
                },
                {
                  icon: FileText,
                  title: "Zero Duplicate Form Re-Entry",
                  detail:
                    "Applicant details carry straight into student profiles, guardian accounts, and opening fee bills.",
                },
                {
                  icon: UserPlus,
                  title: "Seat Capacity Awareness",
                  detail:
                    "Review open seats per section prior to approving new admissions across branches.",
                },
              ].map((card) => {
                const Icon = card.icon;
                return (
                  <div
                    key={card.title}
                    className="space-y-3 rounded-[10px] border border-[#E4E7EC] bg-[#FFFFFF] p-6"
                  >
                    <span className="flex size-9 items-center justify-center rounded-[8px] bg-[#EFF5FF] text-[#1746D1]">
                      <Icon className="size-4.5" aria-hidden="true" />
                    </span>
                    <h3 className="marketing-font-display text-base font-bold text-[#081B38]">
                      {card.title}
                    </h3>
                    <p className="text-sm leading-relaxed text-[#475467]">{card.detail}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        <ProductFaqSection items={faqs} />

        <RelatedDestinationsBand
          prevLink={{ label: "Student Management", href: "/products/student-management" }}
          nextLink={{ label: "Attendance Management", href: "/products/attendance" }}
          items={[
            {
              category: "Product",
              title: "Student Information System",
              summary:
                "Maintain profiles, guardian verification, documents, and year-end promotions.",
              href: "/products/student-management",
            },
            {
              category: "Product",
              title: "School Website Builder",
              summary:
                "Embed public admission enquiry forms straight on your school's custom-domain website.",
              href: "/products/school-website",
            },
            {
              category: "Solution",
              title: "For School Administrators",
              summary:
                "Streamline intake reviews, student records, and fee counters in one workspace.",
              href: "/solutions/administrators",
            },
          ]}
        />
      </div>
      <PageClose
        page="admissions"
        primaryHref="/book-demo?interest=school-erp"
        secondaryHref="/demo/school"
        secondaryLabel="Try the demo school"
      />
    </main>
  );
}
