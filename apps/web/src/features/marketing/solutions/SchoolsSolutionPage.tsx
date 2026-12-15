"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@arclivo/ui";
import { getProductEntry, getRelatedProductEntries } from "../product-content/product-registry";
import { AvailabilityPill } from "../shared/AvailabilityPill";
import { ContextualConversionBand } from "../shared/ContextualConversionBand";
import { MarketingBreadcrumb } from "../shared/MarketingBreadcrumb";
import { ProductCrossNavigation } from "../shared/ProductCrossNavigation";
import { editorialPhotos } from "../content/editorial-photos";
import { EditorialReveal, PlateSwitchPanel } from "../motion/MarketingMotion";
import { EditorialImage, editorialImageSizes } from "../shared/EditorialImage";

const profilePhotos = {
  primary: editorialPhotos["primary-school-learning"],
  secondary: editorialPhotos["secondary-school-classroom"],
  "senior-secondary": editorialPhotos["senior-secondary-learning"],
  "multi-branch": editorialPhotos["school-leadership-planning"],
};

interface SchoolProfileConfig {
  id: "primary" | "secondary" | "senior-secondary" | "multi-branch";
  label: string;
  headline: string;
  challenges: readonly string[];
  recommendedSuites: readonly { title: string; route: string; reason: string }[];
  workflowSpotlight: string;
}

const schoolProfiles: readonly SchoolProfileConfig[] = [
  {
    id: "primary",
    label: "Primary School",
    headline: "Gentle parent reassurance paired with organized daily office workflows.",
    challenges: [
      "Morning gate arrivals, transport rosters, and verified guardian pick-up authorization",
      "Simple fee reminders and instant printable payment receipts for young families",
      "Warm approachable school website introducing early teachers and annual notices",
    ],
    recommendedSuites: [
      { title: "School ERP", route: "/products/school-erp", reason: "Guardian links, admissions & gate pass safety" },
      { title: "Attendance & Leave", route: "/products/attendance", reason: "Fast morning registers & family leave approvals" },
      { title: "Website Builder", route: "/products/website-builder", reason: "Warm kindergarten & primary themes included" },
    ],
    workflowSpotlight:
      "When homeroom opens, teachers mark morning registers in under a minute while verified guardians receive calm attendance & notice clarity.",
  },
  {
    id: "secondary",
    label: "Secondary School",
    headline: "Coordinating multiple subject streams, homework submissions, and term assessments.",
    challenges: [
      "Subject–teacher room timetables across dozens of rotating periods",
      "Consistent homework assignment follow-ups and digital material access",
      "Library book circulation and structured term examination report cards",
    ],
    recommendedSuites: [
      { title: "Learning Management", route: "/products/lms", reason: "Subject classrooms, worksheets & revisioned submissions" },
      { title: "Examinations", route: "/products/examinations", reason: "Clash-free exam plans & moderated mark sheets" },
      { title: "Fees & Accounting", route: "/products/finance", reason: "Exact fee schedules & balanced books" },
    ],
    workflowSpotlight:
      "Subjects connect smoothly from timetable generation into LMS lesson folders, homework rubrics, and locked examination approvals.",
  },
  {
    id: "senior-secondary",
    label: "Senior Secondary School",
    headline: "Disciplined institutional governance for board cohorts, practicals, and scholarships.",
    challenges: [
      "Complex elective streams requiring accurate subject teacher allocations",
      "Strict examination moderation locks prior to senior result publication",
      "Structured admissions counseling, alumni transcripts, and concessions",
    ],
    recommendedSuites: [
      { title: "Examinations", route: "/products/examinations", reason: "Audited mark approvals & transcript accuracy" },
      { title: "Analytics & Reports", route: "/products/analytics", reason: "Department readiness & fee reporting" },
      { title: "HR & Payroll", route: "/products/hr-payroll", reason: "Qualified senior faculty organization & leave cover" },
    ],
    workflowSpotlight:
      "Result moderation guards lock department entries cleanly until academic reviewers confirm all components before report cards release.",
  },
  {
    id: "multi-branch",
    label: "Multi-Branch Institution",
    headline: "Shared operational standards respecting per-branch rosters and accounting.",
    challenges: [
      "Maintaining distinct branch coordinators while enforcing unified policy rules",
      "Preventing one branch's attendance, students, or staff actions from mixing into another",
      "Operating one consolidated website alongside branch-level admission workflows",
    ],
    recommendedSuites: [
      { title: "School ERP", route: "/products/school-erp", reason: "Branch switching scoped by user authority" },
      { title: "Automation", route: "/products/automation", reason: "Consistent reminders & branch-scoped approvals" },
      { title: "For School Groups", route: "/solutions/school-groups", reason: "Multi-campus trust governance overview" },
    ],
    workflowSpotlight:
      "Authorized principals switch across campus branches seamlessly while campus staff stay safely within their assigned branch perimeter.",
  },
];

