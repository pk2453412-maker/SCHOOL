"use client";

import { PageCover } from "../showcase/PageCover";
import { PageClose, ProductFaqSection, RelatedDestinationsBand } from "../showcase/PageBands";
import s from "../showcase/showcase.module.css";
import { useState } from "react";
import { Building, Globe2, Shield, Users } from "lucide-react";
import { cn } from "@arclivo/ui";
import { marketingRoutes } from "../config/marketing-config";
import { editorialPhotos } from "../content/editorial-photos";
import { PlateSwitchPanel } from "../motion/MarketingMotion";
import { EditorialImage, editorialImageSizes } from "../shared/EditorialImage";

const sampleCampuses = [
  {
    id: "north-main",
    name: "Vidya Vihar Senior Secondary — Main Campus",
    code: "BR-DEL-01",
    photoKey: "campus-network-modern" as const,
    websiteUrl: "main.vidyavihar-example.in",
    enrolment: "1,480 Students · Classes I–XII (CBSE)",
    summary:
      "Operates full academic classes, science laboratories, 14 bus routes, and a dedicated admission cell under local principal authority.",
    localAutonomy: "Independent fee slabs, examination schedule, and branch timetable.",
    centralVisibility:
      "Consolidated attendance, dues aging, and new admissions feed trust reports.",
  },
  {
    id: "east-primary",
    name: "Vidya Vihar Junior Wing — East Branch",
    code: "BR-NOI-02",
    photoKey: "campus-network-primary" as const,
    websiteUrl: "east.vidyavihar-example.in",
    enrolment: "560 Students · Nursery–Class V",
    summary:
      "Uses tailored Montessori & primary report cards, focused morning pickup buses, and parent-friendly homework notices.",
    localAutonomy: "Dedicated junior website layout and separate bank receipt counter.",
    centralVisibility: "Group director inspects class fill-rates and faculty staffing.",
  },
  {
    id: "west-residential",
    name: "Vidya Vihar Heritage Academy — Boarding Wing",
    code: "BR-GGN-03",
    photoKey: "campus-network-traditional" as const,
    websiteUrl: "heritage.vidyavihar-example.in",
    enrolment: "690 Students · Classes VI–XII (Residential)",
    summary:
      "Combines day academics with residential hostel block allocations, warden attendance, and parent gate-pass registers.",
    localAutonomy: "Autonomous hostel fee structure, mess calendar, and wing permissions.",
    centralVisibility:
      "Headquarters reviews branch compliance, payroll totals, and academic progress.",
  },
] as const;

