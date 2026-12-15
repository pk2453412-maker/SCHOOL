"use client";

import { useState } from "react";
import { ShieldCheck } from "lucide-react";
import { cn } from "@arclivo/ui";
import { getProductEntry, getRelatedProductEntries } from "../product-content/product-registry";
import { AvailabilityPill } from "../shared/AvailabilityPill";
import { ContextualConversionBand } from "../shared/ContextualConversionBand";
import { MarketingBreadcrumb } from "../shared/MarketingBreadcrumb";
import { ProductCrossNavigation } from "../shared/ProductCrossNavigation";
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
    accentHex: "#3156D8",
    domain: "https://oxford.school-domain.example",
    androidId: "com.arclivolabs.school.oxford",
    pwaOrigin: "https://oxford.school-domain.example/app",
    managementScope: "Isolated academic terms, custom domain layout, and independent guardian registry.",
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
  const [selectedCampusId, setSelectedCampusId] =
    useState<FictionalCampusNode["id"]>("sunrise");

  const entry = getProductEntry("solutions-school-groups");
  const related = getRelatedProductEntries(entry.relatedIds);
  const activeCampus =
    groupCampuses.find((c) => c.id === selectedCampusId) ?? groupCampuses[0]!;

  return (
    <main id="main-content" className="min-h-screen bg-[#FFFFFF]">
      {/* MULTI-CAMPUS ARCHITECTURAL NETWORK HERO */}
      <section className="border-b border-[#DCDCD5] bg-[#161B22] text-white">
        <div className="marketing-container pt-10 pb-16 lg:pt-14 lg:pb-24">
          <MarketingBreadcrumb
            dark
            items={[
              { label: "Home", href: "/" },
              { label: "Solutions", href: "/product" },
              { label: "For School Groups" },
            ]}
          />

          <div className="grid gap-12 lg:grid-cols-12 lg:items-start">
            <EditorialReveal className="space-y-6 lg:col-span-5">
              <div className="flex flex-wrap items-center gap-3">
                <span className="font-mono text-xs font-semibold tracking-[0.14em] text-[#BCE6CB] uppercase">
                  The Connected Campus Network
                </span>
                <AvailabilityPill status={entry.availability} dark />
              </div>

              <h1 className="marketing-hero-h1 marketing-hero-h1-compact text-white">
                Many institutions.{" "}
                <span className="marketing-serif-emphasis text-[#BCE6CB]">
                  One connected
                </span>{" "}
                foundation.
              </h1>

              <p className="text-base leading-relaxed text-[#AEB6C1]">
                Education trusts run multiple sister schools without forcing every institution into identical branding, shared student pools, or messy duplicate deployments. Each campus keeps its own website, logo, app identity, and isolated data perimeter.
              </p>
            </EditorialReveal>

            {/* Interactive Three-Campus Topology Plate */}
            <EditorialReveal delay={0.08} className="rounded-[4px] border border-[#2C3442] bg-[#1E2530] p-6 lg:col-span-7 space-y-6 shadow-xl">
              <div className="rounded-[3px] border border-[#FFCB70] bg-[#12161D] p-5 text-center space-y-1">
                <span className="font-mono text-[10px] font-semibold tracking-[0.12em] text-[#FFCB70] uppercase">
                  Authorized Multi-School Platform Foundation
                </span>
                <p className="marketing-font-display text-lg font-semibold text-white">
                  Centralized Provisioning, RBAC Policy &amp; PostgreSQL RLS Core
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
                        "marketing-dark-focus flex flex-col justify-between rounded-[3px] border p-4 text-left cursor-pointer transition-colors",
                        selected
                          ? "border-white bg-[#FFFFFF] text-[#161B22] shadow-xs"
                          : "border-[#2C3442] bg-[#12161D] text-white hover:border-[#728EF5]",
                      )}
                    >
                      <div>
                        <span
                          className="inline-block h-1.5 w-10 mb-2"
                          style={{ backgroundColor: campus.accentHex }}
                        />
                        <p className="font-mono text-[10px] opacity-75">{campus.code}</p>
                        <p className="mt-0.5 marketing-font-display text-sm font-semibold">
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
                className="min-w-0 rounded-[3px] border border-[#2C3442] bg-[#12161D] p-5"
              >
                <PlateSwitchPanel switchKey={activeCampus.id} className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2C3442] pb-3">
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
                    <span className="font-mono text-[11px] text-[#BCE6CB] [overflow-wrap:anywhere]">
                      {activeCampus.domain}
                    </span>
                  </div>

                  <figure className="space-y-2">
                    <EditorialImage
                      photo={campusPhotos[activeCampus.id]}
                      sizes={editorialImageSizes.half}
                      className="aspect-video border-[#2C3442] bg-[#1E2530]"
                      transition
                    />
                    <figcaption className="text-xs text-[#AEB6C1]">Illustrative campus architecture</figcaption>
                  </figure>

                  <div className="grid gap-4 sm:grid-cols-2 text-xs [overflow-wrap:anywhere]">
                    <div>
                      <p className="font-mono text-[10px] text-[#AEB6C1] uppercase">
                        Independent App Identities
                      </p>
                      <p className="mt-1 font-mono text-white">Android: {activeCampus.androidId}</p>
                      <p className="mt-0.5 font-mono text-[#AEB6C1]">iPhone PWA: {activeCampus.pwaOrigin}</p>
                    </div>
                    <div>
                      <p className="font-mono text-[10px] text-[#AEB6C1] uppercase">
                        Administrative Scope
                      </p>
                      <p className="mt-1 text-[#AEB6C1]">{activeCampus.managementScope}</p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 pt-1">
                    {activeCampus.enabledModules.map((mod) => (
                      <span
                        key={mod}
                        className="rounded-[2px] border border-[#2C3442] bg-[#1E2530] px-2.5 py-1 font-mono text-[10px] text-[#FFCB70]"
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
      <section className="border-b border-[#DCDCD5] bg-[#F5F3EE]">
        <EditorialReveal className="marketing-container py-16 lg:py-22 space-y-10">
          <div className="max-w-3xl space-y-2">
            <span className="marketing-eyebrow">
              Governance Architecture Comparison
            </span>
            <h2 className="marketing-section-h2 text-[#161B22]">
              Central platform consistency paired with local school sovereignty.
            </h2>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            <div className="rounded-[4px] border border-[#161B22] bg-[#FFFFFF] p-7 space-y-4">
              <span className="font-mono text-xs font-semibold text-[#3156D8]">
                AUTHORIZED PLATFORM &amp; GROUP LAYER
              </span>
              <h3 className="marketing-h3 text-[#161B22]">Shared Infrastructure &amp; Provisioning</h3>
              <ul className="space-y-3 text-sm text-[#565D69]">
                <li>• One maintained Next.js + PostgreSQL engine rolled out consistently across campuses.</li>
                <li>• Standardized subscription entitlements, security policies, and custom domain certificates.</li>
                <li>• Explicit authorized multi-school membership switching only where granted by administrators.</li>
              </ul>
            </div>

            <div className="rounded-[4px] border border-[#161B22] bg-[#FFFFFF] p-7 space-y-4">
              <span className="font-mono text-xs font-semibold text-[#15803D]">
                SCHOOL-LEVEL OPERATIONAL PERIMETER
              </span>
              <h3 className="marketing-h3 text-[#161B22]">Independent Data &amp; Brand Autonomy</h3>
              <ul className="space-y-3 text-sm text-[#565D69]">
                <li>• Every institution runs its own custom domain website, logo, color theme, and companion app branding.</li>
                <li>• Campus administrators, faculty, and parents never cross into unrelated sister schools automatically.</li>
                <li>• Academic timetables, student rosters, and fee books remain strictly tenant-partitioned.</li>
              </ul>
            </div>
          </div>

          <div className="flex items-start gap-3 rounded-[3px] border border-[#DCDCD5] bg-[#FFFFFF] p-5 text-xs leading-relaxed text-[#565D69]">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-[#3156D8]" aria-hidden="true" />
            <span>
              Safeguarding Boundary: Granting a school administrator seat at Campus A never exposes student directories, financial receipts, or CMS drafts belonging to Campus B. Cross-campus platform operations obey explicit authorized memberships and auditable support boundaries.
            </span>
          </div>
        </EditorialReveal>
      </section>

      <ProductCrossNavigation related={related} />

      <ContextualConversionBand
        eyebrow="Multi-Campus Consultation"
        title="Schedule an institutional consultation for your school group."
        description={entry.longDescription}
        primaryLabel={entry.ctaLabel}
        primaryHref={entry.ctaHref}
      />
    </main>
  );
}
