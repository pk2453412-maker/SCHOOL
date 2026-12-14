"use client";

import { useState } from "react";
import { Compass, Download, ShieldCheck, Smartphone } from "lucide-react";
import { cn } from "@arclivo/ui";
import { getProductEntry, getRelatedProductEntries } from "../../product-content/product-registry";
import { AvailabilityPill } from "../../shared/AvailabilityPill";
import { ContextualConversionBand } from "../../shared/ContextualConversionBand";
import { MarketingBreadcrumb } from "../../shared/MarketingBreadcrumb";
import { ProductCrossNavigation } from "../../shared/ProductCrossNavigation";
import { editorialPhotos } from "../../content/editorial-photos";
import { EditorialImage } from "../../shared/EditorialImage";

interface SchoolAppBrandOption {
  id: "sunrise" | "oxford" | "greenvalley";
  name: string;
  shortName: string;
  accentHex: string;
  packageId: string;
  pwaUrl: string;
}

const brandOptions: readonly SchoolAppBrandOption[] = [
  {
    id: "sunrise",
    name: "Sunrise Public School",
    shortName: "Sunrise",
    accentHex: "#C81E1E",
    packageId: "com.arclivolabs.school.sunrise",
    pwaUrl: "https://sunrise.school-domain.example/app",
  },
  {
    id: "oxford",
    name: "Oxford International School",
    shortName: "Oxford",
    accentHex: "#3156D8",
    packageId: "com.arclivolabs.school.oxford",
    pwaUrl: "https://oxford.school-domain.example/app",
  },
  {
    id: "greenvalley",
    name: "Green Valley School",
    shortName: "Green Valley",
    accentHex: "#15803D",
    packageId: "com.arclivolabs.school.greenvalley",
    pwaUrl: "https://greenvalley.school-domain.example/app",
  },
];

type MobileRole = "Student" | "Parent" | "Teacher" | "Employee";

const roleScreenCopy: Record<
  MobileRole,
  { badge: string; headline: string; rows: readonly string[] }
> = {
  Student: {
    badge: "Student Seat",
    headline: "Timetable, homework uploads & quizzes",
    rows: ["09:00 AM · Period 2 Science", "Homework due: Geometry Sheet #4", "Published Term Report Card"],
  },
  Parent: {
    badge: "Guardian Verified",
    headline: "Child switcher, attendance & fee receipts",
    rows: ["Verified Link: Grade 7 Child Profile", "Morning homeroom marked Present", "Receipt #REC-109 Ready"],
  },
  Teacher: {
    badge: "Faculty Scope",
    headline: "Quick class register & assignment reviews",
    rows: ["Mark Grade 9-B Morning Register", "3 Homework Submissions Awaiting Review", "Substitution Notice: Period 4"],
  },
  Employee: {
    badge: "Staff Portal",
    headline: "Attendance check-in, tasks & private payslips",
    rows: ["Shift Check-In Confirmed", "1 Leave Request Submitted", "Monthly Salary Slip Protected"],
  },
};

