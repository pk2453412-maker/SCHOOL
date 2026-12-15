"use client";

import { useState } from "react";
import { ShieldCheck } from "lucide-react";
import { cn } from "@arclivo/ui";
import { getProductEntry, getRelatedProductEntries } from "../../product-content/product-registry";
import { AvailabilityPill } from "../../shared/AvailabilityPill";
import { ContextualConversionBand } from "../../shared/ContextualConversionBand";
import { MarketingBreadcrumb } from "../../shared/MarketingBreadcrumb";
import { ProductCrossNavigation } from "../../shared/ProductCrossNavigation";
import { editorialPhotos } from "../../content/editorial-photos";
import { EditorialReveal, PlateSwitchPanel } from "../../motion/MarketingMotion";
import { EditorialImage, editorialImageSizes } from "../../shared/EditorialImage";

const lifecycleStages = [
  { step: "01", title: "Onboarding", summary: "Capture verified identity profiles, qualifications, and employment contract terms cleanly." },
  { step: "02", title: "Department Mapping", summary: "Assign reporting hierarchy, academic designations, and teaching workloads." },
  { step: "03", title: "Staff Attendance", summary: "Record campus check-ins cleanly aligned with institutional shift schedules." },
  { step: "04", title: "Leave Governance", summary: "Evaluate annual, medical, and approved unpaid leave requests before term adjustments." },
  { step: "05", title: "Payroll Preparation", summary: "Reconcile approved unpaid leaves into transparent draft payroll calculations prior to sign-off." },
  { step: "06", title: "Private Payslips", summary: "Publish confidential salary slips accessible strictly inside each staff member's own portal." },
] as const;

type PeopleRoleKey = "HR Administrator" | "Teacher" | "Employee";

const roleViews: Record<
  PeopleRoleKey,
  { focus: string; points: readonly string[]; boundary: string }
> = {
  "HR Administrator": {
    focus: "Lifecycle directory, department assignments & controlled payroll approval",
    points: [
      "Manage department structures, onboarding checklists, and contract dates",
      "Verify approved unpaid leave reconciliations prior to finalizing payroll batches",
      "Keep private employee identification proof inside authenticated tenant storage",
    ],
    boundary: "Restricted exclusively to staff holding explicit HRMS & payroll management permissions.",
  },
  Teacher: {
    focus: "Own leave balances, approved substitutions & private self-service documents",
    points: [
      "Apply for academic leave cleanly without breaking substitution coverage",
      "Inspect shift attendance records and holiday calendars together",
      "Download personal employment letters and approved monthly payslips securely",
    ],
    boundary: "Faculty cannot browse fellow teachers' compensation sheets or peer personnel files.",
  },
  Employee: {
    focus: "Operational self-service across requests, tasks & personal attendance",
    points: [
      "Review assigned school asset allocations and operational task lists",
      "Submit attendance correction requests with transparent audit trails",
      "Maintain current personal profile and verified emergency details",
    ],
    boundary: "Employee access scopes strictly to personal self-service records only.",
  },
};

