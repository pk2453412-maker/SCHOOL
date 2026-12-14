"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@arclivo/ui";
import { getProductEntry, getRelatedProductEntries } from "../../product-content/product-registry";
import { AvailabilityPill } from "../../shared/AvailabilityPill";
import { ContextualConversionBand } from "../../shared/ContextualConversionBand";
import { MarketingBreadcrumb } from "../../shared/MarketingBreadcrumb";
import { ProductCrossNavigation } from "../../shared/ProductCrossNavigation";

interface PlatformFamilyDef {
  id: "manage" | "educate" | "connect" | "understand";
  number: string;
  name: string;
  tagline: string;
  useCase: string;
  floorplanZone: { x: number; y: number; w: number; h: number };
  products: readonly {
    title: string;
    route: string;
    summary: string;
    badge?: string;
  }[];
}

const platformFamilies: readonly PlatformFamilyDef[] = [
  {
    id: "manage",
    number: "01",
    name: "Manage",
    tagline: "Core administration, student records, attendance registers, HR, and financial ledgers.",
    useCase:
      "When a family enrolls, student records flow cleanly into period attendance, tuition fee installments, and branch rosters—without re-keying paper registers.",
    floorplanZone: { x: 24, y: 24, w: 280, h: 165 },
    products: [
      { title: "School ERP", route: "/products/school-erp", summary: "Admissions, student cohorts, branches, and session locks." },
      { title: "Attendance & Leave", route: "/products/attendance", summary: "Explicit unmarked vs absent tracking & approved staff cover." },
      { title: "HR & Payroll", route: "/products/hr-payroll", summary: "Onboarding, department mappings, leave reconciliation & payslips." },
      { title: "Fees & Accounting", route: "/products/finance", summary: "Integer minor-unit billing pairing fees into balanced journals." },
    ],
  },
  {
    id: "educate",
    number: "02",
    name: "Educate",
    tagline: "Structured digital classrooms, coursework revisions, assessments, and result governance.",
    useCase:
      "Teachers launch chapter units aligned to the active timetable, review assignment drafts, and lock examination marks behind principal sign-off.",
    floorplanZone: { x: 326, y: 24, w: 290, h: 165 },
    products: [
      { title: "Learning Management", route: "/products/lms", summary: "Digital lessons, homework revisions, rubrics, and timed quizzes." },
      { title: "Examinations", route: "/products/examinations", summary: "Clash-free exam schedules, approvals, and private report cards." },
    ],
  },
  {
    id: "connect",
    number: "03",
    name: "Connect",
    tagline: "Your school’s public custom-domain website paired with independent branded mobile access.",
    useCase:
      "Your communications team publishes a verified admissions campaign on your school website while families access their school’s own web/Android identity.",
    floorplanZone: { x: 24, y: 214, w: 280, h: 162 },
    products: [
      { title: "Website Builder", route: "/products/website-builder", summary: "20 curated layouts, draft approvals, and verified domains." },
      { title: "School Mobile Apps", route: "/products/mobile-apps", summary: "Branded Android APK & Safari PWA distributed via your website.", badge: "Preview" },
      { title: "Solutions for Schools", route: "/solutions/schools", summary: "Guided institutional deployment calibrated by school level." },
    ],
  },
  {
    id: "understand",
    number: "04",
    name: "Understand",
    tagline: "Event-driven operational workflows paired with scoped reporting across terms.",
    useCase:
      "Approved absences alert linked parents cleanly while directors inspect verified collection and attendance patterns inside strict role permissions.",
    floorplanZone: { x: 326, y: 214, w: 290, h: 162 },
    products: [
      { title: "Automation", route: "/products/automation", summary: "Condition-guarded workflows across attendance, fees, and admissions." },
      { title: "Analytics & Reports", route: "/products/analytics", summary: "Consistent dataset explorers and formula-safe exports." },
      { title: "Solutions for Groups", route: "/solutions/school-groups", summary: "Multi-campus governance respecting independent school identities." },
    ],
  },
];

