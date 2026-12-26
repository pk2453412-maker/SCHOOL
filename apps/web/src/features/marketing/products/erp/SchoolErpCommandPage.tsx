"use client";

import { PageCover } from "../../showcase/PageCover";
import { PageClose, ProductFaqSection, ProductCrossNavigation } from "../../showcase/PageBands";
import s from "../../showcase/showcase.module.css";
import { useState } from "react";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { cn } from "@arclivo/ui";
import { getProductEntry, getRelatedProductEntries } from "../../product-content/product-registry";

import { ShowcasePreviewFrame } from "../../shared/ShowcasePreviewFrame";
import { editorialPhotos } from "../../content/editorial-photos";
import { EditorialReveal, PlateSwitchPanel } from "../../motion/MarketingMotion";
import { EditorialImage, editorialImageSizes } from "../../shared/EditorialImage";

interface ErpCommandModule {
  id:
    | "overview"
    | "admissions"
    | "students"
    | "academics"
    | "attendance"
    | "operations"
    | "finance"
    | "reports";
  label: string;
  code: string;
  title: string;
  explanation: string;
  rows: readonly { item: string; scope: string; badge: string }[];
  auditNote: string;
}

const erpModules: readonly ErpCommandModule[] = [
  {
    id: "overview",
    label: "Overview",
    code: "01",
    title: "Today at school",
    explanation:
      "Review the current term, see which results need approval and check who can access each branch.",
    rows: [
      { item: "Main Campus · Academic Session 2026–27", scope: "Current term", badge: "Enabled" },
      { item: "Exam results", scope: "Grade 10 & Grade 12", badge: "Approval Required" },
      { item: "Staff access", scope: "Assigned branches only", badge: "Restricted" },
    ],
    auditNote: "Staff see records for the school and branches assigned to their account.",
  },
  {
    id: "admissions",
    label: "Admissions",
    code: "02",
    title: "Applications and enrolment",
    explanation: "Follow a family from its first enquiry to the interview and final seat offer.",
    rows: [
      {
        item: "Online Application #ADM-2026-41",
        scope: "Grade 6 · Main Wing",
        badge: "Document Review",
      },
      { item: "Seat Conversion Check", scope: "Assigns Student Cohort", badge: "Transactional" },
      { item: "Guardian Link Onboarding", scope: "Explicit Invitation Token", badge: "Verified" },
    ],
    auditNote: "Student accounts never use admission numbers or birthdates as login secrets.",
  },
  {
    id: "students",
    label: "Students",
    code: "03",
    title: "Student records",
    explanation:
      "Review a student’s school history, family contacts and class changes before confirming a transfer or promotion.",
    rows: [
      {
        item: "Grade 8-A Roster Allocation",
        scope: "Roll & Section Assignments",
        badge: "Current Cohort",
      },
      {
        item: "Private Student Document Vault",
        scope: "Private school storage",
        badge: "Protected",
      },
      { item: "Term Promotion Batch Review", scope: "Staff review", badge: "Audited" },
    ],
    auditNote: "Student records stay out of the public website directory.",
  },
  {
    id: "academics",
    label: "Academics",
    code: "04",
    title: "Classes, Teachers & Timetable Clashes",
    explanation:
      "Assign teachers to subjects and check the timetable for double bookings before sharing it.",
    rows: [
      {
        item: "Subject–Teacher Scope Mapping",
        scope: "Mathematics · Grade 9-B",
        badge: "Authorized",
      },
      { item: "Timetable Clash Solver", scope: "Zero Room Overlaps", badge: "Conflict-Free" },
      { item: "Approved Substitute Cover", scope: "Synced with HR Leave", badge: "Published" },
    ],
    auditNote: "Teachers can enter marks and attendance for their assigned classes.",
  },
  {
    id: "attendance",
    label: "Attendance",
    code: "05",
    title: "Homeroom & Subject Period Registers",
    explanation: "Check outstanding registers, approved leave and absences separately.",
    rows: [
      { item: "Morning Homeroom Check", scope: "Completed by Class Advisor", badge: "Recorded" },
      { item: "Retrospective Correction Queue", scope: "Preserves Prior State", badge: "Logged" },
      { item: "Approved Faculty Leave Sync", scope: "Feeds Payroll Period", badge: "Connected" },
    ],
    auditNote: "A missing register does not count as an absence.",
  },
  {
    id: "operations",
    label: "School Operations",
    code: "06",
    title: "Library, Transport, Hostel & Inventory",
    explanation: "Check library loans, bus stops, hostel beds and stock movements.",
    rows: [
      { item: "Library Copy Barcode Loan", scope: "Prevents Duplicate Issue", badge: "Available" },
      {
        item: "Route Vehicle Capacity Enforcement",
        scope: "DB Transaction Checked",
        badge: "Within Cap",
      },
      { item: "Inventory Stock Movement Ledger", scope: "Non-Negative Guard", badge: "Balanced" },
    ],
    auditNote: "Pickup passes require verified guardian authority prior to desk release.",
  },
  {
    id: "finance",
    label: "Finance",
    code: "07",
    title: "Fee Schedules & Accounting Journals",
    explanation:
      "Record payments, check the matching debit and credit entries and issue PDF receipts.",
    rows: [
      {
        item: "Installment Schedule · Term II",
        scope: "Tuition & Lab Components",
        badge: "Billed",
      },
      { item: "Idempotent Gateway Webhook", scope: "Deduplicated Payment Ref", badge: "Verified" },
      { item: "Double-Entry General Journal", scope: "Debits Equal Credits", badge: "Posted" },
    ],
    auditNote: "School tuition collections remain isolated from SaaS subscription ledgers.",
  },
  {
    id: "reports",
    label: "Reports",
    code: "08",
    title: "Reports and exports",
    explanation: "Export attendance, exam results, fees and stock figures for review.",
    rows: [
      { item: "Receivable Trial Reconciliation", scope: "Accounting Summary", badge: "Exportable" },
      { item: "Term Attendance Digest", scope: "Branch Scoped", badge: "Ready" },
      { item: "CSV Formula Sanitization", scope: "Escapes Active Prefix", badge: "Safe Export" },
    ],
    auditNote: "Exports obey user branch and financial visibility permissions.",
  },
];

