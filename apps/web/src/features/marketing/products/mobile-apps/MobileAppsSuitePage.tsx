"use client";

import { PageCover } from "../../showcase/PageCover";
import { PageClose, ProductCrossNavigation } from "../../showcase/PageBands";
import s from "../../showcase/showcase.module.css";
import { useState } from "react";
import { Compass, Download, ShieldCheck, Smartphone } from "lucide-react";
import { cn } from "@arclivo/ui";
import { getProductEntry, getRelatedProductEntries } from "../../product-content/product-registry";

import { editorialPhotos } from "../../content/editorial-photos";
import { EditorialReveal, PlateSwitchPanel } from "../../motion/MarketingMotion";
import { EditorialImage, editorialImageSizes } from "../../shared/EditorialImage";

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
    accentHex: "#1746D1",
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
    rows: [
      "09:00 AM · Period 2 Science",
      "Homework due: Geometry Sheet #4",
      "Published Term Report Card",
    ],
  },
  Parent: {
    badge: "Guardian Verified",
    headline: "Child switcher, attendance & fee receipts",
    rows: [
      "Verified Link: Grade 7 Child Profile",
      "Morning homeroom marked Present",
      "Receipt #REC-109 Ready",
    ],
  },
  Teacher: {
    badge: "Faculty Scope",
    headline: "Quick class register & assignment reviews",
    rows: [
      "Mark Grade 9-B Morning Register",
      "3 Homework Submissions Awaiting Review",
      "Substitution Notice: Period 4",
    ],
  },
  Employee: {
    badge: "Staff Portal",
    headline: "Attendance check-in, tasks & private payslips",
    rows: [
      "Shift Check-In Confirmed",
      "1 Leave Request Submitted",
      "Monthly Salary Slip Protected",
    ],
  },
};

