"use client";

import { PageCover } from "../../showcase/PageCover";
import { PageClose, ProductFaqSection, RelatedDestinationsBand } from "../../showcase/PageBands";
import s from "../../showcase/showcase.module.css";
import { useState } from "react";
import { Building2, CheckCircle2, Globe, Lock, ShieldCheck } from "lucide-react";
import { cn } from "@arclivo/ui";
import { editorialPhotos } from "../../content/editorial-photos";

import { PlateSwitchPanel } from "../../motion/MarketingMotion";

import { EditorialImage, editorialImageSizes } from "../../shared/EditorialImage";

const branchPerspectives = [
  {
    id: "central",
    label: "Trust Director View",
    scope: "Cross-Branch Oversight",
    headline: "Compare attendance completion, enrolments, and collections across campuses.",
    detail:
      "Authorized directors and multi-branch owners switch across sister branches to inspect admission trends, pending receivables, and staffing readiness without logging into separate systems.",
    photoKey: "campus-network-modern" as const,
    rules: [
      "Branch switcher scoped strictly by user permissions",
      "Unified staff directory & policy templates where required",
      "Consolidated financial & academic reporting exports",
    ],
  },
  {
    id: "branch-local",
    label: "Campus Principal View",
    scope: "Branch-Isolated Operations",
    headline: "Each school runs its own timetable, fee plan, and daily staff smoothly.",
    detail:
      "Local campus principals, teachers, and accountants see only their assigned branch—preventing accidental fee edits, register changes, or admissions updates across campuses.",
    photoKey: "campus-network-traditional" as const,
    rules: [
      "Independent academic sessions, sections, and fee schedules",
      "Campus-specific transport routes, library catalog & hostel wings",
      "Zero cross-branch visibility for local branch staff",
    ],
  },
  {
    id: "brand-web",
    label: "Campus Identity & Websites",
    scope: "Custom Domains & Branding",
    headline: "Preserve each sister school’s distinct name, crest, and website.",
    detail:
      "Whether campuses share a single trust brand or operate under independent school names, each site maintains its own domain, template, and admissions pipeline.",
    photoKey: "campus-network-primary" as const,
    rules: [
      "Dedicated custom domains & SEO metadata per school site",
      "Independent school branding tokens & mobile preview configs",
      "Website enquiries routed directly to the matching campus admissions desk",
    ],
  },
] as const;

const faqs = [
  {
    question: "Can each school branch have its own fee structure and timetable?",
    answer:
      "Yes. Branches operate independent class rosters, timetables, fee structures, transport routes, and examination schedules while sharing one underlying Arclivo architecture.",
  },
  {
    question: "If we assign a branch coordinator to Campus A, can they see Campus B records?",
    answer:
      "No. Branch scopes are verified on the server for every API query and mutation—local campus coordinators cannot view or modify sister branch data.",
  },
  {
    question: "Can we start with one campus and add more branches later?",
    answer:
      "Yes. Single-campus institutions expand onto multi-branch configurations smoothly without migrating away from their historical records.",
  },
] as const;