export function MobileAppsSuitePage({ embedded = false }: { embedded?: boolean }) {
  const PageLandmark = embedded ? "section" : "main";
  const HeroHeading = embedded ? "h2" : "h1";
  const [selectedBrandId, setSelectedBrandId] = useState<SchoolAppBrandOption["id"]>("sunrise");
  const [selectedRole, setSelectedRole] = useState<MobileRole>("Parent");

  const entry = getProductEntry("mobile-apps");
  const related = getRelatedProductEntries(entry.relatedIds);
  const activeBrand =
    brandOptions.find((b) => b.id === selectedBrandId) ?? brandOptions[0]!;
  const activeRoleCopy = roleScreenCopy[selectedRole];

  return (
    <PageLandmark id={embedded ? undefined : "main-content"} className="min-h-screen bg-[#FFFFFF]">
      {/* CINEMATIC DEVICE PRESENTATION STAGE */}
      <section className="border-b border-[#2C3442] bg-[#161B22] text-white">
        <div className="marketing-container pt-10 pb-16 lg:pt-14 lg:pb-24">
          <MarketingBreadcrumb
            dark
            items={[
              { label: "Home", href: "/" },
              { label: "Platform", href: "/product" },
              { label: "Mobile Apps" },
            ]}
          />

          <div className="grid gap-12 lg:grid-cols-12 lg:items-center">
            {/* Left Copy & Brand/Role Controls */}
            <div className="space-y-6 lg:col-span-5">
              <div className="flex flex-wrap items-center gap-3">
                <span className="font-mono text-xs font-semibold tracking-[0.14em] text-[#FFCB70] uppercase">
                  Your School, In Your Pocket
                </span>
                <AvailabilityPill status={entry.availability} detail={entry.availabilityDetail} dark />
              </div>

              <HeroHeading className="marketing-hero-h1 text-white">
                Your school.{" "}
                <span className="marketing-font-serif italic font-normal text-[#FFCB70]">
                  Your identity.
                </span>{" "}
                Your own app.
              </HeroHeading>

              <p className="text-base leading-relaxed text-[#AEB6C1]">
                From one React Native &amp; Expo codebase paired with one PWA manifest engine, Arclivo configures school-specific identity for both Android APK distribution and iPhone Safari Web App installation—straight through your school’s own website.
              </p>

              {/* School Switcher */}
              <div className="space-y-2">
                <p className="font-mono text-[10px] font-semibold tracking-[0.12em] text-[#AEB6C1] uppercase">
                  Switch Fictional School Identity
                </p>
                <div className="flex flex-wrap gap-2" role="group" aria-label="Select fictional school brand">
                  {brandOptions.map((brand) => (
                    <button
                      key={brand.id}
                      type="button"
                      aria-pressed={brand.id === selectedBrandId}
                      onClick={() => setSelectedBrandId(brand.id)}
                      className={cn(
                        "marketing-dark-focus inline-flex items-center gap-2 border px-3.5 py-2 text-xs font-semibold cursor-pointer transition-colors",
                        brand.id === selectedBrandId
                          ? "border-[#FFCB70] bg-[#1E2530] text-white"
                          : "border-[#2C3442] bg-[#12161D] text-[#AEB6C1] hover:text-white",
                      )}
                    >
                      <span
                        className="size-2.5"
                        style={{ backgroundColor: brand.accentHex }}
                        aria-hidden="true"
                      />
                      <span>{brand.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Role Switcher */}
              <div className="space-y-2">
                <p className="font-mono text-[10px] font-semibold tracking-[0.12em] text-[#AEB6C1] uppercase">
                  Preview Authorized Campus Role
                </p>
                <div className="flex flex-wrap gap-2" role="group" aria-label="Select mobile role workspace">
                  {(["Student", "Parent", "Teacher", "Employee"] as const).map((role) => (
                    <button
                      key={role}
                      type="button"
                      aria-pressed={role === selectedRole}
                      onClick={() => setSelectedRole(role)}
                      className={cn(
                        "marketing-dark-focus border px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors",
                        role === selectedRole
                          ? "border-[#3156D8] bg-[#3156D8] text-white"
                          : "border-[#2C3442] bg-transparent text-[#AEB6C1] hover:text-white",
                      )}
                    >
                      {role}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Right Dual Device Showcase */}
            <div className="grid gap-6 sm:grid-cols-2 lg:col-span-7">
              {/* Android Device */}
              <div className="border border-[#2C3442] bg-[#1E2530] p-5 space-y-4">
                <div className="flex items-center justify-between text-[11px] font-mono">
                  <span className="inline-flex items-center gap-1.5 text-[#BCE6CB]">
                    <Smartphone className="size-3.5" aria-hidden="true" />
                    ANDROID DIRECT APK CONCEPT
                  </span>
                  <span className="text-[#AEB6C1]">Preview</span>
                </div>

                <div className="mx-auto max-w-[270px] border-2 border-[#0B0E14] bg-[#FFFFFF] text-[#161B22]">
                  <div className="p-4 text-white" style={{ backgroundColor: activeBrand.accentHex }}>
                    <div className="flex items-center justify-between text-[10px] font-mono opacity-85">
                      <span>SCHOOL-LOCKED</span>
                      <span>{activeRoleCopy.badge}</span>
                    </div>
                    <p className="mt-2 marketing-font-display text-base font-bold leading-snug">
                      {activeBrand.name}
                    </p>
                    <p className="mt-0.5 text-[11px] opacity-90">{activeRoleCopy.headline}</p>
                  </div>

                  <div className="p-4 space-y-2.5 text-xs">
                    {activeRoleCopy.rows.map((line) => (
                      <div key={line} className="border border-[#DCDCD5] bg-[#F5F3EE] p-2.5 font-medium">
                        {line}
                      </div>
                    ))}
                  </div>
                </div>

                <p className="font-mono text-[10px] text-[#AEB6C1] break-all">
                  App ID: {activeBrand.packageId}
                </p>
              </div>

              {/* iPhone PWA Device */}
              <div className="border border-[#2C3442] bg-[#1E2530] p-5 space-y-4">
                <div className="flex items-center justify-between text-[11px] font-mono">
                  <span className="inline-flex items-center gap-1.5 text-[#FFCB70]">
                    <Compass className="size-3.5" aria-hidden="true" />
                    IPHONE SAFARI WEB APP
                  </span>
                  <span className="text-[#AEB6C1]">Web App</span>
                </div>

                <div className="mx-auto max-w-[270px] border-2 border-[#0B0E14] bg-[#FFFFFF] text-[#161B22]">
                  <div className="border-b border-[#DCDCD5] bg-[#F9F8F4] px-3 py-2 font-mono text-[10px] text-[#565D69] truncate">
                    {activeBrand.pwaUrl}
                  </div>
                  <div className="p-4 text-white" style={{ backgroundColor: activeBrand.accentHex }}>
                    <div className="flex items-center gap-3">
                      <span className="grid size-9 place-items-center bg-white/15 font-mono text-xs font-bold border border-white/30">
                        {activeBrand.shortName.slice(0, 2).toUpperCase()}
                      </span>
                      <div>
                        <p className="marketing-font-display text-sm font-bold">{activeBrand.shortName} App</p>
                        <p className="text-[10px] opacity-85">Standalone Safari PWA</p>
                      </div>
                    </div>
                  </div>

                  <div className="p-4 space-y-3 text-xs">
                    <p className="font-semibold text-[#161B22]">
                      Runs inside {activeBrand.shortName}’s verified domain origin—not an IPA file.
                    </p>
                    <p className="text-[11px] leading-relaxed text-[#565D69]">
                      Authenticated school logins load {selectedRole.toLowerCase()} self-service dashboards with isolated service-worker scope.
                    </p>
                  </div>
                </div>

                <p className="font-mono text-[10px] text-[#AEB6C1]">
                  No App Store or third-party IPA required
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Honest Availability Notice & Dual Installation Tracks */}
      <section className="border-b border-[#DCDCD5] bg-[#F5F3EE]">
        <div className="marketing-container py-16 lg:py-22 space-y-12">
          <div className={cn("grid gap-8", !embedded && "lg:grid-cols-[2fr_1fr] lg:items-center")}>
            <div className="border-l-4 border-[#B45309] bg-[#FFFFFF] p-6 space-y-2 border-y border-r border-y-[#DCDCD5] border-r-[#DCDCD5]">
              <p className="font-mono text-xs font-semibold text-[#B45309] uppercase">
                Verification &amp; Release Transparency
              </p>
              <p className="text-sm leading-relaxed text-[#161B22]">
                The white-label branding generator, school-isolated PWA manifests, installation QR/poster builder, and Android JS bundle compilation exist in the platform repository. Signed production APK binaries and physical device tests remain in Architecture Preview pending Android SDK build host provisioning.
              </p>
            </div>
            {!embedded && (
              <EditorialImage
                photo={editorialPhotos["school-mobile-experience"]}
                sizes="(min-width: 400px) 320px, calc(100vw - 2.5rem)"
                className="aspect-[4/5] w-full max-w-xs justify-self-center lg:justify-self-end"
              />
            )}
          </div>

          <div className="grid gap-8 md:grid-cols-2">
            {/* Android Path */}
            <article className="border border-[#15803D] bg-[#FFFFFF] p-7 space-y-4">
              <div className="flex items-center justify-between border-b border-[#DCDCD5] pb-3">
                <span className="font-mono text-xs font-semibold text-[#15803D]">
                  TRACK 01 · ANDROID DIRECT DISTRIBUTION
                </span>
                <Download className="size-4 text-[#15803D]" aria-hidden="true" />
              </div>
              <h2 className="marketing-h3 text-[#161B22]">Signed School APK via School Website</h2>
              <ol className="space-y-2.5 text-sm text-[#565D69]">
                <li>1. Family visits your school’s own `/download-app` page.</li>
                <li>2. Verifies published Android release checksum &amp; package metadata.</li>
                <li>3. Confirms standard Android installation prompts cleanly (never bypassing OS protection).</li>
                <li>4. Opens school-locked app tailored solely to authorized members.</li>
              </ol>
            </article>

            {/* iPhone Path */}
            <article className="border border-[#161B22] bg-[#FFFFFF] p-7 space-y-4">
              <div className="flex items-center justify-between border-b border-[#DCDCD5] pb-3">
                <span className="font-mono text-xs font-semibold text-[#161B22]">
                  TRACK 02 · IPHONE SAFARI WEB APPLICATION
                </span>
                <Compass className="size-4 text-[#3156D8]" aria-hidden="true" />
              </div>
              <h2 className="marketing-h3 text-[#161B22]">Safari Home Screen PWA (No IPA Required)</h2>
              <ol className="space-y-2.5 text-sm text-[#565D69]">
                <li>1. Family opens your school’s HTTPS application page in Safari.</li>
                <li>2. Taps Safari’s Share control and selects Add to Home Screen.</li>
                <li>3. School crest, title, and standalone launch frame install neatly on iPhone.</li>
                <li>4. Signs in through verified institutional session security.</li>
              </ol>
            </article>
          </div>

          <div className="flex items-start gap-3 border border-[#DCDCD5] bg-[#FFFFFF] p-5 text-xs leading-relaxed text-[#565D69]">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-[#3156D8]" aria-hidden="true" />
            <span>
              Notice: Play Store and App Store badges are intentionally omitted because Arclivo distributes dedicated school identities directly through authorized institutional domains. No public download APK links appear until an approved school release artifact is compiled and verified.
            </span>
          </div>
        </div>
      </section>

      <ProductCrossNavigation related={related} />

      <ContextualConversionBand
        eyebrow="School Mobile Experience"
        title="Plan a branded companion rollout aligned to your school website."
        description={entry.longDescription}
        primaryLabel={entry.ctaLabel}
        primaryHref={entry.ctaHref}
      />
    </PageLandmark>
  );
}
