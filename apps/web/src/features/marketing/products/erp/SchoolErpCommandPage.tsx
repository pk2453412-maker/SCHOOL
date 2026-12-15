"use client";

import { useState } from "react";
import { ShieldCheck } from "lucide-react";
import { cn } from "@arclivo/ui";
import { getProductEntry, getRelatedProductEntries } from "../../product-content/product-registry";
import { AvailabilityPill } from "../../shared/AvailabilityPill";
import { ContextualConversionBand } from "../../shared/ContextualConversionBand";
import { MarketingBreadcrumb } from "../../shared/MarketingBreadcrumb";
import { ProductCrossNavigation } from "../../shared/ProductCrossNavigation";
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
    code: "CMD-01",
    title: "Institutional Operational Summary",
    explanation:
      "Principals monitor active branches, session calendar locks, approval pending queues, and staff coverage in one authoritative overview.",
    rows: [
      { item: "Main Campus · Academic Session 2026–27", scope: "Active Term Lock", badge: "Enabled" },
      { item: "Result Moderation Sign-offs", scope: "Grade 10 & Grade 12", badge: "Approval Required" },
      { item: "Branch Permission Boundary", scope: "Server-Verified RBAC", badge: "Strict Scope" },
    ],
    auditNote: "All metrics and actions execute inside the authenticated school & branch boundary.",
  },
  {
    id: "admissions",
    label: "Admissions",
    code: "CMD-02",
    title: "Enquiry-to-Enrollment Pipeline",
    explanation:
      "Track prospective families cleanly from public inquiry forms through verified interview notes and seat confirmation.",
    rows: [
      { item: "Online Application #ADM-2026-41", scope: "Grade 6 · Main Wing", badge: "Document Review" },
      { item: "Seat Conversion Check", scope: "Assigns Student Cohort", badge: "Transactional" },
      { item: "Guardian Link Onboarding", scope: "Explicit Invitation Token", badge: "Verified" },
    ],
    auditNote: "Student accounts never use admission numbers or birthdates as login secrets.",
  },
  {
    id: "students",
    label: "Students",
    code: "CMD-03",
    title: "Student Registry & Cohorts",
    explanation:
      "Manage comprehensive longitudinal student files, guardian links, promotional progression previews, and controlled transfers.",
    rows: [
      { item: "Grade 8-A Roster Allocation", scope: "Roll & Section Assignments", badge: "Current Cohort" },
      { item: "Private Student Document Vault", scope: "Tenant-Isolated Storage", badge: "Protected" },
      { item: "Term Promotion Batch Review", scope: "Human Confirmation Gate", badge: "Audited" },
    ],
    auditNote: "Public directories of minors are structurally prohibited across all templates.",
  },
  {
    id: "academics",
    label: "Academics",
    code: "CMD-04",
    title: "Classes, Teachers & Timetable Clashes",
    explanation:
      "Map curriculum subjects to qualified teachers and verify room and instructor clashes automatically prior to publication.",
    rows: [
      { item: "Subject–Teacher Scope Mapping", scope: "Mathematics · Grade 9-B", badge: "Authorized" },
      { item: "Timetable Clash Solver", scope: "Zero Room Overlaps", badge: "Conflict-Free" },
      { item: "Approved Substitute Cover", scope: "Synced with HR Leave", badge: "Published" },
    ],
    auditNote: "Faculty can only enter attendance or marks for active assigned cohorts.",
  },
  {
    id: "attendance",
    label: "Attendance",
    code: "CMD-05",
    title: "Homeroom & Subject Period Registers",
    explanation:
      "Distinguish explicitly between unmarked classes, approved leaves, holidays, and confirmed absences.",
    rows: [
      { item: "Morning Homeroom Check", scope: "Completed by Class Advisor", badge: "Recorded" },
      { item: "Retrospective Correction Queue", scope: "Preserves Prior State", badge: "Logged" },
      { item: "Approved Faculty Leave Sync", scope: "Feeds Payroll Period", badge: "Connected" },
    ],
    auditNote: "Unmarked registers never increment absence statistics silently.",
  },
  {
    id: "operations",
    label: "School Operations",
    code: "CMD-06",
    title: "Library, Transport, Hostel & Inventory",
    explanation:
      "Coordinate physical book loans, transport stops, bed capacities, and append-only store ledgers transactionally.",
    rows: [
      { item: "Library Copy Barcode Loan", scope: "Prevents Duplicate Issue", badge: "Available" },
      { item: "Route Vehicle Capacity Enforcement", scope: "DB Transaction Checked", badge: "Within Cap" },
      { item: "Inventory Stock Movement Ledger", scope: "Non-Negative Guard", badge: "Balanced" },
    ],
    auditNote: "Pickup passes require verified guardian authority prior to desk release.",
  },
  {
    id: "finance",
    label: "Finance",
    code: "CMD-07",
    title: "Fee Schedules & Accounting Journals",
    explanation:
      "Execute exact integer minor-unit billing that automatically creates balanced credits, debits, and verified PDF receipts.",
    rows: [
      { item: "Installment Schedule · Term II", scope: "Tuition & Lab Components", badge: "Billed" },
      { item: "Idempotent Gateway Webhook", scope: "Deduplicated Payment Ref", badge: "Verified" },
      { item: "Double-Entry General Journal", scope: "Debits Equal Credits", badge: "Posted" },
    ],
    auditNote: "School tuition collections remain isolated from SaaS subscription ledgers.",
  },
  {
    id: "reports",
    label: "Reports",
    code: "CMD-08",
    title: "Institutional Reporting Desk",
    explanation:
      "Run role-scoped attendance, academic, fee, and inventory exports protected against spreadsheet formula injection.",
    rows: [
      { item: "Receivable Trial Reconciliation", scope: "Accounting Summary", badge: "Exportable" },
      { item: "Term Attendance Digest", scope: "Branch Scoped", badge: "Ready" },
      { item: "CSV Formula Sanitization", scope: "Escapes Active Prefix", badge: "Safe Export" },
    ],
    auditNote: "Exports obey user branch and financial visibility permissions.",
  },
];