export function ProductDirectoryPage() {
  const [selectedFamilyId, setSelectedFamilyId] = useState<PlatformFamilyDef["id"]>("manage");
  const entry = getProductEntry("product-overview");
  const related = getRelatedProductEntries(entry.relatedIds);
  const activeFamily =
    platformFamilies.find((family) => family.id === selectedFamilyId) ?? platformFamilies[0]!;

  return (
    <main id="main-content" className="min-h-screen bg-[#F5F3EE]">
      {/* Architectural Directory Hero: 35/65 Split with Orthogonal Blueprint Floorplan */}
      <section className="border-b border-[#DCDCD5] bg-[#FFFFFF] marketing-blueprint-grid">
        <div className="marketing-container pt-10 pb-16 lg:pt-14 lg:pb-20">
          <MarketingBreadcrumb
            items={[
              { label: "Home", href: "/" },
              { label: "Platform Overview" },
            ]}
          />

          <div className="grid gap-12 lg:grid-cols-12 lg:items-start">
            {/* Left 35% Directory Controls */}
            <div className="space-y-6 lg:col-span-5">
              <div className="flex flex-wrap items-center gap-3">
                <span className="font-mono text-xs font-semibold tracking-[0.14em] text-[#3156D8] uppercase">
                  The Architectural Directory
                </span>
                <AvailabilityPill status={entry.availability} detail={entry.availabilityDetail} />
              </div>

              <h1 className="marketing-hero-h1 text-[#161B22]">
                One platform.{" "}
                <span className="marketing-font-serif italic font-normal text-[#3156D8]">
                  An entire school,
                </span>{" "}
                connected.
              </h1>

              <p className="text-base leading-relaxed text-[#565D69]">
                Select any architectural family below or click a wing on the floorplan plate to inspect connected departments, operational continuity, and dedicated product studios.
              </p>

              {/* Family Index Switcher */}
              <div
                role="tablist"
                aria-label="Platform capability families"
                className="border border-[#DCDCD5] divide-y divide-[#DCDCD5] bg-[#F5F3EE]"
              >
                {platformFamilies.map((fam) => {
                  const active = fam.id === selectedFamilyId;
                  return (
                    <button
                      key={fam.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setSelectedFamilyId(fam.id)}
                      className={cn(
                        "flex w-full items-center justify-between px-4 py-3.5 text-left transition-colors cursor-pointer",
                        active
                          ? "bg-[#161B22] text-white"
                          : "bg-transparent text-[#161B22] hover:bg-[#FFFFFF]",
                      )}
                    >
                      <span className="flex items-center gap-3">
                        <span
                          className={cn(
                            "font-mono text-xs font-semibold",
                            active ? "text-[#FFCB70]" : "text-[#3156D8]",
                          )}
                        >
                          {fam.number}
                        </span>
                        <span className="marketing-font-display text-base font-semibold">
                          {fam.name}
                        </span>
                      </span>
                      <span className="font-mono text-[11px] opacity-80">
                        {fam.products.length} Suites
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Right 65% Orthogonal Top-Down Architectural Floorplan Plate */}
            <div className="space-y-6 lg:col-span-7">
              <div className="border border-[#161B22] bg-[#F5F3EE]">
                <div className="flex items-center justify-between border-b border-[#DCDCD5] bg-[#FFFFFF] px-4 py-2.5 text-[11px] font-mono text-[#565D69]">
                  <span>ARCH-DIR · ORTHOGONAL FLOORPLAN PLATE</span>
                  <span className="text-[#161B22] font-semibold">
                    {activeFamily.number} · {activeFamily.name.toUpperCase()}
                  </span>
                </div>

                <div className="p-4 sm:p-6">
                  <svg
                    viewBox="0 0 640 400"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                    role="img"
                    aria-label="Architectural platform floorplan separating Manage, Educate, Connect, and Understand"
                    className="h-auto w-full border border-[#DCDCD5] bg-[#FFFFFF]"
                  >
                    <defs>
                      <pattern id="dir-grid" width="20" height="20" patternUnits="userSpaceOnUse">
                        <path d="M20 0H0V20" stroke="#161B22" strokeOpacity="0.06" strokeWidth="0.7" />
                      </pattern>
                    </defs>
                    <rect width="640" height="400" fill="url(#dir-grid)" />

                    {/* Central Cross Corridor */}
                    <line x1="315" y1="16" x2="315" y2="384" stroke="#DCDCD5" strokeWidth="1.5" strokeDasharray="4 4" />
                    <line x1="16" y1="201" x2="624" y2="201" stroke="#DCDCD5" strokeWidth="1.5" strokeDasharray="4 4" />

                    {platformFamilies.map((fam) => {
                      const active = fam.id === selectedFamilyId;
                      return (
                        <g
                          key={fam.id}
                          onClick={() => setSelectedFamilyId(fam.id)}
                          className="cursor-pointer"
                        >
                          <rect
                            x={fam.floorplanZone.x}
                            y={fam.floorplanZone.y}
                            width={fam.floorplanZone.w}
                            height={fam.floorplanZone.h}
                            fill={active ? "#161B22" : "#F5F3EE"}
                            stroke={active ? "#3156D8" : "#161B22"}
                            strokeWidth={active ? "2" : "1.1"}
                          />
                          <rect
                            x={fam.floorplanZone.x}
                            y={fam.floorplanZone.y}
                            width={fam.floorplanZone.w}
                            height="6"
                            fill={active ? "#FFCB70" : "#3156D8"}
                          />
                          <text
                            x={fam.floorplanZone.x + 16}
                            y={fam.floorplanZone.y + 34}
                            fill={active ? "#FFCB70" : "#3156D8"}
                            fontSize="11"
                            fontFamily="monospace"
                            fontWeight="600"
                          >
                            WING {fam.number}
                          </text>
                          <text
                            x={fam.floorplanZone.x + 16}
                            y={fam.floorplanZone.y + 62}
                            fill={active ? "#FFFFFF" : "#161B22"}
                            fontSize="20"
                            fontWeight="600"
                          >
                            {fam.name}
                          </text>
                          {fam.products.slice(0, 3).map((p, idx) => (
                            <text
                              key={p.route}
                              x={fam.floorplanZone.x + 16}
                              y={fam.floorplanZone.y + 94 + idx * 20}
                              fill={active ? "#AEB6C1" : "#565D69"}
                              fontSize="12"
                            >
                              · {p.title}
                            </text>
                          ))}
                        </g>
                      );
                    })}

                    {/* Central Identity Hub Seal */}
                    <circle cx="315" cy="201" r="24" fill="#FFFFFF" stroke="#3156D8" strokeWidth="2" />
                    <circle cx="315" cy="201" r="10" fill="#BCE6CB" stroke="#161B22" strokeWidth="1.2" />
                  </svg>
                </div>
              </div>

              {/* Active Family Product Routes & Institutional Use Case */}
              <div
                role="tabpanel"
                aria-label={`${activeFamily.name} product suite`}
                className="border border-[#DCDCD5] bg-[#FFFFFF] p-6 space-y-5"
              >
                <div className="border-b border-[#DCDCD5] pb-4 space-y-1.5">
                  <p className="font-mono text-[11px] font-semibold text-[#3156D8] uppercase">
                    {activeFamily.number} / {activeFamily.name}
                  </p>
                  <p className="text-base font-medium text-[#161B22]">{activeFamily.tagline}</p>
                  <p className="text-xs leading-relaxed text-[#565D69]">{activeFamily.useCase}</p>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  {activeFamily.products.map((prod) => (
                    <Link
                      key={prod.route}
                      href={prod.route}
                      className="group flex flex-col justify-between border border-[#DCDCD5] bg-[#F5F3EE] p-4 transition-colors hover:border-[#3156D8] hover:bg-[#FFFFFF]"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="marketing-font-display text-sm font-semibold text-[#161B22] group-hover:text-[#3156D8]">
                            {prod.title}
                          </span>
                          {prod.badge ? (
                            <span className="border border-[#E3B252] bg-[#FFCB70]/40 px-1.5 py-0.5 font-mono text-[10px] text-[#3D2800]">
                              {prod.badge}
                            </span>
                          ) : (
                            <ArrowUpRight className="size-3.5 text-[#565D69] group-hover:text-[#3156D8]" aria-hidden="true" />
                          )}
                        </div>
                        <p className="mt-1 text-xs text-[#565D69]">{prod.summary}</p>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Architectural Interoperability Story Band */}
      <section className="border-b border-[#DCDCD5] bg-[#F5F3EE]">
        <div className="marketing-container py-16 lg:py-20">
          <div className="grid gap-10 lg:grid-cols-12">
            <div className="lg:col-span-4 space-y-2">
              <span className="font-mono text-xs font-semibold text-[#3156D8] uppercase">
                Platform Continuity
              </span>
              <h2 className="marketing-h3 text-[#161B22]">
                Shared data without shared vulnerability.
              </h2>
            </div>

            <div className="grid gap-6 sm:grid-cols-3 lg:col-span-8">
              {[
                {
                  title: "Connected Admissions-to-Alumni Chain",
                  body: "Student admission inquiries graduate directly into class sections, attendance books, exam reports, and fee ledgers without duplicate IDs.",
                },
                {
                  title: "Role-Scoped Operations",
                  body: "Principals, teachers, bursars, parents, and students share one platform governed by server-verified permissions at branch, class, and link depth.",
                },
                {
                  title: "Independent Public Presence",
                  body: "School custom domains publish curated CMS websites and direct app installation guides without opening internal ERP directories.",
                },
              ].map((block) => (
                <div key={block.title} className="border-t-2 border-[#161B22] pt-4 space-y-2">
                  <h3 className="marketing-font-display text-base font-semibold text-[#161B22]">
                    {block.title}
                  </h3>
                  <p className="text-sm leading-relaxed text-[#565D69]">{block.body}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <ProductCrossNavigation heading="Recommended Entry Points" related={related} />

      <ContextualConversionBand
        eyebrow="Platform Exploration"
        title="Walk through how these wings fit your school calendar."
        description={entry.longDescription}
        primaryLabel={entry.ctaLabel}
        primaryHref={entry.ctaHref}
      />
    </main>
  );
}