export function MultiBranchManagementPage() {
  const [viewId, setViewId] = useState<string>(branchPerspectives[0].id);
  const current = branchPerspectives.find((b) => b.id === viewId) ?? branchPerspectives[0];

  return (
    <main id="main-content" className={s.page}>
      <PageCover page="multi-branch" demo="/book-demo?interest=complete-platform" />
      <div id="explore" className={s.experience} data-page="multi-branch">
        {/* INTERACTIVE CAMPUS BOUNDARY EXPLORER */}
        <section className="border-b border-[#E4E7EC] bg-[#FFFFFF]">
          <div className="marketing-container space-y-8 py-16 lg:py-22">
            <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
              <div className="max-w-2xl space-y-2">
                <span className={s.eyebrow}>Branch permissions</span>
                <h2 className={s.title}>What can each team see?</h2>
              </div>

              <div
                role="tablist"
                aria-label="Multi-branch governance perspectives"
                className="flex flex-wrap gap-2"
              >
                {branchPerspectives.map((item) => {
                  const selected = item.id === viewId;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => setViewId(item.id)}
                      className={cn(
                        "cursor-pointer rounded-[8px] border px-4 py-2 text-xs font-semibold transition-colors",
                        selected
                          ? "border-[#081B38] bg-[#081B38] text-white"
                          : "border-[#E4E7EC] bg-[#F8FAFC] text-[#101828] hover:border-[#1746D1]",
                      )}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-[12px] border border-[#E4E7EC] bg-[#F8FAFC] p-6 lg:p-10">
              <PlateSwitchPanel
                switchKey={current.id}
                className="grid gap-8 lg:grid-cols-12 lg:items-center"
              >
                <div className="space-y-5 lg:col-span-6">
                  <span className="inline-block rounded-[4px] bg-[#EFF5FF] px-2.5 py-1 text-xs font-semibold text-[#1746D1]">
                    {current.scope}
                  </span>
                  <h3 className="marketing-h3 text-[#081B38]">{current.headline}</h3>
                  <p className="text-sm leading-relaxed text-[#475467]">{current.detail}</p>
                  <ul className="space-y-2.5 border-t border-[#E4E7EC] pt-4">
                    {current.rules.map((r) => (
                      <li key={r} className="flex items-start gap-2.5 text-sm text-[#101828]">
                        <CheckCircle2
                          className="mt-0.5 size-4 shrink-0 text-[#1746D1]"
                          aria-hidden="true"
                        />
                        <span>{r}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="lg:col-span-6">
                  <EditorialImage
                    photo={editorialPhotos[current.photoKey]}
                    sizes={editorialImageSizes.half}
                    className="aspect-[16/10]"
                    transition
                  />
                </div>
              </PlateSwitchPanel>
            </div>
          </div>
        </section>

        <section className="border-b border-[#E4E7EC] bg-[#EFF5FF]/60">
          <div className="marketing-container py-16 lg:py-20">
            <div className="grid gap-6 md:grid-cols-4">
              {[
                {
                  icon: Building2,
                  title: "Branch Hierarchy",
                  copy: "Add sister campuses under one institutional account safely.",
                },
                {
                  icon: Lock,
                  title: "Access Boundaries",
                  copy: "Restrict local staff strictly to assigned campuses.",
                },
                {
                  icon: Globe,
                  title: "Own Websites",
                  copy: "Give every school branch its own domain and public site.",
                },
                {
                  icon: ShieldCheck,
                  title: "Consolidated Reporting",
                  copy: "Review fee, attendance, and admissions totals.",
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="space-y-2.5 rounded-[10px] border border-[#E4E7EC] bg-[#FFFFFF] p-5"
                  >
                    <span className="flex size-9 items-center justify-center rounded-[8px] bg-[#EFF5FF] text-[#1746D1]">
                      <Icon className="size-4.5" aria-hidden="true" />
                    </span>
                    <h3 className="marketing-font-display text-sm font-bold text-[#081B38]">
                      {item.title}
                    </h3>
                    <p className="text-xs leading-relaxed text-[#475467]">{item.copy}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        <ProductFaqSection items={faqs} />

        <RelatedDestinationsBand
          prevLink={{ label: "Mobile Application", href: "/products/mobile-app" }}
          nextLink={{ label: "Analytics & Reporting", href: "/products/analytics" }}
          items={[
            {
              category: "Solution",
              title: "For Multi-Branch Schools",
              summary:
                "Explore how school trusts and management boards coordinate multiple campuses.",
              href: "/solutions/multi-branch-schools",
            },
            {
              category: "Solution",
              title: "For School Owners",
              summary: "Financial visibility, branch oversight, and institutional decision-making.",
              href: "/solutions/school-owners",
            },
            {
              category: "Product",
              title: "School Analytics & Reporting",
              summary: "Analyze admissions, attendance, and receivables across branches.",
              href: "/products/analytics",
            },
          ]}
        />
      </div>
      <PageClose
        page="multi-branch"
        primaryHref="/book-demo?interest=complete-platform"
        secondaryHref="/solutions/multi-branch-schools"
        secondaryLabel="Multi-branch schools"
      />
    </main>
  );
}