const lifecycleStages = [
  { stage: "01", title: "Inquiry", note: "Public or front-office enquiry logged with guardian contact info." },
  { stage: "02", title: "Admission", note: "Document verification, review notes, and fee clearance checked." },
  { stage: "03", title: "Enrollment", note: "Student assigned branch, class, section, and verified family access." },
  { stage: "04", title: "Learning", note: "Timetable periods, digital classrooms, library loans, and homework." },
  { stage: "05", title: "Examination", note: "Exam scheduling, moderated marks entry, and approval locks." },
  { stage: "06", title: "Progress", note: "Official report cards, longitudinal transcripts, and class promotion." },
] as const;

export function SchoolErpCommandPage({ embedded = false }: { embedded?: boolean }) {
  const PageLandmark = embedded ? "section" : "main";
  const HeroHeading = embedded ? "h2" : "h1";
  const [selectedModuleId, setSelectedModuleId] = useState<ErpCommandModule["id"]>("overview");
  const [selectedLifecycleIdx, setSelectedLifecycleIdx] = useState(2);

  const entry = getProductEntry("school-erp");
  const related = getRelatedProductEntries(entry.relatedIds);
  const activeMod =
    erpModules.find((m) => m.id === selectedModuleId) ?? erpModules[0]!;
  const activeStage = lifecycleStages[selectedLifecycleIdx] ?? lifecycleStages[0]!;

  return (
    <PageLandmark id={embedded ? undefined : "main-content"} className="min-h-screen bg-[#FFFFFF]">
      {/* THE COMMAND CENTER HERO: Dark header bar leading straight into full-width command workbench */}
      <section className="border-b border-[#161B22] bg-[#161B22] text-white">
        <div className="marketing-container pt-10 pb-14 lg:pt-14 lg:pb-20">
          <MarketingBreadcrumb
            dark
            items={[
              { label: "Home", href: "/" },
              { label: "Platform", href: "/product" },
              { label: "School ERP" },
            ]}
          />

          <EditorialReveal className="max-w-4xl space-y-5 mb-12">
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-mono text-xs font-semibold tracking-[0.14em] text-[#FFCB70] uppercase">
                Command Center · Module Suite 01
              </span>
              <AvailabilityPill status={entry.availability} dark />
            </div>

            <HeroHeading className="marketing-hero-h1 marketing-hero-h1-compact text-white">
              Bring your entire school{" "}
              <span className="marketing-serif-emphasis text-[#FFCB70]">
                into focus.
              </span>
            </HeroHeading>

            <p className="max-w-2xl text-base leading-relaxed text-[#AEB6C1] sm:text-lg">
              One centralized institutional command console linking branches, admissions, timetables, registers, operations, and financial accountability inside real server-enforced boundaries.
            </p>
          </EditorialReveal>

          {/* Full-Width Interactive 8-Module Command Console */}
          <EditorialReveal delay={0.08} className="overflow-hidden rounded-[4px] border border-[#2C3442] bg-[#1E2530] shadow-xl">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2C3442] bg-[#12161D] px-5 py-3">
              <div className="flex items-center gap-2.5">
                <span className="flex items-center gap-1" aria-hidden="true">
                  <span className="size-2 rounded-full bg-[#2C3442]" />
                  <span className="size-2 rounded-full bg-[#2C3442]" />
                  <span className="size-2 rounded-full bg-[#3156D8]" />
                </span>
                <span className="font-mono text-xs text-[#FFCB70]">
                  ARCLIVO CORE ERP CONSOLE · INTERACTIVE WORKBENCH
                </span>
              </div>
              <span className="font-mono text-[11px] text-[#AEB6C1]">
                Illustrative Fictional School Context
              </span>
            </div>

            <div className="grid lg:grid-cols-12">
              {/* Narrow Left Vertical Module Rail */}
              <div
                role="tablist"
                aria-label="ERP Command Center modules"
                className="border-b border-[#2C3442] bg-[#12161D] lg:col-span-3 lg:border-r lg:border-b-0 divide-y divide-[#2C3442]"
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
                        "marketing-dark-focus flex w-full items-center justify-between px-4 py-3.5 text-left transition-colors cursor-pointer",
                        selected
                          ? "bg-[#3156D8] text-white"
                          : "bg-transparent text-[#AEB6C1] hover:bg-[#1E2530] hover:text-white",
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
                  <div className="space-y-2 border-b border-[#2C3442] pb-5">
                    <span className="font-mono text-xs text-[#BCE6CB]">{activeMod.code}</span>
                    <h2 className="marketing-h3 text-white">{activeMod.title}</h2>
                    <p className="max-w-2xl text-sm leading-relaxed text-[#AEB6C1]">
                      {activeMod.explanation}
                    </p>
                  </div>

                  <div className="overflow-hidden rounded-[3px] border border-[#2C3442] bg-[#12161D] divide-y divide-[#2C3442]">
                    {activeMod.rows.map((row) => (
                      <div
                        key={row.item}
                        className="flex flex-col gap-2 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div>
                          <p className="text-sm font-semibold text-white">{row.item}</p>
                          <p className="text-xs text-[#AEB6C1]">{row.scope}</p>
                        </div>
                        <span className="w-fit rounded-[2px] border border-[#2C3442] bg-[#1E2530] px-2.5 py-1 font-mono text-[11px] text-[#FFCB70]">
                          {row.badge}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="flex items-start gap-3 rounded-[3px] border-l-2 border-[#BCE6CB] bg-[#161B22] px-4 py-3 text-xs text-[#AEB6C1]">
                    <ShieldCheck className="mt-0.5 size-4 shrink-0 text-[#BCE6CB]" aria-hidden="true" />
                    <span>{activeMod.auditNote}</span>
                  </div>
                </PlateSwitchPanel>
              </div>
            </div>
          </EditorialReveal>
        </div>
      </section>

      {/* Interactive Student Lifecycle Architecture Diagram Band */}
      <section id="academics" className="border-b border-[#DCDCD5] bg-[#F5F3EE]">
        <div className="marketing-container py-18 lg:py-24 space-y-10">
          <EditorialReveal className="grid gap-6 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-7 space-y-2">
              <span className="marketing-eyebrow">
                Student Lifecycle Model
              </span>
              <h2 className="marketing-section-h2 text-[#161B22]">
                One student continuum across six institutional gates.
              </h2>
            </div>
            <p className="lg:col-span-5 text-sm leading-relaxed text-[#565D69]">
              Every record carries forward without breaking attendance history, examination transcripts, or ledger reconciliation.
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
                    "flex flex-col items-start rounded-[3px] border p-4 text-left transition-colors cursor-pointer",
                    active
                      ? "border-[#3156D8] bg-[#3156D8] text-white shadow-xs"
                      : "border-[#DCDCD5] bg-[#FFFFFF] text-[#161B22] hover:border-[#161B22]",
                  )}
                >
                  <span
                    className={cn(
                      "font-mono text-[11px] font-semibold",
                      active ? "text-[#FFCB70]" : "text-[#3156D8]",
                    )}
                  >
                    {st.stage}
                  </span>
                  <span className="mt-1 marketing-font-display text-base font-semibold">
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
              <div className="p-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-base text-[#161B22]">{activeStage.note}</p>
                <span className="font-mono text-xs text-[#3156D8] shrink-0">
                  Inquiry → Admission → Enrollment → Learning → Exam → Progress
                </span>
              </div>
            </PlateSwitchPanel>
          </ShowcasePreviewFrame>
        </div>
      </section>

      {/* Governance & Administrative Visibility Strip */}
      <section className="border-b border-[#DCDCD5] bg-[#FFFFFF]">
        <EditorialReveal className="marketing-container py-16 lg:py-22 grid gap-10 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-5 space-y-3">
            <span className="marketing-eyebrow">
              Role-Based Authorization
            </span>
            <h2 className="marketing-h3 text-[#161B22]">
              Designed for principals, bursars, teachers, and admissions desks alike.
            </h2>
            <p className="text-sm leading-relaxed text-[#565D69]">
              Access is isolated by tenant, branch, role, class assignment, and verified parent–child guardianship—never merely hidden tabs.
            </p>
            {!embedded && (
              <EditorialImage
                photo={editorialPhotos["school-administration-office"]}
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
                heading: "Private Document Discipline",
                copy: "Student identity proof, leave certificates, and salary documents live in authenticated private storage rather than public directories.",
              },
              {
                heading: "Unified Academic Continuity",
                copy: "Timetables, LMS classrooms, attendance registers, and examinations read from one coherent academic enrollment chart.",
              },
            ].map((item) => (
              <div
                key={item.heading}
                className="marketing-surface-card rounded-[4px] border border-[#DCDCD5] bg-[#F5F3EE] p-5 space-y-2"
              >
                <h3 className="marketing-font-display text-base font-semibold text-[#161B22]">
                  {item.heading}
                </h3>
                <p className="text-xs leading-relaxed text-[#565D69]">{item.copy}</p>
              </div>
            ))}
          </div>
        </EditorialReveal>
      </section>

      <ProductCrossNavigation related={related} />

      <ContextualConversionBand
        eyebrow="School ERP Walkthrough"
        title="Explore how your school configures branches, terms, and permissions."
        description={entry.longDescription}
        primaryLabel={entry.ctaLabel}
        primaryHref={entry.ctaHref}
      />
    </PageLandmark>
  );
}
