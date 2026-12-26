"use client";

import { PageCover } from "../../showcase/PageCover";
import { PageClose, ProductCrossNavigation } from "../../showcase/PageBands";
import s from "../../showcase/showcase.module.css";
import { useState } from "react";
import { ShieldCheck } from "lucide-react";
import { cn } from "@arclivo/ui";
import { getProductEntry, getRelatedProductEntries } from "../../product-content/product-registry";

import { editorialPhotos } from "../../content/editorial-photos";
import { EditorialReveal, PlateSwitchPanel } from "../../motion/MarketingMotion";
import { EditorialImage, editorialImageSizes } from "../../shared/EditorialImage";

const lifecycleStages = [
  {
    step: "01",
    title: "Onboarding",
    summary: "Capture verified identity profiles, qualifications, and employment contract terms.",
  },
  {
    step: "02",
    title: "Department Mapping",
    summary: "Assign reporting hierarchy, academic designations, and teaching workloads.",
  },
  {
    step: "03",
    title: "Staff Attendance",
    summary: "Record campus check-ins aligned with institutional shift schedules.",
  },
  {
    step: "04",
    title: "Leave Governance",
    summary:
      "Evaluate annual, medical, and approved unpaid leave requests before term adjustments.",
  },
  {
    step: "05",
    title: "Payroll Preparation",
    summary:
      "Reconcile approved unpaid leaves into transparent draft payroll calculations prior to sign-off.",
  },
  {
    step: "06",
    title: "Private Payslips",
    summary:
      "Publish confidential salary slips accessible strictly inside each staff member's own portal.",
  },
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
    boundary:
      "Restricted exclusively to staff holding explicit HRMS & payroll management permissions.",
  },
  Teacher: {
    focus: "Own leave balances, approved substitutions & private self-service documents",
    points: [
      "Apply for academic leave without breaking substitution coverage",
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
    <main id="main-content" className={s.page}>
      <PageCover page="people" />
      <div id="explore" className={s.experience} data-page="people">
        {/* Interactive 6-Stage Employee Lifecycle */}
        <section className="border-b border-[#E4E7EC] bg-[#FFFFFF]">
          <EditorialReveal className="marketing-container space-y-8 py-16 lg:py-22">
            <div className="space-y-2">
              <span className={s.eyebrow}>HR and payroll</span>
              <h2 className={s.title}>Meet a new member of staff.</h2>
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
                    "cursor-pointer rounded-lg border p-3.5 text-left transition-colors",
                    idx === activeLifecycleIdx
                      ? "border-[#9A3412] bg-[#9A3412] text-white shadow-xs"
                      : "border-[#E4E7EC] bg-[#F8FAFC] text-[#081B38] hover:border-[#9A3412]",
                  )}
                >
                  <span className="block font-mono text-[10px] opacity-80">{stage.step}</span>
                  <span className="mt-1 block text-xs font-semibold">{stage.title}</span>
                </button>
              ))}
            </div>

            <div className="rounded-2xl border border-[#081B38] bg-[#F8FAFC] p-6">
              <PlateSwitchPanel switchKey={currentStage.step}>
                <span className="font-mono text-xs font-semibold text-[#9A3412]">
                  STAGE {currentStage.step} · {currentStage.title.toUpperCase()}
                </span>
                <p className="mt-2 text-base text-[#081B38]">{currentStage.summary}</p>
              </PlateSwitchPanel>
            </div>
          </EditorialReveal>
        </section>

        {/* 3-Role Perspective Switcher */}
        <section className="border-b border-[#E4E7EC] bg-[#F8FAFC]">
          <EditorialReveal className="marketing-container grid gap-10 py-16 lg:grid-cols-12 lg:items-start lg:py-22">
            <div className="space-y-5 lg:col-span-5">
              <span className="font-mono text-xs font-semibold text-[#9A3412] uppercase">
                Role-Based Confidentiality
              </span>
              <h2 className="marketing-h3 text-[#081B38]">What can each member of staff see?</h2>
              <div className="flex flex-col gap-2" role="group" aria-label="Switch HR role view">
                {(["HR Administrator", "Teacher", "Employee"] as const).map((role) => (
                  <button
                    key={role}
                    type="button"
                    aria-pressed={role === activeRole}
                    onClick={() => setActiveRole(role)}
                    className={cn(
                      "cursor-pointer rounded-lg border px-4 py-3 text-left text-sm font-semibold transition-colors",
                      role === activeRole
                        ? "border-[#081B38] bg-[#081B38] text-white"
                        : "border-[#E4E7EC] bg-[#FFFFFF] text-[#081B38] hover:border-[#9A3412]",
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

            <div className="rounded-2xl border border-[#081B38] bg-[#FFFFFF] p-7 shadow-2xs lg:col-span-7">
              <PlateSwitchPanel switchKey={activeRole} className="space-y-6">
                <div className="border-b border-[#E4E7EC] pb-4">
                  <p className="font-mono text-xs text-[#9A3412] uppercase">{activeRole} Seat</p>
                  <h3 className="marketing-font-display mt-1 text-xl font-semibold text-[#081B38]">
                    {currentRoleView.focus}
                  </h3>
                </div>

                <ul className="space-y-3">
                  {currentRoleView.points.map((pt) => (
                    <li key={pt} className="flex items-start gap-2.5 text-sm text-[#081B38]">
                      <span className="mt-1.5 size-1.5 shrink-0 bg-[#9A3412]" aria-hidden="true" />
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>

                <div className="flex items-start gap-3 rounded-lg border border-[#E4E7EC] bg-[#F8FAFC] p-4 text-xs text-[#475467]">
                  <ShieldCheck
                    className="mt-0.5 size-4 shrink-0 text-[#9A3412]"
                    aria-hidden="true"
                  />
                  <span>
                    <strong className="text-[#081B38]">Privacy &amp; Compliance Boundary: </strong>
                    {currentRoleView.boundary} Note: Schools remain responsible for reviewing local
                    regional tax and statutory filings prior to live payroll disbursement.
                  </span>
                </div>
              </PlateSwitchPanel>
            </div>
          </EditorialReveal>
        </section>

        <ProductCrossNavigation related={related} />
      </div>
      <PageClose page="people" primaryHref={entry.ctaHref} />
    </main>
  );
}
