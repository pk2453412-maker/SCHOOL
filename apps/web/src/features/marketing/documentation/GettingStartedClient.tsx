"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, BookOpen } from "lucide-react";
import { cn } from "@arclivo/ui";
import { useMarketingLocale } from "@/features/marketing/localization";
import { MarketingBreadcrumb } from "@/features/marketing/shared/MarketingBreadcrumb";

const GETTING_STARTED_ROLES = [
  {
    id: "owner",
    label: "School Owner",
    focus: "Governance, branch oversight, domain ownership, and compliance awareness.",
    links: [
      { label: "Platform Overview Reference", href: "/docs/getting-started/platform-overview" },
      { label: "Trust Center & Security Registry", href: "/security" },
      { label: "Live Owner / Admin Demo Sandbox", href: "/demo/school" },
    ],
  },
  {
    id: "administrator",
    label: "School Administrator",
    focus: "Branches, academic sessions, admissions conversions, rosters, and role setups.",
    links: [
      { label: "Initial Configuration Sequence", href: "/docs/getting-started/initial-configuration" },
      { label: "Student & Guardian Verification", href: "/docs/administration/student-management" },
      { label: "10-Stage School Implementation Guide", href: "/implementation" },
    ],
  },
  {
    id: "principal",
    label: "Principal",
    focus: "Moderation gates, website publishing review, attendance health, and reports.",
    links: [
      { label: "Website Publishing & Approvals", href: "/docs/website-builder/publishing" },
      { label: "Examinations Moderation Standards", href: "/docs/academics/examinations" },
      { label: "Digital Readiness Assessment Tool", href: "/tools/readiness" },
    ],
  },
  {
    id: "teacher",
    label: "Teacher",
    focus: "Daily class timetables, period attendance registers, homework rubrics, and marks entry.",
    links: [
      { label: "Attendance Unmarked Semantics", href: "/docs/academics/attendance" },
      { label: "LMS Digital Classrooms Reference", href: "/docs/academics/learning-management" },
      { label: "Try Teacher Portal in Live Demo", href: "/demo/school" },
    ],
  },
  {
    id: "accountant",
    label: "Accountant",
    focus: "Integer minor-unit fee configurations, invoices, official receipts, and double-entry accounting.",
    links: [
      { label: "Fee Configuration & Paise Math", href: "/docs/finance/fee-configuration" },
      { label: "Official Sequenced Receipts", href: "/docs/finance/receipts" },
      { label: "School Fee Collection Calculator", href: "/tools/fee-calculator" },
    ],
  },
  {
    id: "student",
    label: "Student",
    focus: "School-provisioned account access, class timetable, coursework uploads, and published marks.",
    links: [
      { label: "Account Access & Invitations", href: "/docs/getting-started/account-access" },
      { label: "Student Portal Walkthrough in Demo", href: "/demo/school" },
    ],
  },
  {
    id: "parent",
    label: "Parent / Guardian",
    focus: "Verified child selector, daily attendance notifications, receipts, and Safari/Android install steps.",
    links: [
      { label: "iPhone Safari PWA Install Steps", href: "/docs/mobile-experiences/safari-installation" },
      { label: "Android Package Overview (Preview)", href: "/docs/mobile-experiences/android-apk-overview" },
      { label: "Parent Learning Path in Academy", href: "/academy" },
    ],
  },
  {
    id: "employee",
    label: "Employee",
    focus: "Staff shift check-in attendance, leave applications, tasks, and confidential private payslips.",
    links: [
      { label: "Employee & Faculty Privacy Boundaries", href: "/docs/administration/employee-management" },
      { label: "Try Employee Role in Live Demo", href: "/demo/school" },
    ],
  },
  {
    id: "website-manager",
    label: "Website Manager",
    focus: "20 templates, draft previews, custom color accessibility, notices, and DNS mapping.",
    links: [
      { label: "Open Personalized School Website Studio", href: "/studio/website" },
      { label: "Template Architecture Documentation", href: "/docs/website-builder/templates" },
      { label: "Website Hygiene Audit Tool", href: "/tools/website-audit" },
    ],
  },
] as const;