export function MultiBranchSchoolsSolutionPage() {
  const [selectedCampusId, setSelectedCampusId] =
    useState<(typeof sampleCampuses)[number]["id"]>("north-main");
  const campus = sampleCampuses.find((c) => c.id === selectedCampusId) ?? sampleCampuses[0]!;

  return (
    <main id="main-content" className={s.page}>
      <PageCover page="MultiBranchSchools" />
      <div id="explore" className={s.experience} data-page="MultiBranchSchools">
        {/* Interactive Branch Governance Switcher */}
        <section className="border-b border-[#E4E7EC] bg-[#FFFFFF]">
          <div className="marketing-container space-y-8 py-16 lg:py-22">
            <div className="max-w-2xl space-y-2">
              <span className={s.eyebrow}>Sample school group</span>
              <h2 className={s.title}>Compare three school branches.</h2>
            </div>

            <div
              className="grid gap-3 md:grid-cols-3"
              role="tablist"
              aria-label="Select fictional campus branch"
            >
              {sampleCampuses.map((item) => {
                const selected = item.id === selectedCampusId;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setSelectedCampusId(item.id)}
                    className={cn(
                      "flex cursor-pointer flex-col items-start rounded-xl border p-4 text-left transition-colors",
                      selected
                        ? "border-[#081B38] bg-[#081B38] text-white"
                        : "border-[#E4E7EC] bg-[#F8FAFC] text-[#081B38] hover:border-[#1746D1]",
                    )}
                  >
                    <span
                      className={cn(
                        "font-mono text-xs font-semibold",
                        selected ? "text-[#B6C5DC]" : "text-[#1746D1]",
                      )}
                    >
                      {item.code}
                    </span>
                    <span className="mt-1 text-sm font-bold">{item.name}</span>
                  </button>
                );
              })}
            </div>

            <PlateSwitchPanel switchKey={campus.id}>
              <div className="grid gap-8 rounded-2xl border border-[#E4E7EC] bg-[#F8FAFC] p-6 lg:grid-cols-12 lg:items-center lg:p-8">
                <div className="lg:col-span-5">
                  <EditorialImage
                    photo={editorialPhotos[campus.photoKey]}
                    sizes={editorialImageSizes.half}
                    className="aspect-[16/11] w-full rounded-xl border border-[#E4E7EC]"
                  />
                </div>

                <div className="space-y-5 lg:col-span-7">
                  <div className="space-y-1.5 border-b border-[#E4E7EC] pb-4">
                    <div className="flex flex-wrap items-center gap-3 text-xs">
                      <span className="font-mono font-semibold text-[#1746D1]">{campus.code}</span>
                      <span className="text-[#475467]">{campus.enrolment}</span>
                    </div>
                    <h3 className="text-2xl font-bold text-[#081B38]">{campus.name}</h3>
                    <p className="font-mono text-xs text-[#475467]">{campus.websiteUrl}</p>
                  </div>

                  <p className="text-sm leading-relaxed text-[#475467]">{campus.summary}</p>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1 rounded-xl border border-[#E4E7EC] bg-[#FFFFFF] p-4">
                      <p className="text-xs font-semibold tracking-wide text-[#1746D1] uppercase">
                        Local Campus Autonomy
                      </p>
                      <p className="text-xs leading-relaxed text-[#101828]">
                        {campus.localAutonomy}
                      </p>
                    </div>
                    <div className="space-y-1 rounded-xl border border-[#E4E7EC] bg-[#FFFFFF] p-4">
                      <p className="text-xs font-semibold tracking-wide text-[#081B38] uppercase">
                        Central Trust Visibility
                      </p>
                      <p className="text-xs leading-relaxed text-[#101828]">
                        {campus.centralVisibility}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </PlateSwitchPanel>
          </div>
        </section>

        {/* Four Multi-Branch Benefits */}
        <section className="border-b border-[#E4E7EC] bg-[#F8FAFC]">
          <div className="marketing-container grid gap-6 py-16 sm:grid-cols-2 lg:grid-cols-4 lg:py-20">
            {[
              {
                icon: Building,
                title: "Branch-Scoped Records",
                body: "Each branch runs its own classes, student intake numbers, and daily registers.",
              },
              {
                icon: Globe2,
                title: "Separate School Websites",
                body: "Publish unique campus identities, custom domains, and admission forms per school branch.",
              },
              {
                icon: Shield,
                title: "Strict Access Rules",
                body: "Branch staff access only their assigned campus while trust directors switch across schools.",
              },
              {
                icon: Users,
                title: "Consolidated Reporting",
                body: "Review aggregate student enrolment, attendance patterns, and collection totals across campuses.",
              },
            ].map((b) => {
              const Icon = b.icon;
              return (
                <div
                  key={b.title}
                  className="space-y-3 rounded-2xl border border-[#E4E7EC] bg-[#FFFFFF] p-6"
                >
                  <div className="inline-flex size-9 items-center justify-center rounded-lg bg-[#EFF5FF] text-[#1746D1]">
                    <Icon className="size-4" aria-hidden="true" />
                  </div>
                  <h3 className="text-base font-bold text-[#081B38]">{b.title}</h3>
                  <p className="text-sm leading-relaxed text-[#475467]">{b.body}</p>
                </div>
              );
            })}
          </div>
        </section>

        <ProductFaqSection
          heading="Questions multi-branch trusts ask"
          items={[
            {
              question: "Can a staff member working at two sister branches hold roles in both?",
              answer:
                "Yes. Shared visiting teachers or regional accounts reviewers can be granted scoped branch permissions while keeping campus ledgers partitioned.",
            },
            {
              question: "Can branches adopt Arclivo one campus at a time?",
              answer:
                "Yes. School groups frequently onboard their flagship campus first and bring new or sister wings live smoothly on the same trust tenant.",
            },
          ]}
        />

        <RelatedDestinationsBand
          eyebrow="Group Infrastructure"
          heading="Explore supporting modules for expanding school groups"
          items={[
            {
              category: "Management",
              title: "For School Owners",
              summary: "Governance dashboards and financial visibility for board members.",
              href: "/solutions/school-owners",
            },
            {
              category: "Websites",
              title: "School Website Builder",
              summary: "Run independent campus sites and branded domains safely.",
              href: "/products/school-website",
            },
            {
              category: "Analytics",
              title: "School Analytics & Reporting",
              summary: "Compare branch attendance, admissions, and collections accurately.",
              href: "/products/analytics",
            },
          ]}
        />
      </div>
      <PageClose
        page="MultiBranchSchools"
        primaryHref={marketingRoutes.bookDemo}
        secondaryHref="/products/multi-branch"
        secondaryLabel="Multi-branch management"
      />
    </main>
  );
}
