"use client";

import { PageCover } from "../showcase/PageCover";
import { PageClose, ProductCrossNavigation } from "../showcase/PageBands";
import s from "../showcase/showcase.module.css";
import Link from "next/link";
import { useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@arclivo/ui";
import { getProductEntry, getRelatedProductEntries } from "../product-content/product-registry";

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
      {
        title: "School ERP",
        route: "/products/school-erp",
        reason: "Guardian links, admissions & gate pass safety",
      },
      {
        title: "Attendance & Leave",
        route: "/products/attendance",
        reason: "Fast morning registers & family leave approvals",
      },
      {
        title: "Website Builder",
        route: "/products/website-builder",
        reason: "Warm kindergarten & primary themes included",
      },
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
      {
        title: "Learning Management",
        route: "/products/lms",
        reason: "Subject classrooms, worksheets & revisioned submissions",
      },
      {
        title: "Examinations",
        route: "/products/examinations",
        reason: "Clash-free exam plans & moderated mark sheets",
      },
      {
        title: "Fees & Accounting",
        route: "/products/finance",
        reason: "Exact fee schedules & balanced books",
      },
    ],
    workflowSpotlight:
      "Subjects connect smoothly from timetable generation into LMS lesson folders, homework rubrics, and locked examination approvals.",
  },
  {
    id: "senior-secondary",
    label: "Senior Secondary School",
    headline:
      "Disciplined institutional governance for board cohorts, practicals, and scholarships.",
    challenges: [
      "Complex elective streams requiring accurate subject teacher allocations",
      "Strict examination moderation locks prior to senior result publication",
      "Structured admissions counseling, alumni transcripts, and concessions",
    ],
    recommendedSuites: [
      {
        title: "Examinations",
        route: "/products/examinations",
        reason: "Audited mark approvals & transcript accuracy",
      },
      {
        title: "Analytics & Reports",
        route: "/products/analytics",
        reason: "Department readiness & fee reporting",
      },
      {
        title: "HR & Payroll",
        route: "/products/hr-payroll",
        reason: "Qualified senior faculty organization & leave cover",
      },
    ],
    workflowSpotlight:
      "Result moderation guards lock department entries until academic reviewers confirm all components before report cards release.",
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
      {
        title: "School ERP",
        route: "/products/school-erp",
        reason: "Branch switching scoped by user authority",
      },
      {
        title: "Automation",
        route: "/products/automation",
        reason: "Consistent reminders & branch-scoped approvals",
      },
      {
        title: "For School Groups",
        route: "/solutions/school-groups",
        reason: "Multi-campus trust governance overview",
      },
    ],
    workflowSpotlight:
      "Authorized principals switch across campus branches seamlessly while campus staff stay safely within their assigned branch perimeter.",
  },
];

const transformationSteps = [
  {
    num: "01",
    title: "Understand Operations",
    copy: "Audit current register spreadsheets, admission dossiers, and fee schedules without disruption.",
  },
  {
    num: "02",
    title: "Organize Records",
    copy: "Structure academic classes, student enrollments, guardian links, and faculty departments.",
  },
  {
    num: "03",
    title: "Configure Policies",
    copy: "Establish explicit branch scopes, custom staff roles, fee terms, and examination rules.",
  },
  {
    num: "04",
    title: "Build Digital Identity",
    copy: "Select an educational template, refine approved branding tokens, and connect your domain.",
  },
  {
    num: "05",
    title: "Connect Community",
    copy: "Issue invited student, parent, and faculty seats alongside branded app distribution configs.",
  },
  {
    num: "06",
    title: "Operate with Visibility",
    copy: "Track attendance completion, financial balances, and draft approvals from one quiet core.",
  },
] as const;