export function HrPayrollPage() {
  const [activeLifecycleIdx, setActiveLifecycleIdx] = useState(0);
  const [activeRole, setActiveRole] = useState<PeopleRoleKey>("HR Administrator");

  const entry = getProductEntry("hr-payroll");
  const related = getRelatedProductEntries(entry.relatedIds);
  const currentStage = lifecycleStages[activeLifecycleIdx] ?? lifecycleStages[0]!;
  const currentRoleView = roleViews[activeRole];

  return (
    <main id="main-content" className="min-h-screen bg-[#FFFFFF]">
      {/* HUMAN-CENTERED TERRACOTTA EDITORIAL HERO */}
      <section className="border-b border-[#DCDCD5] bg-[#F5F3EE]">
        <div className="marketing-container pt-10 pb-16 lg:pt-14 lg:pb-20">
          <MarketingBreadcrumb
            items={[
              { label: "Home", href: "/" },
              { label: "Manage", href: "/product" },
              { label: "HR & Payroll" },
            ]}
          />

          <div className="grid gap-12 lg:grid-cols-12 lg:items-center">
            <EditorialReveal className="space-y-6 lg:col-span-6">
              <div className="flex flex-wrap items-center gap-3">
                <span className="font-mono text-xs font-semibold tracking-[0.14em] text-[#9A3412] uppercase">
                  People Behind Every School
                </span>
                <AvailabilityPill status={entry.availability} />
              </div>

              <h1 className="marketing-hero-h1 marketing-hero-h1-compact text-[#161B22]">
                Support the people who make education{" "}
                <span className="marketing-serif-emphasis text-[#9A3412]">
                  possible.
                </span>
              </h1>

              <p className="max-w-xl marketing-lead">
                Schools run on dedicated educators, counselors, librarians, bus coordinators, and office teams. Arclivo brings staffing structures, attendance, approved leaves, and private payroll runs under one respectful workspace.
              </p>
            </EditorialReveal>

            {/* Organizational Hierarchy & Department Blueprint */}
            <EditorialReveal delay={0.08} className="rounded-[4px] border border-[#161B22] bg-[#FFFFFF] p-6 lg:col-span-6 space-y-5 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCDCD5] pb-3 font-mono text-[11px] text-[#565D69]">
                <span>PEOPLE WORKSPACE · INSTITUTIONAL CHART SPEC</span>
                <span className="text-[#9A3412] font-semibold">Privacy Protected</span>
              </div>

              <div className="rounded-[3px] border border-[#161B22] bg-[#161B22] p-4 text-white text-center">
                <span className="font-mono text-[10px] text-[#FFCB70] uppercase">Principal &amp; Campus Leadership</span>
                <p className="mt-1 marketing-font-display text-base font-semibold">School Organization Directory</p>
              </div>

              <div className="grid gap-3 sm:grid-cols-3 text-xs">
                {[
                  { dept: "Academic Faculty", scope: "Departments & Timetables" },
                  { dept: "Operations Desk", scope: "Transport, Library & Stores" },
                  { dept: "Finance & HR", scope: "Leave Sync & Payroll Approval" },
                ].map((unit) => (
                  <div key={unit.dept} className="rounded-[3px] border border-[#9A3412]/35 bg-[#F9F8F4] p-4 space-y-1">
                    <p className="font-semibold text-[#161B22]">{unit.dept}</p>
                    <p className="text-[#565D69]">{unit.scope}</p>
                  </div>
                ))}
              </div>
            </EditorialReveal>
          </div>
        </div>
      </section>

      {/* Interactive 6-Stage Employee Lifecycle */}
      <section className="border-b border-[#DCDCD5] bg-[#FFFFFF]">
        <EditorialReveal className="marketing-container py-16 lg:py-22 space-y-8">
          <div className="space-y-2">
            <span className="font-mono text-xs font-semibold text-[#9A3412] uppercase">
              Employee Lifecycle Continuum
            </span>
            <h2 className="marketing-h3 text-[#161B22]">
              From faculty onboarding to private monthly payslip delivery.
            </h2>
          </div>

          <div
            role="tablist"
            aria-label="Employee lifecycle stages"
            className="grid gap-2 sm:grid-cols-3 lg:grid-cols-6"
          >
            {lifecycleStages.map((stage, idx) => (
              <button
                key={stage.step}
                type="button"
                role="tab"
                aria-selected={idx === activeLifecycleIdx}
                onClick={() => setActiveLifecycleIdx(idx)}
                className={cn(
                  "rounded-[3px] border p-3.5 text-left transition-colors cursor-pointer",
                  idx === activeLifecycleIdx
                    ? "border-[#9A3412] bg-[#9A3412] text-white shadow-xs"
                    : "border-[#DCDCD5] bg-[#F5F3EE] text-[#161B22] hover:border-[#9A3412]",
                )}
              >
                <span className="block font-mono text-[10px] opacity-80">{stage.step}</span>
                <span className="mt-1 block text-xs font-semibold">{stage.title}</span>
              </button>
            ))}
          </div>

          <div className="rounded-[4px] border border-[#161B22] bg-[#F5F3EE] p-6">
            <PlateSwitchPanel switchKey={currentStage.step}>
              <span className="font-mono text-xs font-semibold text-[#9A3412]">
                STAGE {currentStage.step} · {currentStage.title.toUpperCase()}
              </span>
              <p className="mt-2 text-base text-[#161B22]">{currentStage.summary}</p>
            </PlateSwitchPanel>
          </div>
        </EditorialReveal>
      </section>

      {/* 3-Role Perspective Switcher */}
      <section className="border-b border-[#DCDCD5] bg-[#F5F3EE]">
        <EditorialReveal className="marketing-container py-16 lg:py-22 grid gap-10 lg:grid-cols-12 lg:items-start">
          <div className="space-y-5 lg:col-span-5">
            <span className="font-mono text-xs font-semibold text-[#9A3412] uppercase">
              Role-Based Confidentiality
            </span>
            <h2 className="marketing-h3 text-[#161B22]">
              One directory, calibrated per seat.
            </h2>
            <div className="flex flex-col gap-2" role="group" aria-label="Switch HR role view">
              {(["HR Administrator", "Teacher", "Employee"] as const).map((role) => (
                <button
                  key={role}
                  type="button"
                  aria-pressed={role === activeRole}
                  onClick={() => setActiveRole(role)}
                  className={cn(
                    "rounded-[3px] border px-4 py-3 text-left text-sm font-semibold cursor-pointer transition-colors",
                    role === activeRole
                      ? "border-[#161B22] bg-[#161B22] text-white"
                      : "border-[#DCDCD5] bg-[#FFFFFF] text-[#161B22] hover:border-[#9A3412]",
                  )}
                >
                  {role}
                </button>
              ))}
            </div>

            <EditorialImage
              photo={editorialPhotos["school-teacher-team"]}
              sizes={editorialImageSizes.half}
              className="aspect-[16/10] w-full"
              imageClassName="object-[center_42%]"
            />
          </div>

          <div className="rounded-[4px] border border-[#161B22] bg-[#FFFFFF] p-7 lg:col-span-7 shadow-2xs">
            <PlateSwitchPanel switchKey={activeRole} className="space-y-6">
              <div className="border-b border-[#DCDCD5] pb-4">
                <p className="font-mono text-xs text-[#9A3412] uppercase">{activeRole} Seat</p>
                <h3 className="mt-1 marketing-font-display text-xl font-semibold text-[#161B22]">
                  {currentRoleView.focus}
                </h3>
              </div>

              <ul className="space-y-3">
                {currentRoleView.points.map((pt) => (
                  <li key={pt} className="flex items-start gap-2.5 text-sm text-[#161B22]">
                    <span className="mt-1.5 size-1.5 shrink-0 bg-[#9A3412]" aria-hidden="true" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>

              <div className="flex items-start gap-3 rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE] p-4 text-xs text-[#565D69]">
                <ShieldCheck className="mt-0.5 size-4 shrink-0 text-[#9A3412]" aria-hidden="true" />
                <span>
                  <strong className="text-[#161B22]">Privacy &amp; Compliance Boundary: </strong>
                  {currentRoleView.boundary} Note: Schools remain responsible for reviewing local regional tax and statutory filings prior to live payroll disbursement.
                </span>
              </div>
            </PlateSwitchPanel>
          </div>
        </EditorialReveal>
      </section>

      <ProductCrossNavigation related={related} />

      <ContextualConversionBand
        eyebrow="Staff & Faculty Support"
        title="Organize hiring, leave reconciliation, and private employee records."
        description={entry.longDescription}
        primaryLabel={entry.ctaLabel}
        primaryHref={entry.ctaHref}
        accentHex="#9A3412"
      />
    </main>
  );
}