const transformationSteps = [
  { num: "01", title: "Understand Operations", copy: "Audit current register spreadsheets, admission dossiers, and fee schedules without disruption." },
  { num: "02", title: "Organize Records", copy: "Structure academic classes, student enrollments, guardian links, and faculty departments cleanly." },
  { num: "03", title: "Configure Policies", copy: "Establish explicit branch scopes, custom staff roles, fee terms, and examination rules." },
  { num: "04", title: "Build Digital Identity", copy: "Select an educational template, refine approved branding tokens, and connect your domain." },
  { num: "05", title: "Connect Community", copy: "Issue invited student, parent, and faculty seats alongside branded app distribution configs." },
  { num: "06", title: "Operate with Visibility", copy: "Track attendance completion, financial balances, and draft approvals from one quiet core." },
] as const;

export function SchoolsSolutionPage() {
  const [selectedProfileId, setSelectedProfileId] =
    useState<SchoolProfileConfig["id"]>("primary");

  const entry = getProductEntry("solutions-schools");
  const related = getRelatedProductEntries(entry.relatedIds);
  const activeProfile =
    schoolProfiles.find((p) => p.id === selectedProfileId) ?? schoolProfiles[0]!;

  return (
    <main id="main-content" className="min-h-screen bg-[#F5F3EE]">
      {/* HUMAN STORYTELLING HERO */}
      <section className="border-b border-[#DCDCD5] bg-[#F5F3EE]">
        <div className="marketing-container pt-10 pb-16 lg:pt-14 lg:pb-24">
          <MarketingBreadcrumb
            items={[
              { label: "Home", href: "/" },
              { label: "Solutions", href: "/product" },
              { label: "For Single Schools" },
            ]}
          />

          <EditorialReveal className="grid gap-12 lg:grid-cols-12 lg:items-center">
            <div className="space-y-6 lg:col-span-7">
              <div className="flex flex-wrap items-center gap-3">
                <span className="font-mono text-xs font-semibold tracking-[0.14em] text-[#334155] uppercase">
                  The School Transformation Journey
                </span>
                <AvailabilityPill status={entry.availability} />
              </div>

              <h1 className="marketing-hero-h1 marketing-hero-h1-compact text-[#161B22]">
                Built around the way{" "}
                <span className="marketing-serif-emphasis text-[#3156D8]">
                  your school
                </span>{" "}
                works.
              </h1>

              <p className="max-w-xl marketing-lead">
                Whether nurturing early years or preparing senior secondary cohorts for board exams, adopt digital capabilities calmly—aligned strictly to your institutional structure.
              </p>
            </div>

            <div className="rounded-[4px] border border-[#161B22] bg-[#FFFFFF] p-7 lg:col-span-5 space-y-4 shadow-xs">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[#3156D8]">
                Rollout Philosophy
              </span>
              <p className="marketing-editorial-quote text-2xl text-[#161B22]">
                “Technology succeeds in a campus when teachers feel supported, not audited.”
              </p>
              <p className="text-xs leading-relaxed text-[#565D69]">
                Timelines and operational scope depend cleanly on each school’s internal data readiness and term schedule—never pre-packaged savings promises.
              </p>
            </div>
          </EditorialReveal>
        </div>
      </section>

      {/* Interactive School Profile Selector */}
      <section className="border-b border-[#DCDCD5] bg-[#FFFFFF]">
        <div className="marketing-container py-16 lg:py-22 space-y-10">
          <EditorialReveal className="space-y-3">
            <span className="marketing-eyebrow">
              Tailored Institutional Fit
            </span>
            <h2 className="marketing-section-h2 text-[#161B22]">
              Select your school profile to explore recommended workflows.
            </h2>
          </EditorialReveal>

          <div
            role="tablist"
            aria-label="School profile selector"
            className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4"
          >
            {schoolProfiles.map((prof) => {
              const selected = prof.id === selectedProfileId;
              return (
                <button
                  key={prof.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setSelectedProfileId(prof.id)}
                  className={cn(
                    "rounded-[3px] border p-4 text-left text-sm font-semibold cursor-pointer transition-colors",
                    selected
                      ? "border-[#161B22] bg-[#161B22] text-white shadow-xs"
                      : "border-[#DCDCD5] bg-[#F5F3EE] text-[#161B22] hover:border-[#3156D8]",
                  )}
                >
                  {prof.label}
                </button>
              );
            })}
          </div>

          <div
            role="tabpanel"
            aria-label={`${activeProfile.label} fit overview`}
            className="rounded-[4px] border border-[#161B22] bg-[#F5F3EE] p-6 lg:p-10 shadow-2xs"
          >
            <PlateSwitchPanel switchKey={activeProfile.id} className="grid gap-10 lg:grid-cols-12">
              <div className="space-y-6 lg:col-span-6">
                <div>
                  <span className="font-mono text-xs font-semibold text-[#3156D8] uppercase">
                    {activeProfile.label} Focus
                  </span>
                  <h3 className="mt-1 marketing-h3 text-[#161B22]">{activeProfile.headline}</h3>
                </div>

                <div className="space-y-2">
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[#565D69]">
                    Common Operational Needs Addressed
                  </p>
                  <ul className="space-y-2.5">
                    {activeProfile.challenges.map((ch) => (
                      <li key={ch} className="flex items-start gap-2.5 text-sm text-[#161B22]">
                        <span className="mt-1.5 size-1.5 shrink-0 bg-[#3156D8]" aria-hidden="true" />
                        <span>{ch}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-[3px] border-l-2 border-[#161B22] bg-[#FFFFFF] p-4 text-xs leading-relaxed text-[#565D69]">
                  <span className="block font-semibold text-[#161B22]">Workflow Example</span>
                  {activeProfile.workflowSpotlight}
                </div>
              </div>

              <div className="space-y-4 lg:col-span-6">
                <EditorialImage
                  photo={profilePhotos[activeProfile.id]}
                  sizes={editorialImageSizes.half}
                  className="aspect-[3/2] sm:aspect-video"
                  imageClassName="object-[center_43%]"
                  transition
                />
                <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[#565D69]">
                  Suggested Starting Modules
                </p>
                <div className="space-y-3">
                  {activeProfile.recommendedSuites.map((suite) => (
                    <Link
                      key={suite.route + suite.title}
                      href={suite.route}
                      className="group flex items-center justify-between rounded-[3px] border border-[#DCDCD5] bg-[#FFFFFF] p-4 transition-colors hover:border-[#3156D8]"
                    >
                      <div>
                        <p className="marketing-font-display text-base font-semibold text-[#161B22] group-hover:text-[#3156D8]">
                          {suite.title}
                        </p>
                        <p className="text-xs text-[#565D69]">{suite.reason}</p>
                      </div>
                      <ArrowUpRight className="size-4 text-[#565D69] group-hover:text-[#3156D8]" aria-hidden="true" />
                    </Link>
                  ))}
                </div>
              </div>
            </PlateSwitchPanel>
          </div>
        </div>
      </section>

      {/* 6-Stage School Transformation Journey */}
      <section className="border-b border-[#DCDCD5] bg-[#F5F3EE]">
        <EditorialReveal className="marketing-container py-16 lg:py-22 space-y-10">
          <div className="space-y-2 max-w-2xl">
            <span className="font-mono text-xs font-semibold text-[#334155] uppercase">
              Six-Stage Implementation Sequence
            </span>
            <h2 className="marketing-h3 text-[#161B22]">
              Adopt cleanly without halting classroom schedules.
            </h2>
          </div>

          <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {transformationSteps.map((st) => (
              <li key={st.num} className="marketing-surface-card rounded-[4px] border border-[#DCDCD5] bg-[#FFFFFF] p-6 space-y-2">
                <span className="font-mono text-lg font-semibold text-[#3156D8]">{st.num}</span>
                <h3 className="marketing-font-display text-lg font-semibold text-[#161B22]">
                  {st.title}
                </h3>
                <p className="text-sm leading-relaxed text-[#565D69]">{st.copy}</p>
              </li>
            ))}
          </ol>
        </EditorialReveal>
      </section>

      <ProductCrossNavigation related={related} />

      <ContextualConversionBand
        eyebrow="School Consultation"
        title="Walk through an adoption roadmap matched to your school."
        description={entry.longDescription}
        primaryLabel={entry.ctaLabel}
        primaryHref={entry.ctaHref}
      />
    </main>
  );
}