const lifecycleStages = [
  {
    stage: "01",
    title: "Inquiry",
    note: "Public or front-office enquiry logged with guardian contact info.",
  },
  {
    stage: "02",
    title: "Admission",
    note: "Document verification, review notes, and fee clearance checked.",
  },
  {
    stage: "03",
    title: "Enrollment",
    note: "Student assigned branch, class, section, and verified family access.",
  },
  {
    stage: "04",
    title: "Learning",
    note: "Timetable periods, digital classrooms, library loans, and homework.",
  },
  {
    stage: "05",
    title: "Examination",
    note: "Exam scheduling, moderated marks entry, and approval locks.",
  },
  {
    stage: "06",
    title: "Progress",
    note: "Official report cards, longitudinal transcripts, and class promotion.",
  },
] as const;

export function SchoolErpCommandPage({ embedded = false }: { embedded?: boolean }) {
  const PageLandmark = embedded ? "section" : "main";
  const [selectedModuleId, setSelectedModuleId] = useState<ErpCommandModule["id"]>("overview");
  const [selectedLifecycleIdx, setSelectedLifecycleIdx] = useState(2);

  const entry = getProductEntry("school-erp");
  const related = getRelatedProductEntries(entry.relatedIds);
  const activeMod = erpModules.find((m) => m.id === selectedModuleId) ?? erpModules[0]!;
  const activeStage = lifecycleStages[selectedLifecycleIdx] ?? lifecycleStages[0]!;

  return (
    <PageLandmark id={embedded ? undefined : "main-content"} className={s.page}>
      {!embedded && <PageCover page="erp" />}
      <div id={embedded ? undefined : "explore"} className={s.experience} data-page="erp">
        <section className={s.demo}>
          <div className="marketing-container">
            <div className={s.intro}>
              <p className={s.eyebrow}>School ERP</p>
              <h2 className={s.title}>Explore a school’s daily work.</h2>
              <p>Choose a department to see its records and the tasks waiting for staff.</p>
            </div>
            <div className={s.previewFrame} data-dark={true}>
              <EditorialReveal
                delay={0.08}
                className="overflow-hidden rounded-2xl border border-[#1C3764] bg-[#0E274E] shadow-xl"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1C3764] bg-[#081B38] px-5 py-3">
                  <div className="flex items-center gap-2.5">
                    <span className="flex items-center gap-1" aria-hidden="true">
                      <span className="size-2 rounded-full bg-[#1C3764]" />
                      <span className="size-2 rounded-full bg-[#1C3764]" />
                      <span className="size-2 rounded-full bg-[#1746D1]" />
                    </span>
                    <span className="font-mono text-xs text-[#FFCB70]">Arclivo School ERP</span>
                  </div>
                  <span className="font-mono text-[11px] text-[#B6C5DC]">Sample school</span>
                </div>

                <div className="grid lg:grid-cols-12">
                  {/* Narrow Left Vertical Module Rail */}
                  <div
                    role="tablist"
                    aria-label="ERP Command Center modules"
                    className="divide-y divide-[#1C3764] border-b border-[#1C3764] bg-[#081B38] lg:col-span-3 lg:border-r lg:border-b-0"
                  >
                    {erpModules.map((mod) => {
                      const selected = mod.id === selectedModuleId;
                      return (
                        <button
                          key={mod.id}
                          type="button"
                          role="tab"
                          aria-selected={selected}
                          onClick={() => setSelectedModuleId(mod.id)}
                          className={cn(
                            "marketing-dark-focus flex w-full cursor-pointer items-center justify-between px-4 py-3.5 text-left transition-colors",
                            selected
                              ? "bg-[#1746D1] text-white"
                              : "bg-transparent text-[#B6C5DC] hover:bg-[#0E274E] hover:text-white",
                          )}
                        >
                          <span className="text-sm font-semibold">{mod.label}</span>
                          <span className="font-mono text-[10px] opacity-80">{mod.code}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Main Right Command Display */}
                  <div
                    role="tabpanel"
                    aria-label={`${activeMod.label} demonstration panel`}
                    className="p-6 lg:col-span-9 lg:p-8"
                  >
                    <PlateSwitchPanel switchKey={activeMod.id} className="space-y-6">
                      <div className="space-y-2 border-b border-[#1C3764] pb-5">
                        <h2 className="marketing-h3 text-white">{activeMod.title}</h2>
                        <p className="max-w-2xl text-sm leading-relaxed text-[#B6C5DC]">
                          {activeMod.explanation}
                        </p>
                      </div>

                      <div className="divide-y divide-[#1C3764] overflow-hidden rounded-lg border border-[#1C3764] bg-[#081B38]">
                        {activeMod.rows.map((row) => (
                          <div
                            key={row.item}
                            className="flex flex-col gap-2 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                          >
                            <div>
                              <p className="text-sm font-semibold text-white">{row.item}</p>
                              <p className="text-xs text-[#B6C5DC]">{row.scope}</p>
                            </div>
                            <span className="w-fit rounded-[2px] border border-[#1C3764] bg-[#0E274E] px-2.5 py-1 font-mono text-[11px] text-[#FFCB70]">
                              {row.badge}
                            </span>
                          </div>
                        ))}
                      </div>

                      <div className="flex items-start gap-3 rounded-lg border-l-2 border-[#BCE6CB] bg-[#081B38] px-4 py-3 text-xs text-[#B6C5DC]">
                        <ShieldCheck
                          className="mt-0.5 size-4 shrink-0 text-[#BCE6CB]"
                          aria-hidden="true"
                        />
                        <span>{activeMod.auditNote}</span>
                      </div>
                    </PlateSwitchPanel>
                  </div>
                </div>
              </EditorialReveal>
            </div>
          </div>
        </section>

        {/* Interactive Student Lifecycle Architecture Diagram Band */}
        <section id="academics" className="border-b border-[#E4E7EC] bg-[#F8FAFC]">
          <div className="marketing-container space-y-10 py-18 lg:py-24">
            <EditorialReveal className="grid gap-6 lg:grid-cols-12 lg:items-end">
              <div className="space-y-2 lg:col-span-7">
                <span className="marketing-eyebrow">Student records</span>
                <h2 className="marketing-section-h2 text-[#081B38]">
                  From application to report card.
                </h2>
              </div>
              <p className="text-sm leading-relaxed text-[#475467] lg:col-span-5">
                Select a stage to see how the school uses the same student record as a child moves
                up a class.
              </p>
            </EditorialReveal>

            <div
              role="group"
              aria-label="Student lifecycle stages"
              className="grid gap-2 sm:grid-cols-3 lg:grid-cols-6"
            >
              {lifecycleStages.map((st, idx) => {
                const active = idx === selectedLifecycleIdx;
                return (
                  <button
                    key={st.stage}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSelectedLifecycleIdx(idx)}
                    className={cn(
                      "flex cursor-pointer flex-col items-start rounded-lg border p-4 text-left transition-colors",
                      active
                        ? "border-[#1746D1] bg-[#1746D1] text-white shadow-xs"
                        : "border-[#E4E7EC] bg-[#FFFFFF] text-[#081B38] hover:border-[#081B38]",
                    )}
                  >
                    <span
                      className={cn(
                        "font-mono text-[11px] font-semibold",
                        active ? "text-[#FFCB70]" : "text-[#1746D1]",
                      )}
                    >
                      {st.stage}
                    </span>
                    <span className="marketing-font-display mt-1 text-base font-semibold">
                      {st.title}
                    </span>
                  </button>
                );
              })}
            </div>

            <ShowcasePreviewFrame
              routeTag={`STAGE ${activeStage.stage} / ${activeStage.title.toUpperCase()}`}
              title={activeStage.title}
              disclosure="Architectural Lifecycle Specification"
            >
              <PlateSwitchPanel switchKey={activeStage.stage}>
                <div className="flex flex-col gap-3 p-6 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-base text-[#081B38]">{activeStage.note}</p>
                  <span className="shrink-0 font-mono text-xs text-[#1746D1]">
                    Inquiry → Admission → Enrollment → Learning → Exam → Progress
                  </span>
                </div>
              </PlateSwitchPanel>
            </ShowcasePreviewFrame>
          </div>
        </section>

        {/* Governance & Administrative Visibility Strip */}
        <section className="border-b border-[#E4E7EC] bg-[#FFFFFF]">
          <EditorialReveal className="marketing-container grid gap-10 py-16 lg:grid-cols-12 lg:items-center lg:py-22">
            <div className="space-y-3 lg:col-span-5">
              <span className="marketing-eyebrow">Access by role</span>
              <h2 className="marketing-h3 text-[#081B38]">Who can see each record?</h2>
              <p className="text-sm leading-relaxed text-[#475467]">
                A teacher sees their classes. A parent sees the children linked to their account.
                Branch staff see the school records they need for their job.
              </p>
              {!embedded && (
                <EditorialImage
                  photo={editorialPhotos["school-teacher-team"]}
                  sizes={editorialImageSizes.half}
                  className="mt-6 aspect-[3/2]"
                />
              )}
            </div>
            <div className="grid gap-5 sm:grid-cols-2 lg:col-span-7">
              {[
                {
                  heading: "Multi-Branch Visibility",
                  copy: "School owners toggle branches safely while local coordinators remain confined to their own assigned branch records.",
                },
                {
                  heading: "Audited History Logs",
                  copy: "Marks updates, permission adjustments, website releases, and financial reversals write append-only audit logs.",
                },
                {
                  heading: "Private documents",
                  copy: "Student identity proof, leave certificates, and salary documents live in authenticated private storage rather than public directories.",
                },
                {
                  heading: "Class lists",
                  copy: "Timetables, LMS classrooms, attendance registers, and examinations read from one coherent academic enrollment chart.",
                },
              ].map((item) => (
                <div
                  key={item.heading}
                  className="marketing-surface-card space-y-2 rounded-2xl border border-[#E4E7EC] bg-[#F8FAFC] p-5"
                >
                  <h3 className="marketing-font-display text-base font-semibold text-[#081B38]">
                    {item.heading}
                  </h3>
                  <p className="text-xs leading-relaxed text-[#475467]">{item.copy}</p>
                </div>
              ))}
            </div>
          </EditorialReveal>
        </section>

        {/* Complete Connected Campus Module Explorer */}
        {!embedded && (
          <section className="border-b border-[#E4E7EC] bg-[#FFFFFF]">
            <div className="marketing-container space-y-8 py-16 lg:py-20">
              <div className="max-w-2xl space-y-2">
                <span className="text-xs font-semibold tracking-wider text-[#1746D1] uppercase">
                  School departments
                </span>
                <h2 className="text-3xl font-bold tracking-tight text-[#081B38]">
                  Explore the school by department.
                </h2>
                <p className="text-sm leading-relaxed text-[#475467]">
                  Choose an area to see the tools your team would use.
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  { label: "Student Information System", href: "/products/student-management" },
                  { label: "Admission Management", href: "/products/admissions" },
                  { label: "Attendance Management", href: "/products/attendance" },
                  { label: "Timetable Management", href: "/products/timetable" },
                  { label: "Homework & Assignments", href: "/products/homework" },
                  { label: "Examinations & Report Cards", href: "/products/examinations" },
                  { label: "Fees & Finance Management", href: "/products/fees-finance" },
                  { label: "HR & Payroll", href: "/products/hr-payroll" },
                  { label: "Library Management", href: "/products/library" },
                  { label: "Transport Management", href: "/products/transport" },
                  { label: "Hostel Management", href: "/products/hostel" },
                  { label: "Inventory Management", href: "/products/inventory" },
                  { label: "School Communication", href: "/products/communication" },
                  { label: "ID Cards & Certificates", href: "/products/documents" },
                  { label: "School Website Builder", href: "/products/school-website" },
                  { label: "Mobile Application", href: "/products/mobile-app" },
                ].map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="flex items-center justify-between rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] px-4 py-3 text-sm font-semibold text-[#081B38] transition-colors hover:border-[#1746D1] hover:bg-[#EFF5FF] hover:text-[#1746D1]"
                  >
                    <span>{item.label}</span>
                    <span aria-hidden="true">→</span>
                  </Link>
                ))}
              </div>
            </div>
          </section>
        )}

        {!embedded && (
          <ProductFaqSection
            heading="Questions schools ask about deploying Arclivo School ERP"
            items={[
              {
                question: "Do all departments share the same student and parent records?",
                answer:
                  "Yes. Once an admission applicant is enrolled into a class and section, the exact same verified record connects to attendance registers, fee ledgers, transport stops, library membership, and report cards.",
              },
              {
                question: "Can closed academic years be modified accidentally?",
                answer:
                  "No. Past academic terms lock explicitly on close so historical attendance percentages, settled fee receipts, and approved transcripts remain audit-safe.",
              },
              {
                question: "Do all staff see fees and student health notes?",
                answer:
                  "No. Role-based permissions isolate salary sheets, financial cashbooks, counsellor notes, and admission registers strictly to authorized portal seats.",
              },
              {
                question:
                  "Can multi-branch school trusts keep separate websites and fee structures?",
                answer:
                  "Yes. Each branch maintains independent fee heads, sections, calendars, and public school branding while leadership views consolidated multi-campus summaries.",
              },
            ]}
          />
        )}

        <ProductCrossNavigation related={related} />
      </div>
      <PageClose page="erp" primaryHref={entry.ctaHref} />
    </PageLandmark>
  );
}