export function MobileAppsSuitePage({ embedded = false }: { embedded?: boolean }) {
  const PageLandmark = embedded ? "section" : "main";
  const [selectedBrandId, setSelectedBrandId] = useState<SchoolAppBrandOption["id"]>("sunrise");
  const [selectedRole, setSelectedRole] = useState<MobileRole>("Parent");

  const entry = getProductEntry("mobile-apps");
  const related = getRelatedProductEntries(entry.relatedIds);
  const activeBrand = brandOptions.find((b) => b.id === selectedBrandId) ?? brandOptions[0]!;
  const activeRoleCopy = roleScreenCopy[selectedRole];

  return (
    <PageLandmark id={embedded ? undefined : "main-content"} className={s.page}>
      {!embedded && <PageCover page="mobile-apps" />}
      <div id={embedded ? undefined : "explore"} className={s.experience} data-page="mobile-apps">
        <section className={s.demo}>
          <div className={"marketing-container " + s.split}>
            <div>
              <div className={s.intro}>
                <p className={s.eyebrow}>App studio</p>
                <h2 className={s.title}>See the app as a parent or teacher.</h2>
                <p>Pick a sample school and a role to compare the mobile screens.</p>
              </div>
              <div className="space-y-2">
                <p className="font-mono text-[10px] font-semibold tracking-[0.12em] text-[#B6C5DC] uppercase">
                  Choose a sample school
                </p>
                <div
                  className="flex flex-wrap gap-2"
                  role="group"
                  aria-label="Select fictional school brand"
                >
                  {brandOptions.map((brand) => (
                    <button
                      key={brand.id}
                      type="button"
                      aria-pressed={brand.id === selectedBrandId}
                      onClick={() => setSelectedBrandId(brand.id)}
                      className={cn(
                        "marketing-dark-focus inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors",
                        brand.id === selectedBrandId
                          ? "border-[#FFCB70] bg-[#0E274E] text-white"
                          : "border-[#1C3764] bg-[#081B38] text-[#B6C5DC] hover:text-white",
                      )}
                    >
                      <span
                        className="size-2.5 rounded-[1px]"
                        style={{ backgroundColor: brand.accentHex }}
                        aria-hidden="true"
                      />
                      <span>{brand.name}</span>
                    </button>
                  ))}
                </div>
              </div>
              <div className="space-y-2">
                <p className="font-mono text-[10px] font-semibold tracking-[0.12em] text-[#B6C5DC] uppercase">
                  Choose a role
                </p>
                <div
                  className="flex flex-wrap gap-2"
                  role="group"
                  aria-label="Select mobile role workspace"
                >
                  {(["Student", "Parent", "Teacher", "Employee"] as const).map((role) => (
                    <button
                      key={role}
                      type="button"
                      aria-pressed={role === selectedRole}
                      onClick={() => setSelectedRole(role)}
                      className={cn(
                        "marketing-dark-focus cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors",
                        role === selectedRole
                          ? "border-[#1746D1] bg-[#1746D1] text-white"
                          : "border-[#1C3764] bg-transparent text-[#B6C5DC] hover:text-white",
                      )}
                    >
                      {role}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div className={s.example} data-dark={true}>
              <EditorialReveal
                delay={0.1}
                className="grid min-w-0 grid-cols-1 gap-6 sm:grid-cols-2 lg:col-span-7"
              >
                {/* Android Device */}
                <div className="min-w-0 space-y-4 rounded-2xl border border-[#1C3764] bg-[#0E274E] p-5">
                  <div className="flex flex-wrap items-center justify-between gap-1 font-mono text-[11px]">
                    <span className="inline-flex items-center gap-1.5 text-[#BCE6CB]">
                      <Smartphone className="size-3.5" aria-hidden="true" />
                      ANDROID DIRECT APK CONCEPT
                    </span>
                    <span className="text-[#B6C5DC]">Preview</span>
                  </div>

                  <div className="mx-auto max-w-[270px] rounded-[28px] border-[5px] border-[#0B0E14] bg-[#FFFFFF] p-1 text-[#081B38] shadow-[0_20px_38px_-18px_rgba(0,0,0,0.6)]">
                    <div className="overflow-hidden rounded-[21px] border border-[#E4E7EC] bg-[#FFFFFF]">
                      <div className="flex items-center justify-between bg-[#0B0E14] px-4 py-1.5 font-mono text-[9px] text-white/80">
                        <span>08:45</span>
                        <span className="h-1.5 w-8 rounded-full bg-white/25" aria-hidden="true" />
                        <span>5G</span>
                      </div>

                      <PlateSwitchPanel switchKey={`mob-android-${activeBrand.id}-${selectedRole}`}>
                        <div
                          className="p-4 text-white"
                          style={{ backgroundColor: activeBrand.accentHex }}
                        >
                          <div className="flex items-center justify-between font-mono text-[10px] opacity-85">
                            <span>SCHOOL-LOCKED</span>
                            <span>{activeRoleCopy.badge}</span>
                          </div>
                          <p className="marketing-font-display mt-2 text-base leading-snug font-bold">
                            {activeBrand.name}
                          </p>
                          <p className="mt-0.5 text-[11px] opacity-90">{activeRoleCopy.headline}</p>
                        </div>

                        <div className="space-y-2.5 p-4 text-xs">
                          {activeRoleCopy.rows.map((line) => (
                            <div
                              key={line}
                              className="rounded-lg border border-[#E4E7EC] bg-[#F8FAFC] p-2.5 font-medium"
                            >
                              {line}
                            </div>
                          ))}
                        </div>
                      </PlateSwitchPanel>
                    </div>
                  </div>

                  <p className="font-mono text-[10px] break-all text-[#B6C5DC]">
                    App ID: {activeBrand.packageId}
                  </p>
                </div>

                {/* iPhone PWA Device */}
                <div className="min-w-0 space-y-4 rounded-2xl border border-[#1C3764] bg-[#0E274E] p-5">
                  <div className="flex flex-wrap items-center justify-between gap-1 font-mono text-[11px]">
                    <span className="inline-flex items-center gap-1.5 text-[#FFCB70]">
                      <Compass className="size-3.5" aria-hidden="true" />
                      IPHONE SAFARI WEB APP
                    </span>
                    <span className="text-[#B6C5DC]">Web App</span>
                  </div>

                  <div className="mx-auto max-w-[270px] rounded-[28px] border-[5px] border-[#0B0E14] bg-[#FFFFFF] p-1 text-[#081B38] shadow-[0_20px_38px_-18px_rgba(0,0,0,0.6)]">
                    <div className="overflow-hidden rounded-[21px] border border-[#E4E7EC] bg-[#FFFFFF]">
                      <div className="flex items-center justify-between border-b border-[#E4E7EC] bg-[#F8FAFC] px-3 py-2 font-mono text-[10px] text-[#475467]">
                        <span
                          className="size-1.5 shrink-0 rounded-full bg-[#15803D]"
                          aria-hidden="true"
                        />
                        <span className="truncate px-1.5">{activeBrand.pwaUrl}</span>
                        <span className="w-1.5 shrink-0" aria-hidden="true" />
                      </div>

                      <PlateSwitchPanel switchKey={`mob-ios-${activeBrand.id}-${selectedRole}`}>
                        <div
                          className="p-4 text-white"
                          style={{ backgroundColor: activeBrand.accentHex }}
                        >
                          <div className="flex items-center gap-3">
                            <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-white/30 bg-white/15 font-mono text-xs font-bold">
                              {activeBrand.shortName.slice(0, 2).toUpperCase()}
                            </span>
                            <div>
                              <p className="marketing-font-display text-sm font-bold">
                                {activeBrand.shortName} App
                              </p>
                              <p className="text-[10px] opacity-85">Standalone Safari PWA</p>
                            </div>
                          </div>
                        </div>

                        <div className="space-y-3 p-4 text-xs">
                          <p className="font-semibold text-[#081B38]">
                            Runs inside {activeBrand.shortName}’s verified domain origin—not an IPA
                            file.
                          </p>
                          <p className="text-[11px] leading-relaxed text-[#475467]">
                            Authenticated school logins load {selectedRole.toLowerCase()}{" "}
                            self-service dashboards with isolated service-worker scope.
                          </p>
                        </div>
                      </PlateSwitchPanel>
                    </div>
                  </div>

                  <p className="font-mono text-[10px] text-[#B6C5DC]">
                    No App Store or third-party IPA required
                  </p>
                </div>
              </EditorialReveal>
            </div>
          </div>
        </section>

        {/* Honest Availability Notice & Dual Installation Tracks */}
        <section className="border-b border-[#E4E7EC] bg-[#F8FAFC]">
          <div className="marketing-container space-y-10 py-16 lg:py-22">
            <EditorialReveal
              className={cn(
                "grid gap-8 rounded-2xl border border-[#E4E7EC] bg-[#FFFFFF] p-6 lg:p-8",
                !embedded && "lg:grid-cols-12 lg:items-center",
              )}
            >
              <div className={cn("space-y-4", !embedded ? "lg:col-span-7" : "col-span-full")}>
                <div className="space-y-2 border-l-4 border-[#B45309] pl-4">
                  <p className="font-mono text-xs font-semibold text-[#B45309] uppercase">
                    Verification &amp; Release Transparency
                  </p>
                  <p className="text-sm leading-relaxed text-[#081B38]">
                    The white-label branding generator, school-isolated PWA manifests, installation
                    QR/poster builder, and Android JS bundle compilation exist in the platform
                    repository. Signed production APK binaries and physical device tests remain in
                    Architecture Preview pending Android SDK build host provisioning.
                  </p>
                </div>
                <div className="grid gap-3 pt-2 text-xs text-[#475467] sm:grid-cols-2">
                  <div className="rounded-lg border border-[#E4E7EC] bg-[#F8FAFC] p-3.5">
                    <p className="font-semibold text-[#081B38]">Strict Domain Isolation</p>
                    <p className="mt-1">
                      Every install manifest and API token stays scoped strictly to your verified
                      school host.
                    </p>
                  </div>
                  <div className="rounded-lg border border-[#E4E7EC] bg-[#F8FAFC] p-3.5">
                    <p className="font-semibold text-[#081B38]">Print-Ready Onboarding Kit</p>
                    <p className="mt-1">
                      Parents receive QR flyers tailored to each institution’s primary name and
                      color.
                    </p>
                  </div>
                </div>
              </div>
              {!embedded && (
                <div className="lg:col-span-5">
                  <EditorialImage
                    photo={editorialPhotos["school-mobile-experience"]}
                    sizes={editorialImageSizes.half}
                    className="aspect-[16/11] w-full"
                  />
                </div>
              )}
            </EditorialReveal>

            <EditorialReveal delay={0.08} className="grid gap-8 md:grid-cols-2">
              {/* Android Path */}
              <article className="space-y-4 rounded-2xl border border-t-4 border-[#E4E7EC] border-t-[#15803D] bg-[#FFFFFF] p-7 shadow-2xs">
                <div className="flex items-center justify-between border-b border-[#E4E7EC] pb-3">
                  <span className="font-mono text-xs font-semibold text-[#15803D]">
                    TRACK 01 · ANDROID DIRECT DISTRIBUTION
                  </span>
                  <Download className="size-4 text-[#15803D]" aria-hidden="true" />
                </div>
                <h2 className="marketing-h3 text-[#081B38]">
                  Signed School APK via School Website
                </h2>
                <ol className="space-y-2.5 text-sm text-[#475467]">
                  <li>
                    1. Family visits your school’s own{" "}
                    <code className="font-mono text-xs text-[#081B38]">/download-app</code> page.
                  </li>
                  <li>2. Verifies published Android release checksum &amp; package metadata.</li>
                  <li>
                    3. Confirms standard Android installation prompts (never bypassing OS
                    protection).
                  </li>
                  <li>4. Opens school-locked app tailored solely to authorized members.</li>
                </ol>
              </article>

              {/* iPhone Path */}
              <article className="space-y-4 rounded-2xl border border-t-4 border-[#E4E7EC] border-t-[#081B38] bg-[#FFFFFF] p-7 shadow-2xs">
                <div className="flex items-center justify-between border-b border-[#E4E7EC] pb-3">
                  <span className="font-mono text-xs font-semibold text-[#081B38]">
                    TRACK 02 · IPHONE SAFARI WEB APPLICATION
                  </span>
                  <Compass className="size-4 text-[#1746D1]" aria-hidden="true" />
                </div>
                <h2 className="marketing-h3 text-[#081B38]">
                  Safari Home Screen PWA (No IPA Required)
                </h2>
                <ol className="space-y-2.5 text-sm text-[#475467]">
                  <li>1. Family opens your school’s HTTPS application page in Safari.</li>
                  <li>2. Taps Safari’s Share control and selects Add to Home Screen.</li>
                  <li>
                    3. School crest, title, and standalone launch frame install neatly on iPhone.
                  </li>
                  <li>4. Signs in through verified institutional session security.</li>
                </ol>
              </article>
            </EditorialReveal>

            <div className="flex items-start gap-3 border border-[#E4E7EC] bg-[#FFFFFF] p-5 text-xs leading-relaxed text-[#475467]">
              <ShieldCheck className="mt-0.5 size-4 shrink-0 text-[#1746D1]" aria-hidden="true" />
              <span>
                Notice: Play Store and App Store badges are intentionally omitted because Arclivo
                distributes dedicated school identities directly through authorized institutional
                domains. No public download APK links appear until an approved school release
                artifact is compiled and verified.
              </span>
            </div>
          </div>
        </section>

        <ProductCrossNavigation related={related} />
      </div>
      <PageClose page="mobile-apps" primaryHref={entry.ctaHref} />
    </PageLandmark>
  );
}
