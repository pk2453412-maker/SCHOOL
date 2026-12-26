"use client";

import { PageCover } from "../showcase/PageCover";
import { PageClose, ProductCrossNavigation } from "../showcase/PageBands";
import s from "../showcase/showcase.module.css";
import { useState } from "react";
import { ShieldCheck } from "lucide-react";
import { cn } from "@arclivo/ui";
import { getProductEntry, getRelatedProductEntries } from "../product-content/product-registry";

import { editorialPhotos } from "../content/editorial-photos";
import { EditorialReveal, PlateSwitchPanel } from "../motion/MarketingMotion";
import { EditorialImage, editorialImageSizes } from "../shared/EditorialImage";

const campusPhotos = {
  sunrise: editorialPhotos["campus-network-traditional"],
  oxford: editorialPhotos["campus-network-modern"],
  greenvalley: editorialPhotos["campus-network-primary"],
};

interface FictionalCampusNode {
  id: "sunrise" | "oxford" | "greenvalley";
  name: string;
  code: string;
  accentHex: string;
  domain: string;
  androidId: string;
  pwaOrigin: string;
  managementScope: string;
  enabledModules: readonly string[];
}

const groupCampuses: readonly FictionalCampusNode[] = [
  {
    id: "sunrise",
    name: "Sunrise Public School",
    code: "CAMPUS A",
    accentHex: "#C81E1E",
    domain: "https://sunrise.school-domain.example",
    androidId: "com.arclivolabs.school.sunrise",
    pwaOrigin: "https://sunrise.school-domain.example/app",
    managementScope: "Local principal & staff permissions confined strictly to Sunrise records.",
    enabledModules: ["School ERP", "Modern Website", "Fee Ledgers", "Parent Portal"],
  },
  {
    id: "oxford",
    name: "Oxford International School",
    code: "CAMPUS B",
    accentHex: "#1746D1",
    domain: "https://oxford.school-domain.example",
    androidId: "com.arclivolabs.school.oxford",
    pwaOrigin: "https://oxford.school-domain.example/app",
    managementScope:
      "Isolated academic terms, custom domain layout, and independent guardian registry.",
    enabledModules: ["LMS & Homework", "Examinations", "HR & Payroll", "Branded App Preview"],
  },
  {
    id: "greenvalley",
    name: "Green Valley School",
    code: "CAMPUS C",
    accentHex: "#15803D",
    domain: "https://greenvalley.school-domain.example",
    androidId: "com.arclivolabs.school.greenvalley",
    pwaOrigin: "https://greenvalley.school-domain.example/app",
    managementScope: "Dedicated transport & residential operations isolated from sibling campuses.",
    enabledModules: ["Attendance", "Transport & Hostel", "Analytics", "Website Studio"],
  },
];