export function SchoolsSolutionPage() {
  const [selectedProfileId, setSelectedProfileId] = useState<SchoolProfileConfig["id"]>("primary");

  const entry = getProductEntry("solutions-schools");
  const related = getRelatedProductEntries(entry.relatedIds);
  const activeProfile =
    schoolProfiles.find((p) => p.id === selectedProfileId) ?? schoolProfiles[0]!;

  return (
    <main id="main-content" className={s.page}>
      <PageCover page="Schools" />
      <div id="explore" className={s.experience} data-page="Schools">
        {/* Interactive School Profile Selector */}
        <section className="border-b border-[#E4E7EC] bg-[#FFFFFF]">
          <div className="marketing-container space-y-10 py-16 lg:py-22">
            <EditorialReveal className="space-y-3">
              <span className={s.eyebrow}>School profiles</span>
              <h2 className={s.title}>What kind of school do you run?</h2>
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
                      "cursor-pointer rounded-lg border p-4 text-left text-sm font-semibold transition-colors",
                      selected
                        ? "border-[#081B38] bg-[#081B38] text-white shadow-xs"
                        : "border-[#E4E7EC] bg-[#F8FAFC] text-[#081B38] hover:border-[#1746D1]",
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
              className="rounded-2xl border border-[#081B38] bg-[#F8FAFC] p-6 shadow-2xs lg:p-10"
            >
              <PlateSwitchPanel
                switchKey={activeProfile.id}
                className="grid gap-10 lg:grid-cols-12"
              >
                <div className="space-y-6 lg:col-span-6">
                  <div>
                    <span className="font-mono text-xs font-semibold text-[#1746D1] uppercase">
                      {activeProfile.label} Focus
                    </span>
                    <h3 className="marketing-h3 mt-1 text-[#081B38]">{activeProfile.headline}</h3>
                  </div>

                  <div className="space-y-2">
                    <p className="font-mono text-[10px] font-semibold tracking-[0.12em] text-[#475467] uppercase">
                      Common Operational Needs Addressed
                    </p>
                    <ul className="space-y-2.5">
                      {activeProfile.challenges.map((ch) => (
                        <li key={ch} className="flex items-start gap-2.5 text-sm text-[#081B38]">
                          <span
                            className="mt-1.5 size-1.5 shrink-0 bg-[#1746D1]"
                            aria-hidden="true"
                          />
                          <span>{ch}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded-lg border-l-2 border-[#081B38] bg-[#FFFFFF] p-4 text-xs leading-relaxed text-[#475467]">
                    <span className="block font-semibold text-[#081B38]">Workflow Example</span>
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
                  <p className="font-mono text-[10px] font-semibold tracking-[0.12em] text-[#475467] uppercase">
                    Suggested Starting Modules
                  </p>
                  <div className="space-y-3">
                    {activeProfile.recommendedSuites.map((suite) => (
                      <Link
                        key={suite.route + suite.title}
                        href={suite.route}
                        className="group flex items-center justify-between rounded-lg border border-[#E4E7EC] bg-[#FFFFFF] p-4 transition-colors hover:border-[#1746D1]"
                      >
                        <div>
                          <p className="marketing-font-display text-base font-semibold text-[#081B38] group-hover:text-[#1746D1]">
                            {suite.title}
                          </p>
                          <p className="text-xs text-[#475467]">{suite.reason}</p>
                        </div>
                        <ArrowUpRight
                          className="size-4 text-[#475467] group-hover:text-[#1746D1]"
                          aria-hidden="true"
                        />
                      </Link>
                    ))}
                  </div>
                </div>
              </PlateSwitchPanel>
            </div>
          </div>
        </section>

        {/* 6-Stage School Transformation Journey */}
        <section className="border-b border-[#E4E7EC] bg-[#F8FAFC]">
          <EditorialReveal className="marketing-container space-y-10 py-16 lg:py-22">
            <div className="max-w-2xl space-y-2">
              <span className="font-mono text-xs font-semibold text-[#334155] uppercase">
                Six-Stage Implementation Sequence
              </span>
              <h2 className="marketing-h3 text-[#081B38]">
                Plan your rollout around the school term.
              </h2>
            </div>

            <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {transformationSteps.map((st) => (
                <li
                  key={st.num}
                  className="marketing-surface-card space-y-2 rounded-2xl border border-[#E4E7EC] bg-[#FFFFFF] p-6"
                >
                  <span className="font-mono text-lg font-semibold text-[#1746D1]">{st.num}</span>
                  <h3 className="marketing-font-display text-lg font-semibold text-[#081B38]">
                    {st.title}
                  </h3>
                  <p className="text-sm leading-relaxed text-[#475467]">{st.copy}</p>
                </li>
              ))}
            </ol>
          </EditorialReveal>
        </section>

        <ProductCrossNavigation related={related} />
      </div>
      <PageClose page="Schools" primaryHref={entry.ctaHref} />
    </main>
  );
}