export function GettingStartedClient() {
  const { pick } = useMarketingLocale();
  const [selectedRoleId, setSelectedRoleId] = useState<string>(GETTING_STARTED_ROLES[0]!.id);
  const current =
    GETTING_STARTED_ROLES.find((r) => r.id === selectedRoleId) ??
    GETTING_STARTED_ROLES[0]!;

  return (
    <main id="main-content" className="min-h-screen bg-[#F5F3EE]">
      <section className="border-b border-[#DCDCD5] bg-[#FFFFFF]">
        <div className="marketing-container pt-8 pb-12 lg:pt-14">
          <MarketingBreadcrumb
            items={[
              { label: "Home", href: "/" },
              { label: "Documentation", href: "/docs" },
              { label: "Getting Started" },
            ]}
          />

          <div className="mt-6 max-w-3xl space-y-4">
            <span className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#3156D8]">
              ROLE-BASED ONBOARDING DIRECTORY · NINE CAMPUS ROLES
            </span>
            <h1 className="marketing-hero-h1-compact text-[#161B22]">
              {pick({
                en: "Getting started guides tailored to your school role.",
                hi: "विद्यालय में आपकी भूमिका के अनुसार प्रारंभिक मार्गदर्शिका।",
              })}
            </h1>
            <p className="text-base leading-relaxed text-[#565D69]">
              {pick({
                en: "Select any of the nine institutional seats to jump straight to relevant documentation, tutorials, and interactive sandboxes—without provisioning live user accounts.",
                hi: "अपनी भूमिका चुनें और संबंधित प्रलेखन, प्रशिक्षण और लाइव सैंडबॉक्स सीधे खोलें।",
              })}
            </p>
          </div>
        </div>
      </section>

      <section className="marketing-container py-10 lg:py-14">
        <div className="grid gap-8 lg:grid-cols-12">
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-1 lg:col-span-4">
            {GETTING_STARTED_ROLES.map((role) => (
              <button
                key={role.id}
                type="button"
                onClick={() => setSelectedRoleId(role.id)}
                className={cn(
                  "cursor-pointer rounded-[4px] border p-4 text-left transition-colors",
                  role.id === current.id
                    ? "border-[#3156D8] bg-[#3156D8] text-white"
                    : "border-[#DCDCD5] bg-white text-[#161B22] hover:border-[#3156D8]",
                )}
              >
                <span className="block text-sm font-semibold">{role.label}</span>
                <span className="mt-1 block text-xs opacity-85 line-clamp-2">
                  {role.focus}
                </span>
              </button>
            ))}
          </div>

          <div className="rounded-[4px] border border-[#161B22] bg-[#FFFFFF] p-6 sm:p-8 lg:col-span-8 space-y-6">
            <div>
              <span className="font-mono text-xs font-semibold uppercase text-[#3156D8]">
                Selected Role Pathway
              </span>
              <h2 className="mt-1 marketing-h3 text-[#161B22]">{current.label}</h2>
              <p className="mt-2 text-sm text-[#565D69]">{current.focus}</p>
            </div>

            <div className="space-y-3 border-t border-[#DCDCD5] pt-5">
              <p className="font-mono text-[11px] font-semibold uppercase text-[#565D69]">
                Curated Public Resources
              </p>
              {current.links.map((item) => (
                <Link
                  key={item.href + item.label}
                  href={item.href}
                  className="flex items-center justify-between gap-3 rounded-[3px] border border-[#DCDCD5] bg-[#FAF9F5] p-4 text-sm font-semibold text-[#161B22] transition-colors hover:border-[#3156D8]"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <BookOpen className="size-4 text-[#3156D8]" aria-hidden="true" />
                    {item.label}
                  </span>
                  <ArrowRight className="size-4 text-[#3156D8]" aria-hidden="true" />
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