export function SchoolGroupsSolutionPage() {
  const [selectedCampusId, setSelectedCampusId] = useState<FictionalCampusNode["id"]>("sunrise");

  const entry = getProductEntry("solutions-school-groups");
  const related = getRelatedProductEntries(entry.relatedIds);
  const activeCampus = groupCampuses.find((c) => c.id === selectedCampusId) ?? groupCampuses[0]!;

  return (
    <main id="main-content" className={s.page}>
      <PageCover page="SchoolGroups" />
      <div id="explore" className={s.experience} data-page="SchoolGroups">
        <section className={s.demo}>
          <div className={"marketing-container " + s.split}>
            <div>
              <div className={s.intro}>
                <p className={s.eyebrow}>Campus profiles</p>
                <h2 className={s.title}>Three schools in one trust.</h2>
                <p>
                  Choose a school to see its website, identity and mobile setup. Each school keeps
                  its own records and access rules.
                </p>
              </div>
            </div>
            <div className={s.example} data-dark={true}>
              <EditorialReveal
                delay={0.08}
                className="space-y-6 rounded-2xl border border-[#1C3764] bg-[#0E274E] p-6 shadow-xl lg:col-span-7"
              >
                <div className="space-y-1 rounded-lg border border-[#FFCB70] bg-[#081B38] p-5 text-center">
                  <span className="font-mono text-[10px] font-semibold tracking-[0.12em] text-[#FFCB70] uppercase">
                    School group
                  </span>
                  <p className="marketing-font-display text-lg font-semibold text-white">
                    Group settings and branch permissions
                  </p>
                </div>

                {/* Three Selectable Campus Nodes */}
                <div
                  role="tablist"
                  aria-label="Fictional sister campuses in group network"
                  className="grid gap-3 sm:grid-cols-3"
                >
                  {groupCampuses.map((campus) => {
                    const selected = campus.id === selectedCampusId;
                    return (
                      <button
                        key={campus.id}
                        type="button"
                        role="tab"
                        aria-selected={selected}
                        onClick={() => setSelectedCampusId(campus.id)}
                        className={cn(
                          "marketing-dark-focus flex cursor-pointer flex-col justify-between rounded-lg border p-4 text-left transition-colors",
                          selected
                            ? "border-white bg-[#FFFFFF] text-[#081B38] shadow-xs"
                            : "border-[#1C3764] bg-[#081B38] text-white hover:border-[#728EF5]",
                        )}
                      >
                        <div>
                          <span
                            className="mb-2 inline-block h-1.5 w-10"
                            style={{ backgroundColor: campus.accentHex }}
                          />
                          <p className="font-mono text-[10px] opacity-75">{campus.code}</p>
                          <p className="marketing-font-display mt-0.5 text-sm font-semibold">
                            {campus.name}
                          </p>
                        </div>
                        <span className="mt-3 font-mono text-[10px] underline">
                          {selected ? "Active Identity" : "Inspect Campus"}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Selected Campus Independent Identity Slate */}
                <div
                  role="tabpanel"
                  aria-label={`${activeCampus.name} configuration preview`}
                  className="min-w-0 rounded-lg border border-[#1C3764] bg-[#081B38] p-5"
                >
                  <PlateSwitchPanel switchKey={activeCampus.id} className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1C3764] pb-3">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="size-3 rounded-[2px]"
                          style={{ backgroundColor: activeCampus.accentHex }}
                          aria-hidden="true"
                        />
                        <span className="marketing-font-display text-base font-semibold text-white">
                          {activeCampus.name}
                        </span>
                      </div>
                      <span className="font-mono text-[11px] [overflow-wrap:anywhere] text-[#BCE6CB]">
                        {activeCampus.domain}
                      </span>
                    </div>

                    <figure className="space-y-2">
                      <EditorialImage
                        photo={campusPhotos[activeCampus.id]}
                        sizes={editorialImageSizes.half}
                        className="aspect-video border-[#1C3764] bg-[#0E274E]"
                        transition
                      />
                      <figcaption className="text-xs text-[#B6C5DC]">
                        Illustrative campus architecture
                      </figcaption>
                    </figure>

                    <div className="grid gap-4 text-xs [overflow-wrap:anywhere] sm:grid-cols-2">
                      <div>
                        <p className="font-mono text-[10px] text-[#B6C5DC] uppercase">
                          Independent App Identities
                        </p>
                        <p className="mt-1 font-mono text-white">
                          Android: {activeCampus.androidId}
                        </p>
                        <p className="mt-0.5 font-mono text-[#B6C5DC]">
                          iPhone PWA: {activeCampus.pwaOrigin}
                        </p>
                      </div>
                      <div>
                        <p className="font-mono text-[10px] text-[#B6C5DC] uppercase">
                          Administrative Scope
                        </p>
                        <p className="mt-1 text-[#B6C5DC]">{activeCampus.managementScope}</p>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2 pt-1">
                      {activeCampus.enabledModules.map((mod) => (
                        <span
                          key={mod}
                          className="rounded-[2px] border border-[#1C3764] bg-[#0E274E] px-2.5 py-1 font-mono text-[10px] text-[#FFCB70]"
                        >
                          {mod}
                        </span>
                      ))}
                    </div>
                  </PlateSwitchPanel>
                </div>
              </EditorialReveal>
            </div>
          </div>
        </section>

        {/* Centralized Governance vs Local School Autonomy Matrix */}
        <section className="border-b border-[#E4E7EC] bg-[#F8FAFC]">
          <EditorialReveal className="marketing-container space-y-10 py-16 lg:py-22">
            <div className="max-w-3xl space-y-2">
              <span className="marketing-eyebrow">Governance Architecture Comparison</span>
              <h2 className="marketing-section-h2 text-[#081B38]">
                What’s shared and what stays local?
              </h2>
            </div>

            <div className="grid gap-6 md:grid-cols-2">
              <div className="space-y-4 rounded-2xl border border-[#081B38] bg-[#FFFFFF] p-7">
                <span className="font-mono text-xs font-semibold text-[#1746D1]">
                  AUTHORIZED PLATFORM &amp; GROUP LAYER
                </span>
                <h3 className="marketing-h3 text-[#081B38]">
                  Shared Infrastructure &amp; Provisioning
                </h3>
                <ul className="space-y-3 text-sm text-[#475467]">
                  <li>
                    • One maintained Next.js + PostgreSQL engine rolled out consistently across
                    campuses.
                  </li>
                  <li>
                    • Standardized subscription entitlements, security policies, and custom domain
                    certificates.
                  </li>
                  <li>
                    • Explicit authorized multi-school membership switching only where granted by
                    administrators.
                  </li>
                </ul>
              </div>

              <div className="space-y-4 rounded-2xl border border-[#081B38] bg-[#FFFFFF] p-7">
                <span className="font-mono text-xs font-semibold text-[#15803D]">
                  SCHOOL-LEVEL OPERATIONAL PERIMETER
                </span>
                <h3 className="marketing-h3 text-[#081B38]">
                  Independent Data &amp; Brand Autonomy
                </h3>
                <ul className="space-y-3 text-sm text-[#475467]">
                  <li>
                    • Every institution runs its own custom domain website, logo, color theme, and
                    companion app branding.
                  </li>
                  <li>
                    • Campus administrators, faculty, and parents never cross into unrelated sister
                    schools automatically.
                  </li>
                  <li>
                    • Academic timetables, student rosters, and fee books remain strictly
                    tenant-partitioned.
                  </li>
                </ul>
              </div>
            </div>

            <div className="flex items-start gap-3 rounded-lg border border-[#E4E7EC] bg-[#FFFFFF] p-5 text-xs leading-relaxed text-[#475467]">
              <ShieldCheck className="mt-0.5 size-4 shrink-0 text-[#1746D1]" aria-hidden="true" />
              <span>
                Safeguarding Boundary: Granting a school administrator seat at Campus A never
                exposes student directories, financial receipts, or CMS drafts belonging to Campus
                B. Cross-campus platform operations obey explicit authorized memberships and
                auditable support boundaries.
              </span>
            </div>
          </EditorialReveal>
        </section>

        <ProductCrossNavigation related={related} />
      </div>
      <PageClose page="SchoolGroups" primaryHref={entry.ctaHref} />
    </main>
  );
}
